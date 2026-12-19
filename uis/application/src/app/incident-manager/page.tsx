"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import "./incident-manager.css";
import { useSession } from "@/components/session-context";

type IncidentStatus = "open" | "in_progress" | "resolved" | "discarded";
type IncidentOrigin = "customer" | "branch" | "internal";
type IncidentBranch = "central" | "valencia_operations" | "miami_office" | "remote";
type IncidentCategory = "technical_failure" | "process_error" | "client_complaint" | "candidate_issue" | "staff_issue" | "sla_breach" | "data_quality" | "other";

interface Incident {
  id: number;
  title: string;
  description: string;
  category: IncidentCategory;
  status: IncidentStatus;
  origin: IncidentOrigin;
  branch: IncidentBranch;
  created_at: string;
  updated_at: string;
}

interface Summary {
  total: number;
  by_status: Record<string, number>;
  by_category: Record<string, number>;
  by_origin: Record<string, number>;
  by_branch: Record<string, number>;
}

const categories: { value: IncidentCategory; label: string }[] = [
  { value: "technical_failure", label: "Technical failure" },
  { value: "process_error", label: "Process error" },
  { value: "client_complaint", label: "Client complaint" },
  { value: "candidate_issue", label: "Candidate issue" },
  { value: "staff_issue", label: "Staff issue" },
  { value: "sla_breach", label: "SLA breach" },
  { value: "data_quality", label: "Data quality" },
  { value: "other", label: "Other" },
];

const branchOptions: { value: IncidentBranch; label: string; detail: string }[] = [
  { value: "central", label: "Central — Valencia HQ", detail: "Central" },
  { value: "valencia_operations", label: "Valencia — Operations", detail: "Valencia Operations" },
  { value: "miami_office", label: "Miami Office", detail: "Miami" },
  { value: "remote", label: "Remote (no fixed office)", detail: "Remote" },
];

const statusOptions: { value: IncidentStatus; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "in_progress", label: "In progress" },
  { value: "resolved", label: "Resolved" },
  { value: "discarded", label: "Discarded" },
];

function labelFor(value: string, options: { value: string; label: string }[]) {
  return options.find((option) => option.value === value)?.label ?? value.replaceAll("_", " ");
}

function canMoveTo(status: IncidentStatus, next: IncidentStatus): boolean {
  const transitions: Record<IncidentStatus, IncidentStatus[]> = {
    open: ["in_progress", "discarded"],
    in_progress: ["resolved", "discarded"],
    resolved: [],
    discarded: [],
  };
  return transitions[status].includes(next);
}

async function responseMessage(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (body && typeof body === "object" && "message" in body && typeof body.message === "string") return body.message;
  } catch {
    // Use the generic message when the service does not return JSON.
  }
  return "We could not complete that request. Please try again.";
}

