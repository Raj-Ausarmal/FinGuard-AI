# Architecture

FinGuard AI begins as a modular monolith: one backend deployable with strongly separated domain modules and a separately deployed web client. This keeps early development tractable while preserving boundaries that can later be extracted if justified by scale, ownership, or operational requirements.

## High-level flow

```mermaid
flowchart TD
    S[Data Sources] --> I[Data Ingestion]
    I --> P[Validation, Processing, and Feature Engineering]
    P --> D[Fraud Detection and Risk Scoring]
    D --> G[Graph Intelligence]
    G --> A[AI Investigation Agent]
    A --> E[Investigation Evidence and Report]
    E --> H[Human Investigator Dashboard]
    H -->|Approval and feedback| A
```

## System context

```mermaid
flowchart LR
    U[Human Investigator] --> FE[React / TypeScript Dashboard]
    FE --> API[FastAPI Backend]
    API --> PG[(PostgreSQL)]
    API --> N4J[(Neo4j)]
    API --> DET[Detect Module]
    API --> INT[Intelligence Module]
    API --> INV[Investigate Module]
    DET --> MR[Model Registry and Artifacts]
    INT --> N4J
    INV --> LLM[Approved LLM Provider]
    INV --> PG
    API --> OBS[Logs and Monitoring]
```

## Module responsibilities

The Detect module owns ingestion, data quality, feature preparation, model execution, evaluation, explanations, and monitoring. Intelligence owns graph projection and network analysis, using Neo4j behind an adapter. Investigate owns evidence assembly, workflow state, agent tools, report drafting, and approval gates. Agents must act through explicitly scoped tools and must not autonomously close cases or make customer-impacting decisions.

The API layer coordinates authenticated requests and invokes application services. PostgreSQL is the system of record for platform metadata, cases, approvals, and audit records; Neo4j is a specialized graph store. Exact data-retention, access-control, audit, and model-governance requirements remain decisions for a later security and compliance design phase.

