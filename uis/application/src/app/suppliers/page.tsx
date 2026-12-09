"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { categories, Supplier, SupplierCategory, SupplierCountry, SupplierStatus } from "@/types/supplier";

import { useSession } from "@/components/session-context";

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

function friendlyError(error: unknown): string {
  return error instanceof Error && error.message.startsWith("SAFE:")
    ? error.message.slice(5)
    : "We could not complete that supplier request. Please try again or contact support.";
}

export default function SupplierDirectoryPage() {
  const { request } = useSession();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [country, setCountry] = useState("");
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [errorAction, setErrorAction] = useState<"load" | "none">("none");
  const [feedback, setFeedback] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingRateFor, setSavingRateFor] = useState<number | null>(null);
  const [savingStatusFor, setSavingStatusFor] = useState<number | null>(null);
  const [rateEdits, setRateEdits] = useState<Record<number, string>>({});

  const loadSuppliers = useCallback(async () => {
    setLoading(true);
    setError("");
    setErrorAction("none");
    try {
      const params = new URLSearchParams();
      if (country) params.set("country", country);
      if (category) params.set("category", category);
      const response = await request(`${API_URL}/suppliers?${params}`, { cache: "no-store" });
      if (!response.ok) throw new Error("SAFE:We could not load the supplier directory. Please try again.");
      setSuppliers(await response.json() as Supplier[]);
    } catch (reason) {
      setError(friendlyError(reason));
      setErrorAction("load");
    } finally {
      setLoading(false);
    }
  }, [country, category, request]);

  useEffect(() => {
    // Load the selected filter's directory after the component mounts.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadSuppliers();
  }, [loadSuppliers]);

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
    setErrorAction("none");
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
      if (!response.ok) {
        throw new Error("SAFE:We could not register this supplier. Check the details and try again.");
      }
      setFeedback("Supplier registered successfully.");
      setModalOpen(false);
      await loadSuppliers();
    } catch (reason) {
      setError(friendlyError(reason));
      setErrorAction("none");
    } finally {
      setSaving(false);
    }
  }

  async function updateRate(supplier: Supplier) {
    const updatedRate = Number(rateEdits[supplier.id] ?? supplier.monthly_rate);
    setError("");
    setErrorAction("none");
    setFeedback("");
    setSavingRateFor(supplier.id);
    try {
      const response = await request(`${API_URL}/suppliers/${supplier.id}/rate`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ monthly_rate: updatedRate }) });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error("SAFE:We could not update this supplier's rate. Please try again.");
      const updated = body as Supplier;
      setSuppliers((current) => current.map((item) => item.id === updated.id ? updated : item));
      setRateEdits((current) => { const next = { ...current }; delete next[supplier.id]; return next; });
      setFeedback(`${supplier.name}'s monthly rate was updated.`);
    } catch (reason) {
      setError(friendlyError(reason));
      setErrorAction("none");
    } finally {
      setSavingRateFor(null);
    }
  }

  async function updateStatus(supplier: Supplier) {
    const nextStatus: SupplierStatus = supplier.status === "active" ? "suspended" : "active";
    setError("");
    setErrorAction("none");
    setFeedback("");
    setSavingStatusFor(supplier.id);
    try {
      const response = await request(`${API_URL}/suppliers/${supplier.id}/status`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: nextStatus }) });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error("SAFE:We could not update this supplier's status. Please try again.");
      const updated = body as Supplier;
      setSuppliers((current) => current.map((item) => item.id === updated.id ? updated : item));
      setFeedback(`${supplier.name} is now ${nextStatus}.`);
    } catch (reason) {
      setError(friendlyError(reason));
      setErrorAction("none");
    } finally {
      setSavingStatusFor(null);
    }
  }

  return (
    <>
        <div className="eyebrow page-kicker">Workspace / Procurement</div>
        <header className="heading">
          <div><h1>Supplier directory</h1><p>One reliable view of Nexova&apos;s external partners and monthly spend.</p></div>
          <button className="button" onClick={() => { setError(""); setModalOpen(true); }}>＋ Register supplier</button>
        </header>

        <section className="stats" aria-label="Supplier summary">
          <div className="stat"><span>Directory suppliers</span><strong>{suppliers.length}</strong></div>
          <div className="stat"><span>Active partners</span><strong>{activeCount}</strong></div>
          <div className="stat"><span>Suspended · retained for history</span><strong>{suspendedCount}</strong></div>
        </section>

        {error && <div className="error" role="alert"><p>{error}</p>{errorAction === "load" ? <button className="icon-button" type="button" onClick={() => void loadSuppliers()}>Retry loading directory</button> : <button className="icon-button" type="button" onClick={() => setError("")}>Dismiss and try again</button>}</div>}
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
                    <td><div className="actions"><input aria-label={`Monthly rate for ${supplier.name}`} className="input" style={{ width: 105, minHeight: 34 }} type="number" min="0.01" step="0.01" value={rateEdits[supplier.id] ?? supplier.monthly_rate} onChange={(event) => setRateEdits((current) => ({ ...current, [supplier.id]: event.target.value }))} /><span>{supplier.currency}</span><button className="icon-button" disabled={savingRateFor === supplier.id} onClick={() => void updateRate(supplier)}>{savingRateFor === supplier.id ? "Saving…" : "Save"}</button></div><span className="secondary-text">Updated {new Date(supplier.updated_at).toLocaleDateString()}</span></td>
                    <td><span className={`badge ${supplier.status}`}>{supplier.status}</span></td>
                    <td><button className="icon-button" disabled={savingStatusFor === supplier.id} onClick={() => void updateStatus(supplier)}>{savingStatusFor === supplier.id ? "Updating…" : supplier.status === "active" ? "Suspend" : "Activate"}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="notice">Showing {visibleSuppliers.length} of {suppliers.length} suppliers</div>
        </section>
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
    </>
  );
}
