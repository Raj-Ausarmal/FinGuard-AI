import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { TransactionAnalyzer } from "./features/TransactionAnalyzer";
import { TransactionReplay, type ReplayEntry } from "./features/TransactionReplay";

type AlertStatus = "Critical" | "High" | "Review";
type AlertFilter = "All" | AlertStatus;
type CaseStatus = "Open" | "In Progress" | "Under Review" | "Closed";

type Alert = {
  id: string;
  entity: string;
  score: number;
  status: AlertStatus;
  activity: string;
};

type Activity = {
  id: number;
  message: string;
  date: string;
};

type Investigation = {
  id: string;
  entity: string;
  description: string;
  risk: AlertStatus;
  due: string;
  status: CaseStatus;
  analyst: string;
  notes: string[];
  timeline: Activity[];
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

const filters: AlertFilter[] = ["All", "Critical", "High", "Review"];

const analysts = [
  "Raj Ausarmal",
  "Amit Sharma",
  "Priya Deshmukh",
  "Unassigned",
];

const caseStatuses: CaseStatus[] = [
  "Open",
  "In Progress",
  "Under Review",
  "Closed",
];

const createTimelineEntry = (message: string): Activity => ({
  id: Date.now() + Math.random(),
  message,
  date: new Date().toLocaleString(),
});

const initialInvestigations: Investigation[] = [
  {
    id: "FG-2026-081",
    entity: "Northstar Trading Ltd.",
    description: "Cross-border transaction review",
    risk: "Critical",
    due: "Due today",
    status: "In Progress",
    analyst: "Raj Ausarmal",
    notes: ["Review the unusual cross-border transfer pattern."],
    timeline: [
      createTimelineEntry("Investigation created."),
      createTimelineEntry("Case assigned to Raj Ausarmal."),
    ],
  },
  {
    id: "FG-2026-077",
    entity: "Arden Holdings",
    description: "Unusual transaction activity",
    risk: "High",
    due: "Due tomorrow",
    status: "Open",
    analyst: "Amit Sharma",
    notes: [],
    timeline: [createTimelineEntry("Investigation created.")],
  },
  {
    id: "FG-2026-068",
    entity: "Maya Patel",
    description: "New counterparty relationship",
    risk: "Review",
    due: "Due Dec 22",
    status: "Under Review",
    analyst: "Priya Deshmukh",
    notes: [],
    timeline: [createTimelineEntry("Investigation created.")],
  },
];

export function App() {
  const [activeFilter, setActiveFilter] =
    useState<AlertFilter>("All");

  const [investigations, setInvestigations] =
    useState<Investigation[]>(initialInvestigations);

  const [selectedCaseId, setSelectedCaseId] =
    useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState("");

  const [isModalOpen, setIsModalOpen] = useState(false);

  const [entity, setEntity] = useState("");
  const [description, setDescription] = useState("");
  const [risk, setRisk] = useState<AlertStatus>("Review");

  const [nextCaseNumber, setNextCaseNumber] = useState(82);
  const [successMessage, setSuccessMessage] = useState("");
  const [newNote, setNewNote] = useState("");

  const filteredAlerts = useMemo(
    () =>
      activeFilter === "All"
        ? alerts
        : alerts.filter((alert) => alert.status === activeFilter),
    [activeFilter]
  );

  const filteredInvestigations = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();

    return investigations.filter(
      (item) =>
        item.id.toLowerCase().includes(search) ||
        item.entity.toLowerCase().includes(search)
    );
  }, [investigations, searchTerm]);

  const selectedCase = investigations.find(
    (item) => item.id === selectedCaseId
  );

  function updateInvestigation(
    id: string,
    changes: Partial<Investigation>,
    activityMessage: string
  ) {
    setInvestigations((current) =>
      current.map((item) =>
        item.id === id
          ? {
              ...item,
              ...changes,
              timeline: [
                createTimelineEntry(activityMessage),
                ...item.timeline,
              ],
            }
          : item
      )
    );
  }

  function openModal() {
    setEntity("");
    setDescription("");
    setRisk("Review");
    setSuccessMessage("");
    setIsModalOpen(true);
  }

  function investigateReplay(entry: ReplayEntry, mode: "model" | "demo") {
    setEntity("Transaction #" + entry.id);
    setDescription("Historical synthetic replay · " + mode + " score " + entry.score + "/100 · " + entry.timestamp + " · " + entry.from_bank + " → " + entry.to_bank + " · " + entry.amount + " " + entry.currency);
    setRisk(entry.level === "Critical" ? "Critical" : "High");
    setSuccessMessage("");
    setIsModalOpen(true);
  }

  function exportCaseReport(item: Investigation) {
    const report = {
      exported_at: new Date().toISOString(),
      scope: "Local research prototype; case content requires human review.",
      investigation: item,
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], {type: "application/json"}));
    const link = document.createElement("a");
    link.href = url;
    link.download = item.id + "-investigation.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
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

    if (!cleanEntity || !cleanDescription) return;

    const id = `FG-2026-${String(nextCaseNumber).padStart(3, "0")}`;

    const newInvestigation: Investigation = {
      id,
      entity: cleanEntity,
      description: cleanDescription,
      risk,
      due: "New case",
      status: "Open",
      analyst: "Unassigned",
      notes: [],
      timeline: [createTimelineEntry("Investigation created.")],
    };

    setInvestigations((current) => [
      newInvestigation,
      ...current,
    ]);

    setNextCaseNumber((current) => current + 1);
    setSuccessMessage(`Investigation ${id} created successfully.`);
    setIsModalOpen(false);
  }

  function handleAddNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedCase || !newNote.trim()) return;

    const cleanNote = newNote.trim();

    updateInvestigation(
      selectedCase.id,
      {
        notes: [...selectedCase.notes, cleanNote],
      },
      "Investigation note added."
    );

    setNewNote("");
  }

  function changeStatus(status: CaseStatus) {
    if (!selectedCase) return;

    updateInvestigation(
      selectedCase.id,
      { status },
      `Case status changed to ${status}.`
    );
  }

  function changeAnalyst(analyst: string) {
    if (!selectedCase) return;

    updateInvestigation(
      selectedCase.id,
      { analyst },
      `Case assigned to ${analyst}.`
    );
  }

  return (
    <div className="app">
      <aside>
        <div className="brand">
          <b>F</b> FinGuard <i>AI</i>
        </div>

        <p className="section">WORKSPACE</p>

        <a
          className={!selectedCase ? "selected" : ""}
          href="#overview"
          onClick={() => setSelectedCaseId(null)}
        >
          ▦ Overview
        </a>

        <a href="#replay" onClick={() => setSelectedCaseId(null)}>◉ Transaction simulation</a>

        <a href="#analyze" onClick={() => setSelectedCaseId(null)}>◎ Transaction analyzer</a>

        <a href="#detect" onClick={() => setSelectedCaseId(null)}>
          ◇ Detection <em>24</em>
        </a>

        <a
          href="#intelligence"
          onClick={() => setSelectedCaseId(null)}
        >
          ⌘ Intelligence
        </a>

        <a
          className={selectedCase ? "selected" : ""}
          href="#investigate"
          onClick={() => setSelectedCaseId(null)}
        >
          □ Investigations <em>{investigations.length}</em>
        </a>

        <p className="section manage">MANAGEMENT</p>

        <span className="nav-unavailable">◌ Model governance · planned</span>
        <span className="nav-unavailable">↗ Reports · planned</span>
        <span className="nav-unavailable">⚙ Settings · planned</span>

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
            Operations <b>/</b>{" "}
            {selectedCase ? "Investigation Details" : "Overview"}
          </span>

          <div>Local workspace</div>
        </header>

        <div className="content">
          {selectedCase ? (
            <>
              <div className="title-row">
                <div>
                  <p className="eyebrow">CASE MANAGEMENT</p>
                  <h1>Investigation Details</h1>
                  <p className="subtitle">
                    Review and manage investigation information.
                  </p>
                </div>

                <button
                  className="cancel-button"
                  type="button"
                  onClick={() => setSelectedCaseId(null)}
                >
                  ← Back to Dashboard
                </button>
              </div>

              <section className="panel detail-panel">
                <div className="panel-title">
                  <div>
                    <h2>{selectedCase.entity}</h2>
                    <p>{selectedCase.id}</p>
                  </div>

                  <div className="case-report-actions">
                    <label className={selectedCase.risk.toLowerCase()}>
                      {selectedCase.risk} Risk
                    </label>
                    <button type="button" className="cancel-button" onClick={() => exportCaseReport(selectedCase)}>
                      Download case report
                    </button>
                  </div>
                </div>

                <div className="detail-grid">
                  <div className="detail-item">
                    <small>Investigation ID</small>
                    <strong>{selectedCase.id}</strong>
                  </div>

                  <div className="detail-item">
                    <small>Risk Level</small>
                    <strong>{selectedCase.risk}</strong>
                  </div>

                  <div className="detail-item">
                    <small>Current Status</small>
                    <strong>{selectedCase.status}</strong>
                  </div>

                  <div className="detail-item">
                    <small>Due Date</small>
                    <strong>{selectedCase.due}</strong>
                  </div>

                  <div className="detail-item">
                    <small>Assigned Analyst</small>
                    <strong>{selectedCase.analyst}</strong>
                  </div>
                </div>

                <div className="detail-section">
                  <h3>Investigation Description</h3>
                  <p>{selectedCase.description}</p>
                </div>

                <div className="detail-section">
                  <h3>Manage Investigation</h3>

                  <label className="form-label" htmlFor="case-status">
                    Update Status
                  </label>

                  <select
                    id="case-status"
                    className="form-control"
                    value={selectedCase.status}
                    onChange={(event) =>
                      changeStatus(event.target.value as CaseStatus)
                    }
                  >
                    {caseStatuses.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>

                  <label className="form-label" htmlFor="case-analyst">
                    Assign Analyst
                  </label>

                  <select
                    id="case-analyst"
                    className="form-control"
                    value={selectedCase.analyst}
                    onChange={(event) =>
                      changeAnalyst(event.target.value)
                    }
                  >
                    {analysts.map((analyst) => (
                      <option key={analyst} value={analyst}>
                        {analyst}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="detail-section">
                  <h3>Investigation Notes</h3>

                  {selectedCase.notes.length > 0 ? (
                    selectedCase.notes.map((note, index) => (
                      <div className="note-item" key={index}>
                        {note}
                      </div>
                    ))
                  ) : (
                    <p className="empty-state">No notes added yet.</p>
                  )}

                  <form onSubmit={handleAddNote}>
                    <label className="form-label" htmlFor="new-note">
                      Add a Note
                    </label>

                    <textarea
                      id="new-note"
                      className="form-control"
                      rows={3}
                      maxLength={1000}
                      placeholder="Enter investigation observations..."
                      value={newNote}
                      onChange={(event) =>
                        setNewNote(event.target.value)
                      }
                      required
                    />

                    <button className="primary note-button" type="submit">
                      + Add Note
                    </button>
                  </form>
                </div>

                <div className="detail-section">
                  <h3>Activity Timeline</h3>

                  <div className="timeline">
                    {selectedCase.timeline.map((activity) => (
                      <div className="timeline-item" key={activity.id}>
                        <span className="timeline-dot" />
                        <div>
                          <strong>{activity.message}</strong>
                          <small>{activity.date}</small>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            </>
          ) : (
            <>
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

              {successMessage && (
                <div role="status" className="success-message">
                  ✓ {successMessage}
                </div>
              )}

              <div className="notice">
                ✦{" "}
                <span>
                  <b>Preview workspace</b> — Figures below are
                  sample data in the original monitoring panels; the simulator and
                  analyzer use the backend. Investigations are session-only.
                </span>
              </div>

              <TransactionReplay onInvestigate={investigateReplay} />
              <TransactionAnalyzer />

              <section className="metrics">
                {metrics.map(([label, value, change, color]) => (
                  <article key={label}>
                    <span className={`metric-icon ${color}`}>⌁</span>
                    <p>{label}</p>
                    <strong>{value}</strong>
                    <small>{change}</small>
                  </article>
                ))}
              </section>

              <section className="grid">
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
                              (alert) => alert.status === filter
                            ).length;

                      return (
                        <button
                          key={filter}
                          type="button"
                          aria-pressed={activeFilter === filter}
                          className={`filter-button ${
                            activeFilter === filter ? "active" : ""
                          }`}
                          onClick={() => setActiveFilter(filter)}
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
                            <em style={{ width: `${alert.score}%` }} />
                          </i>
                        </div>

                        <p>{alert.activity}</p>

                        <label className={alert.status.toLowerCase()}>
                          {alert.status}
                        </label>
                      </div>
                    ))
                  ) : (
                    <p className="empty-state">
                      No alerts match this filter.
                    </p>
                  )}

                  <p className="results-count" aria-live="polite">
                    Showing {filteredAlerts.length} of {alerts.length}{" "}
                    sample alerts
                  </p>
                </article>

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
                    {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(
                      (day) => <span key={day}>{day}</span>
                    )}
                  </div>
                </article>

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

                <article className="panel" id="investigate">
                  <PanelTitle
                    title="My investigation queue"
                    detail="Assigned to you"
                    action="Investigation queue"
                  />

                  <input
                    className="form-control search-input"
                    type="search"
                    placeholder="Search by case ID or entity..."
                    value={searchTerm}
                    onChange={(event) =>
                      setSearchTerm(event.target.value)
                    }
                  />

                  <p className="results-count">
                    {filteredInvestigations.length} investigations found
                  </p>

                  {filteredInvestigations.length > 0 ? (
                    filteredInvestigations.map((investigation) => (
                      <button
                        className="queue queue-button"
                        key={investigation.id}
                        type="button"
                        onClick={() =>
                          setSelectedCaseId(investigation.id)
                        }
                      >
                        <span>◎</span>

                        <div>
                          <b>Case {investigation.id}</b>
                          <small>
                            {investigation.entity} · {investigation.due}
                            {" · "}
                            {investigation.description}
                          </small>
                          <small>
                            Status: {investigation.status} · Analyst:{" "}
                            {investigation.analyst}
                          </small>
                        </div>

                        <label className={investigation.risk.toLowerCase()}>
                          {investigation.risk}
                        </label>
                      </button>
                    ))
                  ) : (
                    <p className="empty-state">
                      No investigations match your search.
                    </p>
                  )}
                </article>
              </section>
            </>
          )}
        </div>
      </main>

      {isModalOpen && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal();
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
                <p className="eyebrow">CASE MANAGEMENT</p>
                <h2 id="modal-title">Create Investigation</h2>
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
              <label className="form-label" htmlFor="entity">
                Customer / Entity Name
              </label>

              <input
                className="form-control"
                id="entity"
                type="text"
                placeholder="Enter customer or company name"
                value={entity}
                onChange={(event) => setEntity(event.target.value)}
                maxLength={100}
                required
                autoFocus
              />

              <label className="form-label" htmlFor="description">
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

              <label className="form-label" htmlFor="risk">
                Risk Level
              </label>

              <select
                className="form-control"
                id="risk"
                value={risk}
                onChange={(event) =>
                  setRisk(event.target.value as AlertStatus)
                }
              >
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Review">Review</option>
              </select>

              <div className="modal-actions">
                <button
                  className="cancel-button"
                  type="button"
                  onClick={closeModal}
                >
                  Cancel
                </button>

                <button className="primary" type="submit">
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
      <span className="preview-label">{action === "Investigation queue" ? "Session workspace" : "Sample"}</span>
    </div>
  );
}
