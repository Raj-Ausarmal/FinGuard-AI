"""Local historical transaction replay controls."""
import csv
import io
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import Response
from pydantic import BaseModel, Field

from app.api.v1.endpoints.prediction import DEFAULT_MODEL, current_model
from app.core.config import settings
from app.services.transaction_replay import Replay

router = APIRouter(prefix="/replay", tags=["replay"])
DEFAULT_CSV = Path(__file__).resolve().parents[5] / "data" / "raw" / "ibm_aml" / "LI-Small_Trans.csv"
replay = Replay()


class StartRequest(BaseModel):
    mode: Literal["model", "demo"] = "model"
    speed: int = Field(default=100, ge=1, le=1000)


class ControlRequest(BaseModel):
    action: Literal["pause", "resume", "stop", "reset", "speed"]
    speed: int | None = Field(default=None, ge=1, le=1000)


def dataset_path():
    return Path(settings.aml_replay_csv).expanduser() if settings.aml_replay_csv else DEFAULT_CSV


def snapshot():
    path = dataset_path()
    model = Path(settings.aml_model_path).expanduser() if settings.aml_model_path else DEFAULT_MODEL
    return {**replay.snapshot(), "dataset_ready": path.is_file(), "dataset_name": path.name,
            "model_file_present": model.is_file()}


@router.get("/status")
def status():
    return snapshot()


@router.post("/start")
def start(request: StartRequest):
    if not dataset_path().is_file():
        raise HTTPException(404, "IBM AML CSV not found. Set AML_REPLAY_CSV to your local CSV path.")
    model = current_model() if request.mode == "model" else None
    if request.mode == "model" and model is None:
        raise HTTPException(409, "Train the local model first, or explicitly select demo scoring.")
    try:
        replay.start(dataset_path(), request.mode, request.speed, model)
    except (ValueError, OSError, UnicodeError, csv.Error) as exc:
        raise HTTPException(409, "Cannot start replay. Check dataset headers and replay state.") from exc
    return snapshot()


@router.post("/control")
def control(request: ControlRequest):
    try:
        replay.control(request.action, request.speed)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc
    return snapshot()


@router.get("/report")
def report(level: Literal["All", "High", "Critical"] = "All",
           search: str = Query(default="", max_length=200)):
    """Export a consistent snapshot of the retained alert queue as spreadsheet-safe CSV."""
    state = replay.snapshot()
    if state["mode"] is None:
        raise HTTPException(409, "Start a replay before exporting a report.")
    query = search.strip().lower()
    output = io.StringIO(newline="")
    writer = csv.writer(output)
    writer.writerow(["dataset", "mode", "exported_at_utc", "row_id", "timestamp",
                     "from_bank", "to_bank", "amount_paid", "currency", "payment_format",
                     "risk_score", "risk_level", "scope"])
    exported_at = datetime.now(timezone.utc).isoformat()

    def safe(value):
        # Spreadsheet applications may interpret text cells beginning with these characters.
        if isinstance(value, str) and value.lstrip().startswith(("=", "+", "-", "@")):
            return "'" + value
        if isinstance(value, str) and value.startswith(("\t", "\r", "\n")):
            return "'" + value
        return value

    for row in state["alerts"]:
        if level != "All" and row["level"] != level:
            continue
        searchable = " ".join(str(row[key]) for key in
                              ("id", "timestamp", "from_bank", "to_bank", "currency", "payment_format")).lower()
        if query and query not in searchable:
            continue
        writer.writerow([safe(state["dataset"]), state["mode"], exported_at, row["id"],
                         *[safe(row[key]) for key in ("timestamp", "from_bank", "to_bank", "amount",
                                                    "currency", "payment_format")],
                         row["score"], row["level"], "retained historical alerts; human review required"])
    return Response(output.getvalue(), media_type="text/csv; charset=utf-8",
                    headers={"Content-Disposition": 'attachment; filename="finguard-alerts.csv"',
                             "Cache-Control": "no-store"})
