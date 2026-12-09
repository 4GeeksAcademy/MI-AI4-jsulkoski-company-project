"use client";

import { useState } from "react";
import Link from "next/link";
import { useSession } from "@/components/session-context";
import "./incidents.css";

interface AnalysisMetrics {
  total_records: number;
  valid_records: number;
  invalid_records: number;
  invalid_breakdown: Record<string, number>;
  category_breakdown: Record<string, number>;
  status_breakdown: Record<string, number>;
  avg_satisfaction: number;
  num_closed_with_score: number;
  satisfaction_distribution: Record<number, number>;
}

export default function IncidentAnalysisPage() {
  const { request } = useSession();
  const [metrics, setMetrics] = useState<AnalysisMetrics | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [exporting, setExporting] = useState(false);

  async function analyze(file?: File) {
    if (!file) return;
    setError("");
    setFeedback("");
    setMetrics(null);
    if (!file.name.toLowerCase().endsWith(".csv")) {
      setError("Choose a CSV file to analyze.");
      return;
    }

    const form = new FormData();
    form.append("file", file);
    setLoading(true);
    try {
      const response = await request("/api/incidents/analyze", { method: "POST", body: form });
      if (!response.ok) throw new Error("We could not analyze this file. Check that it is a valid CSV and try again.");
      const body: unknown = await response.json();
      setMetrics(body as AnalysisMetrics);
      setFeedback(`${file.name} analyzed successfully.`);
    } catch {
      setError("We could not analyze this file. Check your connection and CSV format, then try again.");
    } finally {
      setLoading(false);
    }
  }

  async function exportResults() {
    setError("");
    setExporting(true);
    try {
      const response = await request("/api/incidents/results/export");
      if (!response.ok) {
        throw new Error("We could not download the results. Please try again.");
      }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = "results.csv";
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setError("We could not download the results. Please try again.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <div className="eyebrow page-kicker">Workspace / Support operations</div>
      <header className="heading">
        <div><h1>Incident analysis</h1><p>Upload a support-ticket CSV to review quality and service metrics.</p></div>
      </header>

      <label className={`incident-upload${loading ? " is-loading" : ""}`}>
        <input type="file" accept=".csv,text/csv" disabled={loading} onChange={(event) => { void analyze(event.currentTarget.files?.[0]); event.currentTarget.value = ""; }} />
        <span className="incident-upload-icon" aria-hidden="true">▤</span>
        <strong>{loading ? "Analyzing your file…" : "Choose a CSV file"}</strong>
        <span>{loading ? "Please wait while the report is prepared." : "Click to browse or drag a CSV file here. Maximum size: 5 MB."}</span>
      </label>

      {error && <div className="error" role="alert"><p>{error}</p><button className="button secondary" type="button" onClick={() => metrics ? void exportResults() : document.querySelector<HTMLInputElement>('input[type="file"]')?.click()}>{metrics ? "Try download again" : "Choose another CSV"}</button><Link className="button secondary" href="/">Back to workspace</Link></div>}
      {feedback && <p className="success" role="status">{feedback}</p>}

      {metrics && (
        <section className="incident-results" aria-label="Incident analysis results">
          <div className="incident-results-heading"><div><h2>Analysis results</h2><p>{metrics.total_records} records processed</p></div><button type="button" className="button" disabled={exporting} onClick={() => void exportResults()}>{exporting ? "Preparing download…" : "Download results CSV"}</button></div>
          <div className="incident-stat-grid">
            <article className="incident-stat"><span>Total records</span><strong>{metrics.total_records}</strong></article>
            <article className="incident-stat"><span>Valid records</span><strong>{metrics.valid_records}</strong><small>{metrics.total_records ? ((metrics.valid_records / metrics.total_records) * 100).toFixed(1) : "0.0"}% of total</small></article>
            <article className="incident-stat"><span>Invalid records</span><strong>{metrics.invalid_records}</strong><small>{metrics.total_records ? ((metrics.invalid_records / metrics.total_records) * 100).toFixed(1) : "0.0"}% of total</small></article>
            <article className="incident-stat"><span>Average satisfaction</span><strong>{metrics.avg_satisfaction.toFixed(2)}<small> / 5</small></strong><small>{metrics.num_closed_with_score} scored closed tickets</small></article>
          </div>

          <div className="incident-breakdowns">
            {Object.entries({ Categories: metrics.category_breakdown, Statuses: metrics.status_breakdown, "Invalid records": metrics.invalid_breakdown }).map(([title, entries]) => (
              <section className="incident-breakdown" key={title}><h3>{title}</h3>
                {Object.keys(entries).length ? Object.entries(entries).sort((a, b) => b[1] - a[1]).map(([label, count]) => (
                  <div className="incident-breakdown-row" key={label}><span>{label}</span><strong>{count}</strong><div className="incident-bar"><span style={{ width: `${metrics.total_records ? Math.min(100, count / metrics.total_records * 100) : 0}%` }} /></div></div>
                )) : <p className="incident-muted">No records</p>}
              </section>
            ))}
          </div>
          <section className="incident-breakdown satisfaction-breakdown"><h3>Satisfaction score distribution</h3>
            <div className="satisfaction-score-grid">{[1, 2, 3, 4, 5].map((score) => <div key={score}><span>Score {score}</span><strong>{metrics.satisfaction_distribution[score] ?? 0}</strong></div>)}</div>
          </section>
        </section>
      )}
    </>
  );
}