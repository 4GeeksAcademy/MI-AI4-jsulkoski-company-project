"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { categories, Supplier, SupplierCategory, SupplierCountry, SupplierStatus } from "@/types/supplier";

import { useSession } from "@/components/AuthGate";

const API_URL = "/api";
const categoryLabels: Record<SupplierCategory, string> = {
  job_boards: "Job boards",
  ats_software: "ATS software",
  assessment_tools: "Assessment tools",
  training_platforms: "Training platforms",
  payroll_and_hr_software: "Payroll & HR software",
  video_interview: "Video interview",
  background_check: "Background checks",
  office_and_facilities: "Office & facilities",
  it_and_software_licenses: "IT & software licenses",
};

function money(supplier: Supplier): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: supplier.currency }).format(supplier.monthly_rate);
}

function friendlyError(error: unknown): string {
  return error instanceof Error ? error.message : "The request could not be completed.";
}

export default function SupplierDirectoryPage() {
  const { request } = useSession();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [country, setCountry] = useState("");
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [rateEdits, setRateEdits] = useState<Record<number, string>>({});

  const loadSuppliers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (country) params.set("country", country);
      if (category) params.set("category", category);
      const response = await request(`${API_URL}/suppliers?${params}`, { cache: "no-store" });
      if (!response.ok) throw new Error(`Could not load suppliers (HTTP ${response.status}).`);
      setSuppliers(await response.json() as Supplier[]);
    } catch (reason) {
      setError(friendlyError(reason));
    } finally {
      setLoading(false);
    }
  }, [country, category, request]);

  useEffect(() => { void loadSuppliers(); }, [loadSuppliers]);

  const visibleSuppliers = useMemo(() => {
    const term = search.trim().toLowerCase();
    return suppliers.filter((supplier) => !term || supplier.name.toLowerCase().includes(term) || (supplier.contact_email ?? "").toLowerCase().includes(term));
  }, [suppliers, search]);
  const activeCount = suppliers.filter((supplier) => supplier.status === "active").length;
  const suspendedCount = suppliers.length - activeCount;
  const renewalSoon = (renewalDate?: string | null) => {
    if (!renewalDate) return false;
    const daysRemaining = (new Date(`${renewalDate}T00:00:00`).getTime() - new Date().setHours(0, 0, 0, 0)) / 86_400_000;
    return daysRemaining >= 0 && daysRemaining <= 60;
  };

  async function createSupplier(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setFeedback("");
    const form = new FormData(event.currentTarget);
    if (form.getAll("categories").length === 0) {
      setError("Select at least one supplier category.");
      return;
    }
    setSaving(true);
    const countryValue = String(form.get("country")) as SupplierCountry;
    const currency = countryValue === "Spain" ? "EUR" : "USD";
    const payload = {
      name: String(form.get("name")).trim(),
      country: countryValue,
      categories: form.getAll("categories").map(String),
      monthly_rate: Number(form.get("monthly_rate")),
      currency,
      status: "active" as SupplierStatus,
      contract_renewal_date: String(form.get("contract_renewal_date") || "") || null,
      contact_email: String(form.get("contact_email") || "") || null,
      notes: String(form.get("notes") || "") || null,
    };
    try {
      const response = await request(`${API_URL}/suppliers`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        const detail = body && typeof body === "object" && "detail" in body ? JSON.stringify(body.detail) : `HTTP ${response.status}`;
        throw new Error(`Supplier was not saved: ${detail}`);
      }
      setFeedback("Supplier registered successfully.");
      setModalOpen(false);
      await loadSuppliers();
    } catch (reason) {
      setError(friendlyError(reason));
    } finally {
      setSaving(false);
    }
  }

  async function updateRate(supplier: Supplier) {
    const updatedRate = Number(rateEdits[supplier.id] ?? supplier.monthly_rate);
    setError("");
    setFeedback("");
    try {
      const response = await request(`${API_URL}/suppliers/${supplier.id}/rate`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ monthly_rate: updatedRate }) });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.detail ? JSON.stringify(body.detail) : `Rate update failed (HTTP ${response.status}).`);
      const updated = body as Supplier;
      setSuppliers((current) => current.map((item) => item.id === updated.id ? updated : item));
      setRateEdits((current) => { const next = { ...current }; delete next[supplier.id]; return next; });
      setFeedback(`${supplier.name}'s monthly rate was updated.`);
    } catch (reason) {
      setError(friendlyError(reason));
    }
  }

  async function updateStatus(supplier: Supplier) {
    const nextStatus: SupplierStatus = supplier.status === "active" ? "suspended" : "active";
    setError("");
    setFeedback("");
    try {
      const response = await request(`${API_URL}/suppliers/${supplier.id}/status`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: nextStatus }) });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.detail ? JSON.stringify(body.detail) : `Status update failed (HTTP ${response.status}).`);
      const updated = body as Supplier;
      setSuppliers((current) => current.map((item) => item.id === updated.id ? updated : item));
      setFeedback(`${supplier.name} is now ${nextStatus}.`);
    } catch (reason) {
      setError(friendlyError(reason));
    }
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">N<span style={{ color: "#75c6a6" }}>.</span> <small>People & Operations</small></div>
        <div className="nav-label">Workspace</div>
        <div className="nav-link"><span>▦</span><span>Overview</span></div>
        <div className="nav-link"><span>♙</span><span>Talent pipeline</span></div>
        <div className="nav-link active"><span>◇</span><span>Supplier directory</span></div>
      </aside>

      <main className="workspace">
        <div className="topline"><div className="eyebrow">Nexova / Procurement</div><div className="user-chip">Patricia Solís · HR Manager</div></div>
        <header className="heading">
          <div><h1>Supplier directory</h1><p>One reliable view of Nexova&apos;s external partners and monthly spend.</p></div>
          <button className="button" onClick={() => { setError(""); setModalOpen(true); }}>＋ Register supplier</button>
        </header>

        <section className="stats" aria-label="Supplier summary">
          <div className="stat"><span>Directory suppliers</span><strong>{suppliers.length}</strong></div>
          <div className="stat"><span>Active partners</span><strong>{activeCount}</strong></div>
          <div className="stat"><span>Suspended · retained for history</span><strong>{suspendedCount}</strong></div>
        </section>

        {error && <p className="error" role="alert">{error}</p>}
        {feedback && <p className="success" role="status">{feedback}</p>}

        <section className="panel" aria-label="Supplier list">
          <div className="filters">
            <label className="field">Country<select value={country} onChange={(event) => setCountry(event.target.value)}><option value="">All countries</option><option value="Spain">Spain</option><option value="USA">USA</option></select></label>
            <label className="field">Category<select value={category} onChange={(event) => setCategory(event.target.value)}><option value="">All categories</option>{categories.map((item) => <option key={item} value={item}>{categoryLabels[item]}</option>)}</select></label>
            <label className="field search-field">Search supplier<input type="search" placeholder="Name or contact email" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Supplier</th><th>Country</th><th>Categories</th><th>Monthly rate</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {loading ? <tr><td className="empty" colSpan={6}>Loading directory…</td></tr> : visibleSuppliers.length === 0 ? <tr><td className="empty" colSpan={6}>No suppliers match these filters.</td></tr> : visibleSuppliers.map((supplier) => (
                  <tr key={supplier.id}>
                    <td><span className="supplier-name">{supplier.name}</span><span className="secondary-text">{supplier.contact_email || "No contact email"}</span>{renewalSoon(supplier.contract_renewal_date) && <span className="renewal-alert">Renewal due within 60 days · {supplier.contract_renewal_date}</span>}</td>
                    <td>{supplier.country}</td>
                    <td><div className="category-list">{supplier.categories.map((item) => <span className="category-tag" key={item}>{categoryLabels[item]}</span>)}</div></td>
                    <td><div className="actions"><input aria-label={`Monthly rate for ${supplier.name}`} className="input" style={{ width: 105, minHeight: 34 }} type="number" min="0.01" step="0.01" value={rateEdits[supplier.id] ?? supplier.monthly_rate} onChange={(event) => setRateEdits((current) => ({ ...current, [supplier.id]: event.target.value }))} /><span>{supplier.currency}</span><button className="icon-button" onClick={() => void updateRate(supplier)}>Save</button></div><span className="secondary-text">Updated {new Date(supplier.updated_at).toLocaleDateString()}</span></td>
                    <td><span className={`badge ${supplier.status}`}>{supplier.status}</span></td>
                    <td><button className="icon-button" onClick={() => void updateStatus(supplier)}>{supplier.status === "active" ? "Suspend" : "Activate"}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="notice">Showing {visibleSuppliers.length} of {suppliers.length} suppliers</div>
        </section>
      </main>

      {modalOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModalOpen(false); }}>
        <section className="modal" role="dialog" aria-modal="true" aria-labelledby="register-title">
          <div className="modal-head"><div><h2 id="register-title">Register a supplier</h2><p className="eyebrow">Add a partner to the official directory.</p></div><button className="icon-button" aria-label="Close" onClick={() => setModalOpen(false)}>✕</button></div>
          <form onSubmit={createSupplier}>
            <div className="form-grid">
              <label className="field full">Supplier name<input required minLength={1} name="name" placeholder="Company or platform name" /></label>
              <label className="field">Country<select name="country" defaultValue="Spain"><option value="Spain">Spain</option><option value="USA">USA</option></select></label>
              <label className="field">Monthly rate<input required type="number" name="monthly_rate" min="0.01" step="0.01" /></label>
              <fieldset className="field full" style={{ border: 0, padding: 0, margin: 0 }}><legend>Categories · select at least one</legend><div className="form-grid">{categories.map((item) => <label key={item} style={{ display: "flex", gap: 8, alignItems: "center", color: "var(--ink)", fontSize: 12 }}><input type="checkbox" name="categories" value={item} />{categoryLabels[item]}</label>)}</div></fieldset>
              <label className="field">Renewal date<input type="date" name="contract_renewal_date" /></label>
              <label className="field">Contact email<input type="email" name="contact_email" placeholder="contact@supplier.com" /></label>
              <label className="field full">Internal notes<input name="notes" placeholder="Optional procurement notes" /></label>
            </div>
            <p className="eyebrow">Currency follows country automatically: Spain · EUR, USA · USD. New suppliers start as active.</p>
            <div className="modal-actions"><button type="button" className="button secondary" onClick={() => setModalOpen(false)}>Cancel</button><button className="button" disabled={saving}>{saving ? "Saving…" : "Register supplier"}</button></div>
          </form>
        </section>
      </div>}
    </div>
  );
}
