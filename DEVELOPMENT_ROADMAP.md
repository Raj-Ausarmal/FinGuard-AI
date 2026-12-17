# Development Roadmap

## Phase 0 — Foundation (complete)

Establish the repository, module boundaries, documentation, safe configuration template, and test layout. No fraud logic, external integrations, or AI behavior is implemented.

## Phase 1 — Backend platform

Create the FastAPI runtime, typed settings, structured logging, database migrations, authentication/authorization design, and health/readiness endpoints. Add automated unit and integration test execution.

## Phase 2 — Data and case domain

Define source contracts, validation rules, normalized transaction/account schemas, PostgreSQL entities, data lineage, and investigator case lifecycle. Use representative non-sensitive fixtures.

## Phase 3 — FinGuard Detect

Implement baseline transaction monitoring and transparent risk-scoring workflows, then evaluation and explainability. Establish model versioning, approval, and monitoring before expanding model complexity.

## Phase 4 — FinGuard Intelligence

Add graph projection, relationship queries, and network analytics through a Neo4j adapter. Validate investigation usefulness with investigators before adding advanced graph techniques.

## Phase 5 — FinGuard Investigate

Implement evidence collection and deterministic workflows first. Introduce LLM-assisted drafting only with tool boundaries, audit trails, evaluation, and explicit human approval.

## Phase 6 — Dashboard and operations

Build investigator workflows in React, add observability, deployment automation, security review, load testing, and operational runbooks.

Each phase requires an architecture and security review before moving sensitive data or decisioning into the next phase.

