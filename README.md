# FinGuard AI

FinGuard AI is an enterprise-oriented financial crime intelligence platform being designed to support transaction monitoring, network intelligence, and investigator-led casework. This repository includes IBM AML preprocessing, an experimental logistic-regression baseline, and a local transaction analyzer. AI agents and production integrations remain planned.

## Product modules

- **FinGuard Detect** — transaction monitoring, anomaly detection, risk scoring, and explainability.
- **FinGuard Intelligence** — account and transaction network analysis.
- **FinGuard Investigate** — human-governed AI-assisted investigation workflows and reporting.

## Repository layout

The repository is a modular monorepo. Python services live in `backend/`, the React application lives in `frontend/`, and shared operational material is kept in `data/`, `models/`, `docs/`, and `infrastructure/`. See [PROJECT_STRUCTURE.md](PROJECT_STRUCTURE.md) for the complete tree and [ARCHITECTURE.md](ARCHITECTURE.md) for system design.

## Getting started

Open two terminals from the repository root.

Backend:
```powershell
cd backend
py -m pip install -e ".[dev,ml]"
py -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Frontend:
```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Open http://localhost:5173/ and select Transaction analyzer. On other operating systems,
use `python` (or `python3`) instead of `py` and `npm` instead of `npm.cmd`.
The Vite development and preview servers proxy `/api` to port 8000.

### Model and demo modes

Without a trained model, the API returns transparent, illustrative demo scores.
To enable the experimental ML baseline, from the backend directory run:

```powershell
py -m app.services.model_trainer ../data/processed/transactions.jsonl ../outputs/fraud_baseline.joblib
```

The analyzer automatically detects the local artifact. Set `AML_MODEL_PATH` in
the environment or root .env file to use another trusted local model artifact.
Never load untrusted joblib files; they can execute code. The API rejects categories
absent from training and reports incompatible models instead of silently substituting
demo scores. Train and evaluate on your own dataset before using the model.

- GET `/api/v1/detection/status` reports the active scoring mode.
- POST `/api/v1/detection/predict` accepts transaction details (see http://127.0.0.1:8000/docs).
- The analyzer displays scores, feature contributions and current-view analysis counts.
- Existing dashboard alerts and networks are illustrative; investigations are in-memory.

## Verification

Run `py -m pytest -v` in backend and `npm.cmd run build` in frontend.
CI runs the same checks with Python 3.12 and Node 22.

## Status and scope

This is a research prototype, not a production-ready or regulatory-compliant system.
ML scores are uncalibrated; risk levels are illustrative thresholds, not actual
probabilities of money laundering. The random test split is not temporal.
Human review, privacy controls, authentication and operational validation are required
before any real-world use.
