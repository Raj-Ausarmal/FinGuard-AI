# Project Structure

```text
FinGuard-AI/
├── .github/workflows/ci.yml                 # Future CI quality gate
├── backend/
│   ├── app/
│   │   ├── api/v1/endpoints/health.py        # Health endpoint placeholder
│   │   ├── api/v1/router.py                  # Versioned API aggregation
│   │   ├── core/{config,logging,security}.py # Runtime cross-cutting concerns
│   │   ├── db/{base,session}.py              # ORM metadata and session boundary
│   │   ├── models/                           # SQLAlchemy entities (future)
│   │   ├── schemas/                          # API request/response contracts (future)
│   │   ├── repositories/                     # Persistence adapters (future)
│   │   ├── services/                         # Application use cases (future)
│   │   ├── modules/
│   │   │   ├── detect/{ingestion,validation,preprocessing,features,models,evaluation,monitoring}/
│   │   │   ├── intelligence/graph/
│   │   │   └── investigate/{agents,tools,workflows,evidence,reporting}/
│   │   └── main.py                           # FastAPI application factory entry point
│   ├── tests/{unit,integration}/             # Backend test suites
│   └── pyproject.toml                        # Python dependencies and tooling
├── frontend/
│   ├── src/{api,components,features,lib}/    # UI boundaries and future features
│   ├── src/{App,main}.tsx                    # React bootstrap
│   ├── package.json                          # Frontend scripts/dependencies
│   ├── tsconfig.json                         # TypeScript settings
│   └── vite.config.ts                        # Vite setup
├── data/{raw,staged,processed,external}/     # Ignored local data zones
├── models/{artifacts,registry}/              # Ignored model artifacts and metadata
├── notebooks/README.md                       # Exploratory-work conventions
├── docs/                                    # Product, API, and operating docs
├── infrastructure/
│   ├── docker/{backend,frontend}.Dockerfile  # Future container build definitions
│   └── docker-compose.yml                    # Local service composition template
├── .env.example                              # Safe environment-variable template
├── .gitignore
├── ARCHITECTURE.md
├── DEVELOPMENT_ROADMAP.md
└── README.md
```

## Design boundaries

- `backend/app/api` exposes transport-only HTTP contracts; it delegates business work to services and modules.
- `backend/app/modules` holds domain capabilities. Detect, Intelligence, and Investigate do not depend on each other's internal implementation.
- `repositories` isolate database access; `models` are persistence representations, while `schemas` are API representations.
- `data/` and `models/artifacts/` are local working zones. Raw data, credentials, and trained artifacts must not enter source control.
- `frontend/src/features` will organize screen-level capabilities; `api` is its backend client boundary.
- `infrastructure/` owns runnable deployment definitions, separate from application code.

