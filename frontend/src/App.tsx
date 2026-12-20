import { useMemo, useState } from "react";
import type { FormEvent } from "react";

type AlertStatus = "Critical" | "High" | "Review";
type AlertFilter = "All" | AlertStatus;

type Alert = {
  id: string;
  entity: string;
  score: number;
  status: AlertStatus;
  activity: string;
};

type Investigation = {
  id: string;
  entity: string;
  description: string;
  risk: AlertStatus;
  due: string;
};

const alerts: Alert[] = [
  {
    id: "FG-2481",
    entity: "Northstar Trading Ltd.",
    score: 92,
    status: "Critical",
    activity: "Cross-border transfer pattern",
  },
  {
    id: "FG-2479",
    entity: "Arden Holdings",
    score: 78,
    status: "High",
    activity: "Unusual transaction velocity",
  },
  {
    id: "FG-2473",
    entity: "Maya Patel",
    score: 64,
    status: "Review",
    activity: "New counterparty relationship",
  },
];

const metrics = [
  ["Open alerts", "24", "+6 today", "amber"],
  ["High-risk cases", "8", "2 need review", "red"],
  ["Networks flagged", "13", "+3 this week", "purple"],
  ["Cases closed", "46", "89% within SLA", "green"],
];

const filters: AlertFilter[] = [
  "All",
  "Critical",
  "High",
  "Review",
];

const initialInvestigations: Investigation[] = [
  {
    id: "FG-2026-081",
    entity: "Northstar Trading Ltd.",
    description: "Cross-border transaction review",
    risk: "Critical",
    due: "Due today",
  },
  {
    id: "FG-2026-077",
    entity: "Arden Holdings",
    description: "Unusual transaction activity",
    risk: "High",
    due: "Due tomorrow",
  },
  {
    id: "FG-2026-068",
    entity: "Maya Patel",
    description: "New counterparty relationship",
    risk: "Review",
    due: "Due Dec 22",
  },
];

