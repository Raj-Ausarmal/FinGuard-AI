"""Bounded, local-only historical AML replay; no bank connection."""
import csv
import logging
import math
import threading
from collections import deque
from pathlib import Path
from time import monotonic

from app.services.data_preprocessor import REQUIRED_COLUMNS, _normalize_header, extract_features

logger = logging.getLogger(__name__)
LEVELS = ("Low", "Review", "High", "Critical")


def risk_level(score):
    return "Critical" if score >= 90 else "High" if score >= 75 else "Review" if score >= 50 else "Low"


def demo_score(features):
    """Same illustrative scoring rules as the single-transaction analyzer."""
    return (35 * (max(features["amount_paid"], features["amount_received"]) >= 10000)
            + 25 * (not features["same_currency"])
            + 20 * (not features["same_bank"])
            + 20 * bool(features["is_weekend"]))


class Replay:
    """One replay per backend process; bounded history and streaming CSV reads."""

    def __init__(self, tick=0.25, scorer=None):
        self._condition = threading.Condition()
        self._epoch = 0
        self._tick = tick
        self._scorer = scorer or self._score
        self._clear()

    def _clear(self):
        self.state = "idle"
        self.mode = None
        self.speed = 100
        self.dataset = None
        self.error = None
        self.read = self.processed = self.skipped = 0
        self.counts = dict.fromkeys(LEVELS, 0)
        self.recent = deque(maxlen=30)
        self.alerts = deque(maxlen=50)
        self.activity = deque(maxlen=30)

    def snapshot(self):
        with self._condition:
            return {
                "state": self.state, "mode": self.mode, "speed": self.speed,
                "dataset": self.dataset, "error": self.error, "read": self.read,
                "processed": self.processed, "skipped": self.skipped,
                "counts": self.counts.copy(),
                "flagged": self.counts["High"] + self.counts["Critical"],
                "recent": list(self.recent), "alerts": list(self.alerts),
                "activity": list(self.activity),
            }

    def start(self, path: Path, mode: str, speed: int, model=None):
        if mode not in ("model", "demo") or (mode == "model" and model is None):
            raise ValueError("A trained model is required for model mode.")
        if not 1 <= speed <= 1000:
            raise ValueError("Speed must be between 1 and 1000.")
        with self._condition:
            if self.state in ("running", "paused"):
                raise ValueError("Stop the current replay before starting another.")
            # Validate header without scanning the entire file.
            with path.open(encoding="utf-8-sig", newline="") as source:
                _normalize_header(next(csv.reader(source, strict=True), []))
            self._epoch += 1
            epoch = self._epoch
            self._clear()
            self.state, self.mode, self.speed, self.dataset = "running", mode, speed, path.name
            threading.Thread(target=self._run, args=(epoch, path, model), daemon=True).start()

    def control(self, action, speed=None):
        with self._condition:
            if action == "pause" and self.state == "running":
                self.state = "paused"
            elif action == "resume" and self.state == "paused":
                self.state = "running"
            elif action == "stop" and self.state in ("running", "paused"):
                self._epoch += 1
                self.state = "stopped"
            elif action == "reset" and self.state not in ("running", "paused"):
                self._epoch += 1
                self._clear()
            elif action == "speed" and self.state in ("running", "paused") and speed and 1 <= speed <= 1000:
                self.speed = speed
            else:
                raise ValueError("Control is not available in the current replay state.")
            self._condition.notify_all()

    def _active(self, epoch):
        # Must be called under the condition lock. Pause preserves pending rows.
        while self._epoch == epoch and self.state == "paused":
            self._condition.wait()
        return self._epoch == epoch and self.state == "running"

    @staticmethod
    def _score(features, model):
        if model is None:
            return [demo_score(f) for f in features]
        from app.services.model_trainer import score_features
        return [float(score) * 100 for score in score_features(model, features)]

    def _run(self, epoch, path, model):
        try:
            with path.open(encoding="utf-8-sig", newline="") as source:
                reader = csv.reader(source, strict=True)
                columns = _normalize_header(next(reader, []))
                sequence = 0
                budget = 0.0
                while True:
                    with self._condition:
                        if not self._active(epoch):
                            return
                        budget += self.speed * self._tick
                        count = int(budget)
                        budget -= count
                    started = monotonic()
                    rows, features, invalid, eof = [], [], 0, False
                    for _ in range(count):
                        values = next(reader, None)
                        if values is None:
                            eof = True
                            break
                        sequence += 1
                        try:
                            if len(values) != len(columns):
                                raise ValueError("invalid row width")
                            row = dict(zip(columns, (value.strip() for value in values)))
                            if any(not row[key] for key in REQUIRED_COLUMNS if key != "Is Laundering"):
                                raise ValueError("missing transaction value")
                            # Label is deliberately not read for prediction.
                            f = extract_features(row)
                            if model is not None and any(
                                "=" in key and key not in model.steps[0][1].vocabulary_ for key in f
                            ):
                                raise ValueError("unknown category")
                        except (ValueError, KeyError):
                            invalid += 1
                            continue
                        rows.append((sequence, row))
                        features.append(f)
                    scores = self._scorer(features, model) if features else []
                    if len(scores) != len(rows):
                        raise ValueError("Invalid score count")
                    with self._condition:
                        if not self._active(epoch):
                            return
                        self.read += len(rows) + invalid
                        self.skipped += invalid
                        batch_flagged = 0
                        for (number, row), score in zip(rows, scores):
                            if not math.isfinite(score) or not 0 <= score <= 100:
                                self.skipped += 1
                                continue
                            score = round(score, 2)
                            level = risk_level(score)
                            self.processed += 1
                            self.counts[level] += 1
                            entry = {"id": number, "timestamp": row["Timestamp"],
                                     "from_bank": row["From Bank"], "to_bank": row["To Bank"],
                                     "amount": float(row["Amount Paid"]),
                                     "currency": row["Payment Currency"],
                                     "payment_format": row["Payment Format"],
                                     "score": score, "level": level}
                            self.recent.appendleft(entry)
                            if level in ("High", "Critical"):
                                self.alerts.appendleft(entry)
                                batch_flagged += 1
                        if rows or invalid:
                            self.activity.append({"processed": self.processed,
                                                  "flagged": batch_flagged})
                        if eof:
                            self.state = "completed"
                            return
                        self._condition.wait(timeout=max(0, self._tick - (monotonic() - started)))
        except Exception:
            logger.exception("Historical transaction replay failed")
            with self._condition:
                if self._epoch == epoch:
                    self.error = "Replay failed. Check the dataset format and local model."
                    self.state = "error"