export default function IncidentManagerPage() {
  const { request } = useSession();
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [listLoading, setListLoading] = useState(true);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [listError, setListError] = useState("");
  const [summaryError, setSummaryError] = useState("");
  const [formError, setFormError] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [updatingIds, setUpdatingIds] = useState<number[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [originFilter, setOriginFilter] = useState("");
  const [branchFilter, setBranchFilter] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<IncidentCategory | "">("");
  const [origin, setOrigin] = useState<IncidentOrigin | "">("");
  const [branch, setBranch] = useState<IncidentBranch | "">("");

  const query = useMemo(() => {
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    if (originFilter) params.set("origin", originFilter);
    if (branchFilter) params.set("branch", branchFilter);
    return params.size ? `?${params.toString()}` : "";
  }, [statusFilter, originFilter, branchFilter]);

  const loadIncidents = useCallback(async () => {
    setListLoading(true);
    setListError("");
    try {
      const response = await request(`/api/incidents${query}`);
      if (!response.ok) throw new Error(await responseMessage(response));
      const body: unknown = await response.json();
      if (!Array.isArray(body)) throw new Error("The incident list response was not valid.");
      setIncidents(body as Incident[]);
    } catch (error) {
      setListError(error instanceof Error ? error.message : "We could not load incidents. Please try again.");
    } finally {
      setListLoading(false);
    }
  }, [query, request]);

  const loadSummary = useCallback(async () => {
    setSummaryLoading(true);
    setSummaryError("");
    try {
      const response = await request("/api/incidents/summary");
      if (!response.ok) throw new Error(await responseMessage(response));
      setSummary(await response.json() as Summary);
    } catch (error) {
      setSummaryError(error instanceof Error ? error.message : "Summary metrics are temporarily unavailable.");
    } finally {
      setSummaryLoading(false);
    }
  }, [request]);

  useEffect(() => {
    // Fetching is an external synchronization; the loader updates loading/data state asynchronously.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadIncidents();
  }, [loadIncidents]);

  useEffect(() => {
    // Fetching is an external synchronization; the loader updates loading/data state asynchronously.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadSummary();
  }, [loadSummary]);

  async function submitIncident(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    setFieldError("");
    setSuccess("");
    const missing = !title.trim() ? "title" : !description.trim() ? "description" : !category ? "category" : !origin ? "origin" : !branch ? "branch" : "";
    if (missing) {
      setFieldError(missing);
      setFormError(`Please complete the ${missing.replaceAll("_", " ")} field.`);
      return;
    }
    if (title.trim().length > 120) {
      setFieldError("title");
      setFormError("Title must be 120 characters or fewer.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await request("/api/incidents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim(), description: description.trim(), category, origin, branch }),
      });
      if (!response.ok) {
        const body: unknown = await response.json().catch(() => null);
        if (body && typeof body === "object" && "field" in body && typeof body.field === "string") setFieldError(body.field);
        throw new Error(body && typeof body === "object" && "message" in body && typeof body.message === "string" ? body.message : "We could not register this incident. Check the fields and try again.");
      }
      setTitle("");
      setDescription("");
      setCategory("");
      setOrigin("");
      setBranch("");
      setSuccess("Incident registered successfully.");
      await Promise.all([loadIncidents(), loadSummary()]);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "We could not register this incident. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function updateStatus(incident: Incident, status: IncidentStatus) {
    if (!canMoveTo(incident.status, status)) return;
    const previousStatus = incident.status;
    setIncidents((current) => current.map((item) => item.id === incident.id ? { ...item, status, updated_at: new Date().toISOString() } : item));
    setUpdatingIds((current) => [...current, incident.id]);
    try {
      const response = await request(`/api/incidents/${incident.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!response.ok) throw new Error(await responseMessage(response));
      const updated = await response.json() as Incident;
      setIncidents((current) => current.map((item) => item.id === updated.id ? updated : item));
      await loadSummary();
    } catch (error) {
      setIncidents((current) => current.map((item) => item.id === incident.id ? { ...item, status: previousStatus } : item));
      setListError(`${error instanceof Error ? error.message : "Status update failed."} The incident status was restored.`);
    } finally {
      setUpdatingIds((current) => current.filter((id) => id !== incident.id));
    }
  }

  return (
    <>
      <div className="eyebrow page-kicker">Workspace / Support operations</div>
      <header className="heading incident-manager-heading">
        <div><h1>Incident manager</h1><p>Register incidents, track operational issues, and review status across Nexova.</p></div>
      </header>

      <section className="incident-manager-summary" aria-label="Incident summary">
        <div className="incident-manager-section-heading"><div><h2>Operational overview</h2><p>Live totals across all incidents</p></div><button type="button" className="button secondary" onClick={() => void loadSummary()} disabled={summaryLoading}>{summaryLoading ? "Refreshing…" : "Refresh summary"}</button></div>
        {summaryError && <div className="incident-manager-alert" role="alert"><span>{summaryError}</span><button type="button" className="text-button" onClick={() => void loadSummary()}>Retry</button></div>}
        {summaryLoading && !summary && <p className="incident-manager-muted" role="status">Loading summary metrics…</p>}
        {summary && <>
          <div className="incident-manager-stat-grid">
            <article className="incident-manager-stat total"><span>Total incidents</span><strong>{summary.total}</strong></article>
            {statusOptions.map((item) => <article className="incident-manager-stat" key={item.value}><span>{item.label}</span><strong>{summary.by_status[item.value] ?? 0}</strong></article>)}
          </div>
          <div className="incident-manager-breakdowns">
            {[
              ["By category", summary.by_category, categories],
              ["By origin", summary.by_origin, [{ value: "customer", label: "Customer" }, { value: "branch", label: "Branch" }, { value: "internal", label: "Internal" }]],
              ["By branch", summary.by_branch, branchOptions.map(({ value, label }) => ({ value, label }))],
            ].map(([heading, entries, options]) => <section className="incident-manager-breakdown" key={heading as string}>
              <h3>{heading as string}</h3>
              {Object.keys(entries as Record<string, number>).length ? Object.entries(entries as Record<string, number>).sort((a, b) => b[1] - a[1]).map(([value, count]) => <div className="incident-manager-breakdown-row" key={value}><span>{labelFor(value, options as { value: string; label: string }[])}</span><strong>{count}</strong></div>) : <p className="incident-manager-muted">No incidents yet</p>}
            </section>)}
          </div>
        </>}
      </section>

      <section className="incident-manager-panel" aria-labelledby="incident-form-heading">
        <div className="incident-manager-section-heading"><div><h2 id="incident-form-heading">Register an incident</h2><p>Capture an operational issue so the team can track it through resolution.</p></div></div>
        {formError && <div className="incident-manager-alert" role="alert">{formError}</div>}
        {success && <p className="incident-manager-success" role="status">{success}</p>}
        <form className="incident-manager-form" onSubmit={(event) => void submitIncident(event)} noValidate>
          <label className={fieldError === "title" ? "has-error" : ""}>Title <span aria-hidden="true">*</span><input required maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} aria-invalid={fieldError === "title"} aria-describedby={fieldError === "title" ? "incident-form-error" : undefined} placeholder="Briefly describe the incident" /></label>
          <label>Category <span aria-hidden="true">*</span><select required value={category} onChange={(event) => setCategory(event.target.value as IncidentCategory | "")} aria-invalid={fieldError === "category"}><option value="">Choose a category</option>{categories.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
          <label>Origin <span aria-hidden="true">*</span><select required value={origin} onChange={(event) => setOrigin(event.target.value as IncidentOrigin | "")} aria-invalid={fieldError === "origin"}><option value="">Choose an origin</option><option value="customer">Customer</option><option value="branch">Branch</option><option value="internal">Internal</option></select></label>
          <label className={`incident-branch-field${origin === "branch" ? " is-highlighted" : ""}${fieldError === "branch" ? " has-error" : ""}`}>Branch / location <span aria-hidden="true">*</span>{origin === "branch" && <small>Required: select the branch where the incident occurred.</small>}<select required value={branch} onChange={(event) => setBranch(event.target.value as IncidentBranch | "")} aria-invalid={fieldError === "branch"}><option value="">Choose a location</option>{branchOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
          <label className={`incident-description-field${fieldError === "description" ? " has-error" : ""}`}>Description <span aria-hidden="true">*</span><textarea required rows={4} value={description} onChange={(event) => setDescription(event.target.value)} aria-invalid={fieldError === "description"} placeholder="Add relevant context, impact, and any actions already taken." /></label>
          <div className="incident-manager-form-actions"><span>All fields are required. New incidents start as Open.</span><button className="button" type="submit" disabled={submitting}>{submitting ? "Registering…" : "Register incident"}</button></div>
        </form>
      </section>

      <section className="incident-manager-panel" aria-labelledby="incident-list-heading">
        <div className="incident-manager-section-heading"><div><h2 id="incident-list-heading">Incident register</h2><p>Review reports and move active incidents through the workflow.</p></div><button type="button" className="button secondary" onClick={() => void loadIncidents()} disabled={listLoading}>{listLoading ? "Refreshing…" : "Refresh list"}</button></div>
        <div className="incident-manager-filters">
          <label>Status<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="">All statuses</option>{statusOptions.map((item) => <option value={item.value} key={item.value}>{item.label}</option>)}</select></label>
          <label>Origin<select value={originFilter} onChange={(event) => setOriginFilter(event.target.value)}><option value="">All origins</option><option value="customer">Customer</option><option value="branch">Branch</option><option value="internal">Internal</option></select></label>
          <label>Branch / location<select value={branchFilter} onChange={(event) => setBranchFilter(event.target.value)}><option value="">All locations</option>{branchOptions.map((item) => <option value={item.value} key={item.value}>{item.label}</option>)}</select></label>
        </div>
        {listError && <div className="incident-manager-alert" role="alert"><span>{listError}</span><button type="button" className="text-button" onClick={() => void loadIncidents()}>Retry</button></div>}
        {listLoading ? <p className="incident-manager-muted" role="status">Loading incidents…</p> : incidents.length === 0 ? <div className="incident-manager-empty"><strong>No incidents found</strong><p>{statusFilter || originFilter || branchFilter ? "Try changing or clearing your filters." : "Register an incident above to start building the shared register."}</p></div> : <div className="incident-manager-table-wrap"><table className="incident-manager-table"><thead><tr><th>Incident</th><th>Category</th><th>Origin / location</th><th>Status</th><th>Reported</th><th>Update status</th></tr></thead><tbody>{incidents.map((incident) => <tr key={incident.id}>
          <td><strong>{incident.title}</strong><span className="incident-description-preview">{incident.description}</span></td>
          <td>{labelFor(incident.category, categories)}</td>
          <td>{labelFor(incident.origin, [{ value: "customer", label: "Customer" }, { value: "branch", label: "Branch" }, { value: "internal", label: "Internal" }])}<span className="incident-description-preview">{labelFor(incident.branch, branchOptions.map(({ value, label }) => ({ value, label })))}</span></td>
          <td><span className={`incident-status-badge status-${incident.status}`}>{labelFor(incident.status, statusOptions)}</span></td>
          <td>{new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(incident.created_at))}</td>
          <td><select aria-label={`Update status for ${incident.title}`} value={incident.status} disabled={updatingIds.includes(incident.id) || !statusOptions.some((next) => canMoveTo(incident.status, next.value))} onChange={(event) => void updateStatus(incident, event.target.value as IncidentStatus)}><option value={incident.status}>{labelFor(incident.status, statusOptions)}</option>{statusOptions.filter((next) => canMoveTo(incident.status, next.value)).map((next) => <option key={next.value} value={next.value}>{next.label}</option>)}</select></td>
        </tr>)}</tbody></table></div>}
      </section>
    </>
  );
}