export function App() {
  const [activeFilter, setActiveFilter] =
    useState<AlertFilter>("All");

  const [investigations, setInvestigations] =
    useState<Investigation[]>(initialInvestigations);

  const [isModalOpen, setIsModalOpen] =
    useState(false);

  const [entity, setEntity] = useState("");
  const [description, setDescription] = useState("");
  const [risk, setRisk] =
    useState<AlertStatus>("Review");

  const [nextCaseNumber, setNextCaseNumber] =
    useState(82);

  const [successMessage, setSuccessMessage] =
    useState("");

  const filteredAlerts = useMemo(
    () =>
      activeFilter === "All"
        ? alerts
        : alerts.filter(
            (alert) => alert.status === activeFilter
          ),
    [activeFilter]
  );

  function openModal() {
    setEntity("");
    setDescription("");
    setRisk("Review");
    setSuccessMessage("");
    setIsModalOpen(true);
  }

  function closeModal() {
    setIsModalOpen(false);
  }

  function handleCreateInvestigation(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    const cleanEntity = entity.trim();
    const cleanDescription = description.trim();

    if (!cleanEntity || !cleanDescription) {
      return;
    }

    const newInvestigation: Investigation = {
      id: `FG-2026-${String(nextCaseNumber).padStart(3, "0")}`,
      entity: cleanEntity,
      description: cleanDescription,
      risk,
      due: "New case",
    };

    setInvestigations((current) => [
      newInvestigation,
      ...current,
    ]);

    setNextCaseNumber((current) => current + 1);

    setSuccessMessage(
      `Investigation ${newInvestigation.id} created successfully.`
    );

    setIsModalOpen(false);
  }

  return (
    <div className="app">

      {/* SIDEBAR */}

      <aside>
        <div className="brand">
          <b>F</b> FinGuard <i>AI</i>
        </div>

        <p className="section">WORKSPACE</p>

        <a className="selected" href="#overview">
          ▦ Overview
        </a>

        <a href="#detect">
          ◇ Detection <em>24</em>
        </a>

        <a href="#intelligence">
          ⌘ Intelligence
        </a>

        <a href="#investigate">
          □ Investigations <em>{investigations.length}</em>
        </a>

        <p className="section manage">
          MANAGEMENT
        </p>

        <a href="#governance">
          ◌ Model governance
        </a>

        <a href="#reports">
          ↗ Reports
        </a>

        <a href="#settings">
          ⚙ Settings
        </a>

        <div className="profile">
          <span>RA</span>

          <div>
            <strong>Raj Ausarmal</strong>
            <small>Senior analyst</small>
          </div>
        </div>
      </aside>

      {/* MAIN DASHBOARD */}

      <main id="overview">

        <header>
          <span>
            Operations <b>/</b> Overview
          </span>

          <div>
            ⌕　♧　<span className="help">?</span>
          </div>
        </header>

        <div className="content">

          {/* PAGE TITLE */}

          <div className="title-row">
            <div>
              <p className="eyebrow">
                FINANCIAL CRIME OPERATIONS
              </p>

              <h1>Good morning, Raj.</h1>

              <p className="subtitle">
                Here is your investigation workspace for today.
              </p>
            </div>

            <button
              className="primary"
              type="button"
              onClick={openModal}
            >
              ＋ Create investigation
            </button>
          </div>

          {/* SUCCESS MESSAGE */}

          {successMessage && (
            <div
              role="status"
              className="success-message"
            >
              ✓ {successMessage}
            </div>
          )}

          <div className="notice">
            ✦{" "}
            <span>
              <b>Preview workspace</b> — Figures below are
              design-only sample data. Detection models and
              investigation workflows are not connected yet.
            </span>
          </div>

          {/* DASHBOARD METRICS */}

          <section className="metrics">

            {metrics.map(
              ([label, value, change, color]) => (
                <article key={label}>

                  <span className={`metric-icon ${color}`}>
                    ⌁
                  </span>

                  <p>{label}</p>

                  <strong>{value}</strong>

                  <small>{change}</small>

                </article>
              )
            )}

          </section>

          <section className="grid">

            {/* PRIORITY ALERTS */}

            <article className="panel alerts" id="detect">

              <PanelTitle
                title="Priority alerts"
                detail="Items awaiting investigator attention"
                action="View all →"
              />

              <div
                className="alert-filters"
                aria-label="Filter alerts by status"
              >

                {filters.map((filter) => {

                  const count =
                    filter === "All"
                      ? alerts.length
                      : alerts.filter(
                          (alert) =>
                            alert.status === filter
                        ).length;

                  return (
                    <button
                      key={filter}
                      type="button"
                      aria-pressed={activeFilter === filter}
                      className={`filter-button ${
                        activeFilter === filter
                          ? "active"
                          : ""
                      }`}
                      onClick={() =>
                        setActiveFilter(filter)
                      }
                    >
                      {filter} ({count})
                    </button>
                  );
                })}

              </div>

              <div className="table head">
                <span>ALERT</span>
                <span>RISK SCORE</span>
                <span>ACTIVITY</span>
                <span>STATUS</span>
              </div>

              {filteredAlerts.length ? (
                filteredAlerts.map((alert) => (

                  <div className="table" key={alert.id}>

                    <div>
                      <b>{alert.entity}</b>
                      <small>{alert.id}</small>
                    </div>

                    <div className="risk">
                      <b>{alert.score}</b>

                      <i>
                        <em
                          style={{
                            width: `${alert.score}%`,
                          }}
                        />
                      </i>
                    </div>

                    <p>{alert.activity}</p>

                    <label
                      className={alert.status.toLowerCase()}
                    >
                      {alert.status}
                    </label>

                  </div>

                ))
              ) : (
                <p className="empty-state">
                  No alerts match this filter.
                </p>
              )}

              <p
                className="results-count"
                aria-live="polite"
              >
                Showing {filteredAlerts.length} of{" "}
                {alerts.length} sample alerts
              </p>

            </article>

            {/* ALERT ACTIVITY */}

            <article className="panel">

              <PanelTitle
                title="Alert activity"
                detail="Preview of the last seven days"
                action="Last 7 days⌄"
              />

              <div className="chart-number">
                68 <small>alerts</small>
              </div>

              <svg
                viewBox="0 0 400 150"
                aria-label="Sample rising activity chart"
              >
                <path
                  className="gridline"
                  d="M0 30H400M0 80H400M0 130H400"
                />

                <path
                  className="area"
                  d="M0 125 C35 110 60 120 85 95 S135 105 160 75 S215 95 240 63 S300 82 325 50 S360 62 400 22V150H0Z"
                />

                <path
                  className="line"
                  d="M0 125 C35 110 60 120 85 95 S135 105 160 75 S215 95 240 63 S300 82 325 50 S360 62 400 22"
                />

                <circle cx="400" cy="22" r="5" />
              </svg>

              <div className="days">
                <span>Mon</span>
                <span>Tue</span>
                <span>Wed</span>
                <span>Thu</span>
                <span>Fri</span>
                <span>Sat</span>
                <span>Sun</span>
              </div>

            </article>

            {/* NETWORK WATCHLIST */}

            <article
              className="panel"
              id="intelligence"
            >

              <PanelTitle
                title="Network watchlist"
                detail="Potential relationship clusters"
                action="Explore map →"
              />

              <div className="network">

                <div className="ring" />

                <i className="node a" />
                <i className="node b" />
                <i className="node c" />
                <i className="node d" />
                <i className="node e" />

                <span className="connection ab" />
                <span className="connection bc" />
                <span className="connection cd" />

                <p>
                  <b>13</b> flagged networks
                  <br />
                  <small>Sample visualization</small>
                </p>

              </div>

            </article>

            {/* INVESTIGATION QUEUE */}

            <article
              className="panel"
              id="investigate"
            >

              <PanelTitle
                title="My investigation queue"
                detail="Assigned to you"
                action="Open queue →"
              />

              {investigations.map((investigation) => (

                <Queue
                  key={investigation.id}
                  name={`Case ${investigation.id}`}
                  detail={`${investigation.entity} · ${investigation.due} — ${investigation.description}`}
                  tag={investigation.risk}
                />

              ))}

            </article>

          </section>

        </div>

      </main>

      {/* CREATE INVESTIGATION MODAL */}

      {isModalOpen && (

        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeModal();
            }
          }}
        >

          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
          >

            <div className="modal-heading">

              <div>
                <p className="eyebrow">
                  CASE MANAGEMENT
                </p>

                <h2 id="modal-title">
                  Create Investigation
                </h2>
              </div>

              <button
                className="modal-close"
                type="button"
                onClick={closeModal}
                aria-label="Close form"
              >
                ×
              </button>

            </div>

            <form onSubmit={handleCreateInvestigation}>

              <label
                className="form-label"
                htmlFor="entity"
              >
                Customer / Entity Name
              </label>

              <input
                className="form-control"
                id="entity"
                type="text"
                placeholder="Enter customer or company name"
                value={entity}
                onChange={(event) =>
                  setEntity(event.target.value)
                }
                maxLength={100}
                required
                autoFocus
              />

              <label
                className="form-label"
                htmlFor="description"
              >
                Investigation Description
              </label>

              <textarea
                className="form-control"
                id="description"
                placeholder="Describe the reason for investigation..."
                value={description}
                onChange={(event) =>
                  setDescription(event.target.value)
                }
                maxLength={500}
                rows={4}
                required
              />

              <label
                className="form-label"
                htmlFor="risk"
              >
                Risk Level
              </label>

              <select
                className="form-control"
                id="risk"
                value={risk}
                onChange={(event) =>
                  setRisk(
                    event.target.value as AlertStatus
                  )
                }
              >
                <option value="Critical">
                  Critical
                </option>

                <option value="High">
                  High
                </option>

                <option value="Review">
                  Review
                </option>
              </select>

              <div className="modal-actions">

                <button
                  className="cancel-button"
                  type="button"
                  onClick={closeModal}
                >
                  Cancel
                </button>

                <button
                  className="primary"
                  type="submit"
                >
                  Create Investigation
                </button>

              </div>

            </form>

          </div>

        </div>

      )}

    </div>
  );
}

/* PANEL TITLE COMPONENT */

function PanelTitle({
  title,
  detail,
  action,
}: {
  title: string;
  detail: string;
  action: string;
}) {
  return (
    <div className="panel-title">

      <div>
        <h2>{title}</h2>
        <p>{detail}</p>
      </div>

      <button type="button">
        {action}
      </button>

    </div>
  );
}

/* INVESTIGATION QUEUE COMPONENT */

function Queue({
  name,
  detail,
  tag,
}: {
  name: string;
  detail: string;
  tag: string;
}) {
  return (
    <div className="queue">

      <span>◎</span>

      <div>
        <b>{name}</b>
        <small>{detail}</small>
      </div>

      <label className={tag.toLowerCase()}>
        {tag}
      </label>

    </div>
  );
}