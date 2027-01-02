import csv
from time import monotonic, sleep

import pytest
from fastapi.testclient import TestClient

from app.api.v1.endpoints import replay as endpoint
from app.core.config import settings
from app.main import app
from app.services.data_preprocessor import extract_features
from app.services.transaction_replay import Replay, risk_level

HEADER = ["Timestamp", "From Bank", "Account", "To Bank", "Account.1", "Amount Received",
          "Receiving Currency", "Amount Paid", "Payment Currency", "Payment Format", "Is Laundering"]
LOW = ["2026/12/23 10:30", "10", "A1", "10", "B2", "250", "US Dollar", "250", "US Dollar", "ACH", "1"]
HIGH = ["2026/12/26 23:00", "10", "A1", "20", "B2", "17000", "Euro", "18000", "US Dollar", "Wire", "0"]


def dataset(tmp_path, rows):
    path = tmp_path / "test.csv"
    with path.open("w", newline="", encoding="utf8") as f:
        writer = csv.writer(f)
        writer.writerow(HEADER)
        writer.writerows(rows)
    return path


def wait_for(replay, predicate, timeout=5):
    deadline = monotonic() + timeout
    while monotonic() < deadline:
        state = replay.snapshot()
        if predicate(state):
            return state
        sleep(0.01)
    raise AssertionError(replay.snapshot())


def test_levels():
    assert [risk_level(n) for n in [0,49.99,50,75,89.99,90,100]] == [
        "Low","Low","Review","High","High","Critical","Critical"]


def test_replay_demo_and_label_independence(tmp_path):
    path = dataset(tmp_path, [LOW, HIGH, [*HIGH[:-1], "1"], ["bad"]])
    replay = Replay(tick=0.01)
    replay.start(path, "demo", 1000)
    state = wait_for(replay, lambda s:s["state"] == "completed")
    assert (state["read"], state["processed"], state["skipped"], state["flagged"]) == (4,3,1,2)
    assert state["counts"] == {"Low":1,"Review":0,"High":0,"Critical":2}
    assert [row["score"] for row in state["alerts"]] == [100,100]
    assert "label" not in state["recent"][0]
    assert state["recent"][-1]["score"] == 0


def test_pause_resume_stop_reset(tmp_path):
    replay = Replay(tick=0.02)
    path = dataset(tmp_path, [LOW]*100)
    replay.start(path, "demo", 100)
    wait_for(replay, lambda s:s["processed"] >= 2)
    replay.control("pause")
    paused = replay.snapshot()["processed"]
    sleep(0.06)
    assert replay.snapshot()["processed"] == paused
    replay.control("speed", 500)
    replay.control("resume")
    wait_for(replay, lambda s:s["processed"] > paused)
    replay.control("stop")
    stopped = replay.snapshot()
    sleep(0.06)
    assert replay.snapshot() == stopped
    replay.control("reset")
    assert replay.snapshot()["state"] == "idle"
    assert replay.snapshot()["processed"] == 0


def test_bounded_history_and_restart(tmp_path):
    replay = Replay(tick=0.01)
    path = dataset(tmp_path, [HIGH]*100)
    replay.start(path, "demo", 1000)
    state = wait_for(replay, lambda s:s["state"] == "completed")
    assert state["processed"] == 100
    assert len(state["recent"]) == 30 and len(state["alerts"]) == 50
    assert state["recent"][0]["id"] == 100
    replay.start(path, "demo", 1000)
    assert wait_for(replay, lambda s:s["state"] == "completed")["processed"] == 100


def test_batch_model(tmp_path):
    pytest.importorskip("sklearn")
    from app.services.model_trainer import prepare_features
    from sklearn.feature_extraction import DictVectorizer
    from sklearn.linear_model import LogisticRegression
    from sklearn.pipeline import make_pipeline
    from sklearn.preprocessing import StandardScaler

    features = [extract_features(dict(zip(HEADER,row))) for row in [LOW,HIGH]]
    model = make_pipeline(DictVectorizer(), StandardScaler(with_mean=False), LogisticRegression())
    model.fit([prepare_features(f) for f in features], [0,1])
    path = dataset(tmp_path, [LOW,HIGH,[*HIGH[:-1],"1"],[ *HIGH[:9], "Unseen", "0"]])
    replay = Replay(tick=0.01)
    replay.start(path, "model", 1000, model)
    state = wait_for(replay, lambda s:s["state"] == "completed")
    assert state["mode"] == "model"
    assert state["processed"] == 3 and state["skipped"] == 1
    assert state["recent"][0]["score"] == state["recent"][1]["score"]
    assert state["recent"][0]["score"] > state["recent"][2]["score"]


def test_api_controls_and_missing_files(monkeypatch,tmp_path):
    local = Replay(tick=0.01)
    monkeypatch.setattr(endpoint,"replay",local)
    monkeypatch.setattr(settings,"aml_model_path",str(tmp_path/"missing.joblib"))
    monkeypatch.setattr(settings,"aml_replay_csv",str(tmp_path/"missing.csv"))
    client = TestClient(app)
    assert client.get("/api/v1/replay/status").json()["dataset_ready"] is False
    assert client.post("/api/v1/replay/start",json={"mode":"demo"}).status_code == 404
    monkeypatch.setattr(settings,"aml_replay_csv",str(dataset(tmp_path,[HIGH]*10)))
    assert client.post("/api/v1/replay/start",json={"mode":"model"}).status_code == 409
    assert client.post("/api/v1/replay/start",json={"mode":"demo","speed":0}).status_code == 422
    assert client.post("/api/v1/replay/control",json={"action":"pause"}).status_code == 409
    assert client.post("/api/v1/replay/start",json={"mode":"demo","speed":1000}).status_code == 200
    assert wait_for(local,lambda s:s["state"] == "completed")["flagged"] == 10
    assert client.post("/api/v1/replay/control",json={"action":"reset"}).json()["state"] == "idle"


def test_alert_csv_filters_scope_and_formula_safety(monkeypatch, tmp_path):
    local = Replay(tick=0.01)
    monkeypatch.setattr(endpoint, "replay", local)
    client = TestClient(app)
    assert client.get("/api/v1/replay/report").status_code == 409
    risky = [*HIGH]
    risky[1] = "=2+2"
    high = [*HIGH]
    high[0] = LOW[0]  # weekday: 80 points
    path = dataset(tmp_path, [LOW, high, risky])
    local.start(path, "demo", 1000)
    wait_for(local, lambda s: s["state"] == "completed")
    response = client.get("/api/v1/replay/report")
    assert response.status_code == 200
    assert "attachment" in response.headers["content-disposition"]
    assert response.headers["cache-control"] == "no-store"
    rows = list(csv.DictReader(response.text.splitlines()))
    assert len(rows) == 2
    assert {row["risk_level"] for row in rows} == {"Critical", "High"}
    assert rows[0]["from_bank"] == "'=2+2"
    assert rows[0]["mode"] == "demo" and "historical" in rows[0]["scope"]
    filtered = client.get("/api/v1/replay/report", params={"level": "Critical", "search": "Euro"})
    # Currency column is payment currency; verify zero matching rows then a bank match.
    assert len(list(csv.DictReader(filtered.text.splitlines()))) == 0
    filtered = client.get("/api/v1/replay/report", params={"level": "Critical", "search": "US DOLLAR"})
    assert [row["row_id"] for row in csv.DictReader(filtered.text.splitlines())] == ["3"]
    assert client.get("/api/v1/replay/report", params={"level": "Low"}).status_code == 422
    assert client.get("/api/v1/replay/report", params={"search": "a"*201}).status_code == 422
