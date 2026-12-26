import { useEffect, useState } from "react";
import type { FormEvent } from "react";

type Transaction = {
  timestamp: string; from_bank: string; to_bank: string;
  from_account: string; to_account: string;
  amount_paid: string; amount_received: string;
  payment_currency: string; receiving_currency: string; payment_format: string;
};
type Result = {
  mode: "demo" | "model"; score: number; level: "Low" | "Review" | "High";
  observations: string[]; factors: { label: string; value: number }[];
  factor_unit: string; disclaimer: string;
};
type Entry = Result & { id: number };
const example: Transaction = {
  timestamp: "2026-12-23T10:30", from_bank: "10", to_bank: "10",
  from_account: "A100", to_account: "B200", amount_paid: "250",
  amount_received: "250", payment_currency: "US Dollar",
  receiving_currency: "US Dollar", payment_format: "ACH",
};
const reviewExample: Transaction = {
  ...example, timestamp: "2026-12-26T23:00", to_bank: "20",
  amount_paid: "15000", amount_received: "14000", receiving_currency: "Euro",
  payment_format: "Wire",
};
const fields: { key: keyof Transaction; label: string; type: string }[] = [
  {key:"timestamp",label:"Transaction date and time",type:"datetime-local"},
  {key:"payment_format",label:"Payment format",type:"text"},
  {key:"from_bank",label:"Sending bank ID",type:"text"},
  {key:"to_bank",label:"Receiving bank ID",type:"text"},
  {key:"from_account",label:"Sending account ID",type:"text"},
  {key:"to_account",label:"Receiving account ID",type:"text"},
  {key:"amount_paid",label:"Amount paid",type:"number"},
  {key:"amount_received",label:"Amount received",type:"number"},
  {key:"payment_currency",label:"Payment currency",type:"text"},
  {key:"receiving_currency",label:"Receiving currency",type:"text"},
];

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch("/api/v1/detection/" + path, {
    ...options, signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(typeof body.detail === "string" ? body.detail :
      response.status === 422 ? "Please check the transaction fields." : "Analysis service unavailable.");
  }
  return response.json();
}

export function TransactionAnalyzer() {
  const [form, setForm] = useState(example);
  const [connection, setConnection] = useState("Connecting…");
  const [history, setHistory] = useState<Entry[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    request<{mode: string}>("status").then(data => {
      if (active) setConnection(data.mode === "model" ? "ML model ready" : "Demo mode · no trained model");
    }).catch(() => { if (active) setConnection("Service unavailable · check backend"); });
    return () => { active = false; };
  }, []);
  function loadExample(value: Transaction) {
    setForm(value); setResult(null); setError("");
  }
  async function analyze(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setResult(null); setError("");
    try {
      const data = await request<Result>("predict", {
        method: "POST", headers: {"Content-Type":"application/json"},
        body: JSON.stringify({...form, timestamp: form.timestamp.replace("T"," "),
          amount_paid: Number(form.amount_paid), amount_received: Number(form.amount_received)}),
      });
      setResult(data);
      setConnection(data.mode === "model" ? "ML model ready" : "Demo mode · no trained model");
      setHistory(previous => [...previous, {...data, id: previous.length + 1}]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to analyze transaction.");
    } finally { setBusy(false); }
  }
  const sameMode = history.filter(entry => entry.mode === (result?.mode ?? history.at(-1)?.mode));
  const counts = ["Low", "Review", "High"].map(level => ({
    level, value: sameMode.filter(entry => entry.level === level).length,
  }));
  return (
    <section className="panel analyzer" id="analyze" aria-labelledby="analyzer-title">
      <div className="panel-title analyzer-heading">
        <div><h2 id="analyzer-title">Transaction risk analyzer</h2>
          <p>Submit a transaction for experimental AML screening.</p></div>
        <span className="connection-status" role="status">{connection}</span>
      </div>
      <div className="analyzer-layout">
        <form onSubmit={analyze} className="analyzer-form">
          <div className="analyzer-examples">
            <button type="button" className="cancel-button" disabled={busy} onClick={() => loadExample(example)}>Load example A</button>
            <button type="button" className="cancel-button" disabled={busy} onClick={() => loadExample(reviewExample)}>Load example B</button>
          </div>
          <div className="analyzer-fields">
            {fields.map(({key,label,type}) => (
              <label key={key} className="form-label" htmlFor={"txn-"+key}>{label}
                <input id={"txn-"+key} className="form-control" required disabled={busy}
                  type={type} value={form[key]} min={type === "number" ? "0" : undefined}
                  max={type === "number" ? "1000000000000000" : undefined}
                  step={type === "number" ? "any" : undefined} maxLength={type === "text" ? 80 : undefined}
                  onChange={event => { setForm(prev => ({...prev, [key]:event.target.value})); setResult(null); setError(""); }}
                />
              </label>
            ))}
          </div>
          <button className="primary analyzer-submit" type="submit" disabled={busy}>{busy ? "Analyzing…" : "Analyze transaction"}</button>
          {error && <p className="analysis-error" role="alert">{error}</p>}
        </form>
        <div className="analyzer-result" aria-live="polite">
          {result ? <>
            <div className="result-top"><small>{result.mode === "model" ? "ML SCORE" : "DEMO SCORE"}</small>
              <span className={"risk-tag risk-"+result.level.toLowerCase()}>{result.level}</span></div>
            <div className="score-display"><strong>{result.score.toFixed(1)}</strong><span>/100</span></div>
            <div className="score-track" role="meter" aria-label="Transaction score" aria-valuemin={0} aria-valuemax={100} aria-valuenow={result.score}>
              <div className={"score-fill risk-"+result.level.toLowerCase()} style={{width:result.score+"%"}}/>
            </div>
            <p className="analysis-disclaimer">{result.disclaimer}</p>
            <h3>Observed transaction features</h3>
            <ul>{result.observations.map(item => <li key={item}>{item}</li>)}</ul>
            <h3>{result.mode === "model" ? "Largest model feature contributions" : "Illustrative scoring rules"}</h3>
            {result.factors.length ? <ul className="factor-list">{result.factors.map(factor =>
              <li key={factor.label}><span>{factor.label}</span><b>{factor.value > 0 ? "+" : ""}{factor.value} {result.factor_unit}</b></li>)}</ul> :
              <p>No listed factors contributed to this score.</p>}
          </> : <div className="analysis-empty"><span>◎</span><h3>Ready to analyze</h3><p>Fill in transaction details or load a sample to see a score and its contributing factors.</p></div>}
        </div>
      </div>
      <div className="analysis-history">
        <h3>Session analysis</h3>
        <p>Only transactions you analyze here. Scores from different modes are not combined; history resets when leaving this view or reloading.</p>
        {sameMode.length > 0 ? <>
          <div className="analysis-counts">{counts.map(({level,value}) => <div key={level}><span className={"risk-tag risk-"+level.toLowerCase()}>{level}</span><strong>{value}</strong></div>)}</div>
          <div className="distribution" aria-label="Session score categories">{counts.filter(c=>c.value>0).map(c => <div key={c.level} className={"risk-"+c.level.toLowerCase()} style={{flex:c.value}} title={c.level+": "+c.value}/>)}</div>
          <div className="analysis-entries">{sameMode.slice(-5).reverse().map(entry => <div key={entry.id}><span>Analysis {entry.id} · {entry.mode}</span><b>{entry.score.toFixed(1)}/100</b><span className={"risk-tag risk-"+entry.level.toLowerCase()}>{entry.level}</span></div>)}</div>
        </> : <p>No transactions analyzed in this session.</p>}
      </div>
    </section>
  );
}
