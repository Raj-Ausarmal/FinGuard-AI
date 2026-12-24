"""Synthetic tests for the AML baseline; install .[dev,ml] to run."""
import json
import math
import pytest
pytest.importorskip("sklearn")
joblib = pytest.importorskip("joblib")
from app.services.model_trainer import (  # noqa: E402
    prepare_features, read_partition, score_features, train_model,
)
def _dataset(path):
    records = [
        {"features": {
            "amount_paid": float(1000 if i % 5 == 0 else i + 1),
            "amount_received": float(1000 if i % 5 == 0 else i + 1),
            "hour": i % 24, "payment_format=ach": 1, "row_marker": i,
        }, "label": int(i % 5 == 0)}
        for i in range(200)
    ]
    path.write_text("".join(json.dumps(x) + "\n" for x in records), encoding="utf-8")
    return path
def test_prepare_features_does_not_mutate():
    original = {"amount_paid": 99.0, "hour": 12}
    prepared = prepare_features(original)
    assert prepared["amount_paid"] == pytest.approx(math.log1p(99))
    assert prepared["hour"] == 12
    assert original["amount_paid"] == 99
def test_partitions_are_disjoint_and_reproducible(tmp_path):
    data = _dataset(tmp_path / "transactions.jsonl")
    train = {r["features"]["row_marker"] for r in read_partition(data)}
    test = {r["features"]["row_marker"] for r in read_partition(data, test=True)}
    assert train and test and not train.intersection(test)
    assert train | test == set(range(200))
    assert test == {r["features"]["row_marker"] for r in read_partition(data, test=True)}
def test_train_and_reload(tmp_path):
    data = _dataset(tmp_path / "transactions.jsonl")
    path = tmp_path / "model.joblib"
    result = train_model(data, path, negative_rate=1, batch_size=7)
    assert path.is_file()
    test = list(read_partition(data, test=True))
    assert result["test_transactions"] == len(test)
    assert result["laundering_transactions"] == sum(r["label"] for r in test)
    assert sum(map(sum, result["confusion_matrix"])) == len(test)
    assert result["training_transactions"] + len(test) == 200
    assert 0 <= result["average_precision"] <= 1
    model = joblib.load(path)
    assert 0 <= score_features(model, [test[0]["features"]])[0] <= 1
def test_rejects_invalid_rates(tmp_path):
    with pytest.raises(ValueError, match="Invalid sampling rates"):
        train_model(tmp_path / "missing.jsonl", tmp_path / "model.joblib", negative_rate=0)
def test_preserves_input(tmp_path):
    data = _dataset(tmp_path / "transactions.jsonl")
    with pytest.raises(ValueError, match="must not overwrite"):
        train_model(data, data)
