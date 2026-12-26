import json

import pytest
from fastapi.testclient import TestClient

from app.api.v1.endpoints import prediction
from app.core.config import settings
from app.main import app

client = TestClient(app)
BASE = {
    "timestamp": "2026-12-23 10:30",
    "from_bank": "10", "to_bank": "10",
    "from_account": "A100", "to_account": "B200",
    "amount_paid": 250, "amount_received": 250,
    "payment_currency": "US Dollar", "receiving_currency": "US Dollar",
    "payment_format": "ACH",
}


@pytest.fixture(autouse=True)
def model_path(monkeypatch, tmp_path):
    path = tmp_path / "baseline.joblib"
    monkeypatch.setattr(settings, "aml_model_path", str(path))
    prediction.load_model.cache_clear()
    yield path
    prediction.load_model.cache_clear()


def test_demo_mode_and_scores():
    assert client.get("/api/v1/detection/status").json() == {
        "mode": "demo", "model_ready": False}
    low = client.post("/api/v1/detection/predict", json=BASE)
    assert low.status_code == 200
    assert low.json()["score"] == 0
    assert low.json()["level"] == "Low"
    high = client.post("/api/v1/detection/predict", json={
        **BASE, "timestamp": "2026-12-26 23:00", "to_bank": "20",
        "amount_paid": 15000, "receiving_currency": "Euro"})
    assert high.status_code == 200
    result = high.json()
    assert result["mode"] == "demo" and result["score"] == 100
    assert result["level"] == "High"
    assert sum(f["value"] for f in result["factors"]) == 100
    assert "not a trained model" in result["disclaimer"]


@pytest.mark.parametrize("changes", [
    {"timestamp": "not a timestamp"}, {"amount_paid": -1},
    {"amount_paid": "NaN"}, {"from_bank": " "}, {"label": 1},
    {"amount_received": 1e16},
])
def test_rejects_invalid_transaction(changes):
    assert client.post("/api/v1/detection/predict", json={**BASE, **changes}).status_code == 422


def test_corrupt_model_is_not_silently_replaced(model_path):
    pytest.importorskip("joblib")
    model_path.write_bytes(b"not a model")
    assert client.get("/api/v1/detection/status").status_code == 503
    assert client.post("/api/v1/detection/predict", json=BASE).status_code == 503


def test_real_model_prediction_and_unknown_category(model_path, tmp_path):
    pytest.importorskip("sklearn")
    pytest.importorskip("joblib")
    from app.services.model_trainer import train_model
    data = tmp_path / "transactions.jsonl"
    with data.open("w", encoding="utf-8") as file:
        for i in range(200):
            record = prediction.Transaction(**{
                **BASE, "amount_paid": 10000 if i % 5 == 0 else 250 + i,
                "amount_received": 10000 if i % 5 == 0 else 250 + i,
                "to_bank": "20" if i % 5 == 0 else "10",
            })
            file.write(json.dumps({"features": record.features(), "label": int(i % 5 == 0)}) + "\n")
    train_model(data, model_path, negative_rate=1)
    assert client.get("/api/v1/detection/status").json()["model_ready"]
    response = client.post("/api/v1/detection/predict", json=BASE)
    assert response.status_code == 200, response.text
    result = response.json()
    assert result["mode"] == "model"
    assert 0 <= result["score"] <= 100
    assert result["factor_unit"] == "log-odds contribution"
    assert client.post("/api/v1/detection/predict", json={
        **BASE, "payment_format": "unknown"}).status_code == 422
