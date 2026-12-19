
import { useMemo, useState } from "react";

type AlertStatus = "Critical" | "High" | "Review";
type Alert = [
  id: string,
  entity: string,
  score: string,
  status: AlertStatus,
  activity: string
];

type AlertFilter = "All" | AlertStatus;

const alerts: Alert[] = [
  ["FG-2481", "Northstar Trading Ltd.", "92", "Critical", "Cross-border transfer pattern"],
  ["FG-2479", "Arden Holdings", "78", "High", "Unusual transaction velocity"],
  ["FG-2473", "Maya Patel", "64", "Review", "New counterparty relationship"],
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

export function App() {
  const [activeFilter, setActiveFilter] =
    useState<AlertFilter>("All");

  const filteredAlerts = useMemo(
    () =>
      activeFilter === "All"
        ? alerts
        : alerts.filter(
            (alert) => alert[3] === activeFilter
          ),
    [activeFilter]
  );

  return (
    <div className="app">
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
          □ Investigations <em>8</em>
        </a>

        <p className="section manage">MANAGEMENT</p>

        <a href="#governance">◌ Model governance</a>
        <a href="#reports">↗ Reports</a>
        <a href="#settings">⚙ Settings</a>

        <div className="profile">
          <span>RA</span>
          <div>
            <strong>Raj Ausarmal</strong>
            <small>Senior analyst</small>
          </div>
        </div>
      </aside>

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

            <button className="primary">
              ＋ Create investigation
            </button>
          </div>

          <div className="notice">
            ✦ <span>
              <b>Preview workspace</b> — Figures below are
              design-only sample data. Detection models and
              investigation workflows are not connected yet.
            </span>
          </div>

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

              {/* ALERT FILTER BUTTONS */}
              <div
                aria-label="Filter alerts by status"
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "8px",
                  marginTop: "16px",
                  marginBottom: "8px",
                }}
              >
                {filters.map((filter) => {
                  const selected =
                    activeFilter === filter;

                  const count =
                    filter === "All"
                      ? alerts.length
                      : alerts.filter(
                          (alert) => alert[3] === filter
                        ).length;

                  return (
                    <button
                      key={filter}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        setActiveFilter(filter)
                      }
                      style={{
                        border: selected
                          ? "1px solid #1eae92"
                          : "1px solid #e3e8f1",
                        background: selected
                          ? "#e8f7f3"
                          : "#fff",
                        color: selected
                          ? "#147d6b"
                          : "#62718a",
                        borderRadius: "16px",
                        padding: "6px 12px",
                        fontSize: "11px",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      {filter} ({count})
                    </button>
                  );
                })}
              </div>

              {/* ALERT TABLE HEADER */}
              <div className="table head">
                <span>ALERT</span>
                <span>RISK SCORE</span>
                <span>ACTIVITY</span>
                <span>STATUS</span>
              </div>

              {/* FILTERED ALERTS */}
              {filteredAlerts.length > 0 ? (
                filteredAlerts.map(
                  ([id, entity, score, status, activity]) => (
                    <div className="table" key={id}>
                      <div>
                        <b>{entity}</b>
                        <small>{id}</small>
                      </div>

                      <div className="risk">
                        <b>{score}</b>
                        <i>
                          <em
                            style={{
                              width: `${score}%`,
                            }}
                          />
                        </i>
                      </div>

                      <p>{activity}</p>

                      <label className={status.toLowerCase()}>
                        {status}
                      </label>
                    </div>
                  )
                )
              ) : (
                <p
                  style={{
                    color: "#8b97a9",
                    fontSize: "12px",
                    padding: "18px 0",
                  }}
                >
                  No alerts match this filter.
                </p>
              )}

              <p
                aria-live="polite"
                style={{
                  color: "#8b97a9",
                  fontSize: "10px",
                  margin: "12px 0 0",
                }}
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
            <article className="panel" id="intelligence">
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
            <article className="panel" id="investigate">
              <PanelTitle
                title="My investigation queue"
                detail="Assigned to you"
                action="Open queue →"
              />

              <Queue
                name="Case FG-2026-081"
                detail="Northstar Trading Ltd. · Due today"
                tag="Critical"
              />

              <Queue
                name="Case FG-2026-077"
                detail="Arden Holdings · Due tomorrow"
                tag="High"
              />

              <Queue
                name="Case FG-2026-068"
                detail="Maya Patel · Due Dec 22"
                tag="Review"
              />
            </article>
          </section>
        </div>
      </main>
    </div>
  );
}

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
      <button>{action}</button>
    </div>
  );
}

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
