import { useEffect, useState } from "react";

type Level = "Low" | "Review" | "High" | "Critical";
export type ReplayEntry = {
  id: number; timestamp: string; from_bank: string; to_bank: string;
  amount: number; currency: string; payment_format: string; score: number; level: Level;
};
type Status = {
  state: "idle" | "running" | "paused" | "stopped" | "completed" | "error";
  mode: "model" | "demo" | null; speed: number; dataset: string | null;
  dataset_ready: boolean; dataset_name: string; model_file_present: boolean;
  read: number; processed: number; skipped: number; counts: Record<Level, number>;
  flagged: number; recent: ReplayEntry[]; alerts: ReplayEntry[];
  activity: {processed: number; flagged: number}[]; error: string | null;
};
type Props = { onInvestigate: (entry: ReplayEntry, mode: "model" | "demo") => void };
const format = (value: number) => value.toLocaleString("en-IN");
const levels: Level[] = ["Low", "Review", "High", "Critical"];

async function api<T>(path: string, body?: object): Promise<T> {
  const response = await fetch("/api/v1/replay/" + path, {
    ...(body ? {method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify(body)} : {}),
    signal: AbortSignal.timeout(10000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Replay service unavailable.");
  return data;
}

export function TransactionReplay({onInvestigate}: Props) {
  const [status, setStatus] = useState<Status | null>(null);
  const [speed, setSpeed] = useState(100);
  const [mode, setMode] = useState<"model" | "demo">("model");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [connection, setConnection] = useState(false);
  const [alertLevel, setAlertLevel] = useState<"All" | "High" | "Critical">("All");
  const [alertSearch, setAlertSearch] = useState("");
  const [exporting, setExporting] = useState(false);
  // Request sequencing prevents a delayed poll from overwriting a newer command result.
  const [sequence] = useState(() => ({value: 0, pending: false}));
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      const requestId = ++sequence.value;
      try {
        const result = await api<Status>("status");
        if (active && requestId === sequence.value && !sequence.pending) {
          setStatus(result); setConnection(true);
        }
      } catch {
        if (active && requestId === sequence.value && !sequence.pending) setConnection(false);
      } finally {
        if (active) timer = setTimeout(poll, 1000);
      }
    }
    void poll();
    return () => {active = false; clearTimeout(timer);};
  }, [sequence]);

  async function command(action: string) {
    if (sequence.pending) return;
    sequence.pending = true;
    const requestId = ++sequence.value;
    setBusy(true); setError("");
    try {
      const result = await api<Status>(action === "start" ? "start" : "control",
        action === "start" ? {mode, speed} : {action, ...(action === "speed" ? {speed} : {})});
      // Polls are suppressed during commands; always apply this authoritative response.
      if (requestId <= sequence.value) setStatus(result);
      setConnection(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Command failed.");
    } finally {
      sequence.pending = false; ++sequence.value; setBusy(false);
    }
  }
  async function exportAlerts() {
    setExporting(true); setError("");
    try {
      const params = new URLSearchParams({level: alertLevel, search: alertSearch.trim()});
      const response = await fetch("/api/v1/replay/report?" + params, {signal: AbortSignal.timeout(10000)});
      if (!response.ok) throw new Error("Alert export failed. Check the replay service.");
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url; link.download = "finguard-alerts.csv"; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Alert export failed.");
    } finally {setExporting(false);}
  }

  const query = alertSearch.trim().toLowerCase();
  const filteredAlerts = (status?.alerts ?? []).filter(entry =>
    (alertLevel === "All" || entry.level === alertLevel) &&
    [entry.id, entry.timestamp, entry.from_bank, entry.to_bank, entry.currency, entry.payment_format]
      .join(" ").toLowerCase().includes(query));
  const flagRate = status?.processed ? (100 * status.flagged / status.processed).toFixed(2) + "%" : "—";
  const active = status?.state === "running" || status?.state === "paused";
  const disabled = busy || !connection;
  const maxBar = Math.max(1, ...(status?.activity.map(a => a.flagged) ?? []));
  return (
    <section id="replay" className="panel replay-panel" aria-labelledby="replay-title">
      <div className="panel-title analyzer-heading">
        <div><h2 id="replay-title">Live transaction simulation</h2><p>Replay historical synthetic IBM AML transactions on your command — not a live bank feed.</p></div>
        <span className={"replay-state "+(active ? "is-active" : "")} role="status">{connection ? (status?.state ?? "Connecting") : "Backend unavailable"}</span>
      </div>
      <div className="replay-source">
        <div><strong>{status?.dataset_name ?? "LI-Small_Trans.csv"}</strong><small>{status?.dataset_ready ? "Local dataset ready" : "Waiting for local dataset"}</small></div>
        <div><strong>{status?.model_file_present ? "Model file detected" : "No trained model file"}</strong><small>{status?.mode ? "Current run: "+status.mode : "Select scoring mode"}</small></div>
      </div>
      <div className="replay-controls">
        <label className="form-label">Scoring mode
          <select className="form-control" value={active ? status?.mode ?? mode : mode} disabled={active || busy} onChange={e=>setMode(e.target.value as "model"|"demo")}>
            <option value="model">Trained ML model</option><option value="demo">Illustrative demo rules</option>
          </select>
        </label>
        <label className="form-label">Target transactions/sec
          <select className="form-control" value={speed} disabled={busy} onChange={e=>setSpeed(Number(e.target.value))}>
            {[1,10,25,50,100,250,500,1000].map(n=><option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        {active && <button className="cancel-button" disabled={disabled||speed===status?.speed} onClick={()=>command("speed")}>Apply speed</button>}
      </div>
      <div className="replay-buttons">
        <button className="primary" disabled={disabled||active||!status?.dataset_ready||(mode==="model"&&!status?.model_file_present)} onClick={()=>command("start")}>▶ Start</button>
        <button className="cancel-button" disabled={disabled||status?.state!=="running"} onClick={()=>command("pause")}>Ⅱ Pause</button>
        <button className="cancel-button" disabled={disabled||status?.state!=="paused"} onClick={()=>command("resume")}>▶ Resume</button>
        <button className="cancel-button" disabled={disabled||!active} onClick={()=>command("stop")}>■ Stop</button>
        <button className="cancel-button" disabled={disabled||active||status?.state==="idle"} onClick={()=>command("reset")}>↻ Reset</button>
      </div>
      {!status?.dataset_ready && connection && <p className="analysis-error">CSV missing. Put the existing IBM AML CSV in data/raw/ibm_aml/ or set AML_REPLAY_CSV in the backend environment.</p>}
      {status?.dataset_ready && !status.model_file_present && <p className="analysis-disclaimer">Train the ML model first, or explicitly select demo rules. Demo scores are illustrative, not findings of laundering.</p>}
      {(error || status?.error) && <p className="analysis-error" role="alert">{error || status?.error}</p>}
      <div className="replay-metrics">
        <div><small>Processed</small><strong>{format(status?.processed??0)}</strong></div>
        <div><small>High / critical alerts</small><strong className="replay-danger">{format(status?.flagged??0)}</strong></div>
        <div><small>Critical</small><strong className="replay-danger">{format(status?.counts.Critical??0)}</strong></div>
        <div><small>Skipped rows</small><strong>{format(status?.skipped??0)}</strong></div>
        <div><small>Flag rate</small><strong>{flagRate}</strong></div>
      </div>
      <div className="replay-chart">
        <div><h3>Risk distribution</h3><p>{format(status?.read??0)} rows read · {status?.mode??"No active run"}{active ? " · "+status?.speed+" tx/s target" : ""}</p></div>
        <div className="distribution" aria-label="Risk distribution">
          {levels.map(l=>(status?.counts[l]??0)>0 && <div key={l} className={"replay-bar risk-"+l.toLowerCase()} style={{flex:status?.counts[l]}} title={l+": "+status?.counts[l]}/>)}
        </div>
        <div className="replay-legend">{levels.map(l=><span key={l}><i className={"replay-bar risk-"+l.toLowerCase()}/>{l} {format(status?.counts[l]??0)}</span>)}</div>
        <h3>Recent alert activity</h3>
        <div className="replay-activity" aria-label="Flagged transactions per recent batch">
          {status?.activity.length ? status.activity.map((a,i)=><div key={i} style={{height:Math.max(3, 100*a.flagged/maxBar)+"%"}} title={a.flagged+" flags; "+a.processed+" total processed"}/>) : <p>Start a replay to see alert activity.</p>}
        </div>
      </div>
      <div className="replay-tables">
        <div>
          <h3>Latest transactions <span>{status?.recent.length??0}</span></h3>
          <div className="replay-scroll">
            <table><thead><tr><th>Row / original time</th><th>Amount paid</th><th>Risk</th></tr></thead>
              <tbody>{status?.recent.map(entry=><tr key={entry.id}><td>#{entry.id}<small>{entry.timestamp}</small></td><td>{format(entry.amount)}<small>{entry.currency} · {entry.payment_format}</small></td><td><span className={"risk-tag replay-"+entry.level.toLowerCase()}>{entry.level} · {entry.score.toFixed(1)}</span></td></tr>)}</tbody></table>
            {!status?.recent.length && <p className="empty-state">No transactions processed yet.</p>}
          </div>
        </div>
        <div>
          <h3>Suspicious activity queue <span>{filteredAlerts.length} / {status?.alerts.length??0} retained</span></h3>
          <div className="replay-filter">
            <label className="form-label">Search alerts<input className="form-control" type="search" maxLength={200} value={alertSearch} onChange={e=>setAlertSearch(e.target.value)} placeholder="Row ID, bank, currency…" /></label>
            <label className="form-label">Risk level<select className="form-control" value={alertLevel} onChange={e=>setAlertLevel(e.target.value as typeof alertLevel)}><option>All</option><option>High</option><option>Critical</option></select></label>
            <button className="cancel-button" disabled={!connection || !status?.mode || exporting || !filteredAlerts.length} onClick={exportAlerts}>{exporting ? "Exporting…" : "Export CSV"}</button>
          </div>
          <div className="replay-scroll">
            {filteredAlerts.map(entry=><div key={entry.id} className="replay-alert"><div><strong>Transaction #{entry.id}</strong><small>{entry.from_bank} → {entry.to_bank} · {format(entry.amount)} {entry.currency}</small><span className={"risk-tag replay-"+entry.level.toLowerCase()}>{entry.level} · {entry.score.toFixed(1)}</span></div><button className="cancel-button" onClick={()=>onInvestigate(entry,status!.mode!)}>Investigate</button></div>)}
            {!filteredAlerts.length && <p className="empty-state">{status?.alerts.length ? "No alerts match these filters." : "No high or critical scores in this run."}</p>}
          </div>
        </div>
      </div>
      <p className="analysis-disclaimer">Only the latest 30 transactions and 50 alerts are retained. CSV exports matching retained alerts, not the entire run. Scores are experimental and uncalibrated; flags require human review. Replay state resets when the backend restarts.</p>
    </section>
  );
}
