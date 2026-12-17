# FinGuard AI

FinGuard AI is an enterprise-oriented financial crime intelligence platform being designed to support transaction monitoring, network intelligence, and investigator-led casework. This repository provides the initial modular foundation; it does not yet implement fraud models, AI agents, or production integrations.

## Product modules

- **FinGuard Detect** — transaction monitoring, anomaly detection, risk scoring, and explainability.
- **FinGuard Intelligence** — account and transaction network analysis.
- **FinGuard Investigate** — human-governed AI-assisted investigation workflows and reporting.

## Repository layout

The repository is a modular monorepo. Python services live in `backend/`, the React application lives in `frontend/`, and shared operational material is kept in `data/`, `models/`, `docs/`, and `infrastructure/`. See [PROJECT_STRUCTURE.md](PROJECT_STRUCTURE.md) for the complete tree and [ARCHITECTURE.md](ARCHITECTURE.md) for system design.

## Getting started

1. Copy `.env.example` to `.env` and supply only the values needed for your local environment.
2. Install the backend development dependencies with `pip install -e ".[dev]"` from `backend/`.
3. Install frontend dependencies with `npm install` from `frontend/`.
4. Start services individually during early development; container orchestration will be added as deployment needs become concrete.

Python 3.11+ and Node.js 20+ are the intended development baselines. No database, models, external LLM provider, or Neo4j instance is required for this foundation.

## Status and scope

This is an architecture scaffold, not a production-ready or regulatory-compliant system. The next approved phase should establish the backend runtime, configuration, persistence, and health checks before implementing a domain module.

