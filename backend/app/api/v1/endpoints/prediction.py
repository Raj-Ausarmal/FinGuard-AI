"""Experimental transaction analysis API."""
import logging
import math
from functools import lru_cache
from pathlib import Path

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field, StringConstraints
from typing import Annotated

from app.core.config import settings
from app.services.data_preprocessor import extract_features

router = APIRouter(prefix="/detection", tags=["detection"])
logger = logging.getLogger(__name__)
DEFAULT_MODEL = Path(__file__).resolve().parents[5] / "outputs" / "fraud_baseline.joblib"
Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]


class Transaction(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)

    timestamp: Text
    from_bank: Text
    to_bank: Text
    from_account: Text
    to_account: Text
    amount_paid: float = Field(ge=0, le=1e15)
    amount_received: float = Field(ge=0, le=1e15)
    payment_currency: Text
    receiving_currency: Text
    payment_format: Text

    def features(self):
        return extract_features({
            "Timestamp": self.timestamp,
            "From Bank": self.from_bank,
            "To Bank": self.to_bank,
            "Account": self.from_account,
            "Account.1": self.to_account,
            "Amount Paid": str(self.amount_paid),
            "Amount Received": str(self.amount_received),
            "Payment Currency": self.payment_currency,
            "Receiving Currency": self.receiving_currency,
            "Payment Format": self.payment_format,
        })


@lru_cache(maxsize=2)
def load_model(path: str, modified_ns: int, size: int):
    # Only load administrator-controlled local joblib files, never user uploads.
    import joblib

    model = joblib.load(path)
    if list(model.classes_) != [0, 1]:
        raise ValueError("Expected a binary AML classifier")
    return model


def current_model():
    path = Path(settings.aml_model_path).expanduser() if settings.aml_model_path else DEFAULT_MODEL
    try:
        stat = path.stat()
    except FileNotFoundError:
        return None
    try:
        return load_model(str(path.resolve()), stat.st_mtime_ns, stat.st_size)
    except Exception as exc:
        logger.exception("Could not load configured AML model")
        raise HTTPException(503, "Model could not be loaded. Check the local model and ML dependencies.") from exc


@router.get("/status")
def status():
    model = current_model()
    return {"mode": "model" if model is not None else "demo",
            "model_ready": model is not None}


@router.post("/predict")
def predict(transaction: Transaction):
    try:
        features = transaction.features()
    except ValueError as exc:
        raise HTTPException(422, "Invalid transaction timestamp or amount.") from exc

    model = current_model()
    observations = [
        "Different banks" if not features["same_bank"] else "Same bank",
        "Different currencies" if not features["same_currency"] else "Same currency",
        "Weekend transaction" if features["is_weekend"] else "Weekday transaction",
    ]
    if model is None:
        # Transparent illustrative rules; not a statistical estimate of crime.
        factors = [
            (35, "Illustrative amount threshold: paid or received at least 10,000 units",
             max(features["amount_paid"], features["amount_received"]) >= 10000),
            (25, "Different currencies", not features["same_currency"]),
            (20, "Different banks", not features["same_bank"]),
            (20, "Weekend transaction", bool(features["is_weekend"])),
        ]
        score = sum(points for points, _, active in factors if active)
        reasons = [{"label": label, "value": points} for points, label, active in factors if active]
        mode = "demo"
    else:
        try:
            from app.services.model_trainer import prepare_features, score_features

            vectorizer, scaler, classifier = model.steps[0][1], model.steps[1][1], model.steps[2][1]
            unknown = [key for key in features if "=" in key and key not in vectorizer.vocabulary_]
            if unknown:
                raise HTTPException(422, "Category absent from training data: " + ", ".join(unknown))
            score = float(score_features(model, [features])[0]) * 100
            if not math.isfinite(score) or not 0 <= score <= 100:
                raise ValueError("Invalid model score")
            scaled = scaler.transform(vectorizer.transform([prepare_features(features)]))
            contributions = scaled.multiply(classifier.coef_[0]).toarray()[0]
            names = vectorizer.get_feature_names_out()
            ranked = sorted(zip(names, contributions), key=lambda entry: abs(entry[1]), reverse=True)
            reasons = [{"label": str(name), "value": round(float(value), 3)}
                       for name, value in ranked if abs(value) > 1e-6][:5]
            mode = "model"
        except HTTPException:
            raise
        except Exception as exc:
            logger.exception("AML prediction failed")
            raise HTTPException(503, "Prediction unavailable. Check model compatibility.") from exc

    score = round(score, 2)
    level = "High" if score >= 75 else "Review" if score >= 50 else "Low"
    return {"mode": mode, "score": score, "level": level, "observations": observations,
            "factors": reasons, "factor_unit": "demo points" if mode == "demo" else "log-odds contribution",
            "disclaimer": "Illustrative rules only; not a trained model." if mode == "demo" else
                          "Experimental uncalibrated model score, not a probability of laundering or a finding of guilt."}
