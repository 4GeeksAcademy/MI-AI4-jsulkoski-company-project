"use client";

import { useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import Link from "next/link";
import { useSession } from "@/components/session-context";
import {
  createAssetEntry,
  createAssetExit,
  getAsset,
  getAssets,
  getOrders,
} from "@/lib/inventory";
import type { Asset, AssetCategory, InventoryOrder, Office } from "@/lib/inventory";

const categoryLabels: Record<AssetCategory, string> = {
  hardware: "Hardware",
  peripherals: "Peripherals",
  office_supplies: "Office supplies",
  training_materials: "Training materials",
};

type View = "products" | "inbound" | "outbound" | "orders";

function PageHeading({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return <>
    <div className="eyebrow page-kicker">Workspace / Inventory management</div>
    <header className="heading"><div><h1>{title}</h1><p>{description}</p></div>{action}</header>
    <nav className="inventory-tabs" aria-label="Inventory pages">
      <Link href="/backoffice/inventory/products">Assets &amp; stock</Link>
      <Link href="/backoffice/inventory/orders/inbound">Asset entry</Link>
      <Link href="/backoffice/inventory/orders/outbound">Asset exit</Link>
      <Link href="/backoffice/inventory/orders">Order history</Link>
    </nav>
  </>;
}

function ErrorNotice({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  return <div className="error inventory-message" role="alert"><span>{message}</span><button className="icon-button" type="button" onClick={onDismiss}>Dismiss</button></div>;
}

export default function InventoryPage({ view }: { view: View }) {
  const { request } = useSession();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [orders, setOrders] = useState<InventoryOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [saving, setSaving] = useState(false);
  const [selectedAssetId, setSelectedAssetId] = useState("");
  const [availableStock, setAvailableStock] = useState<number | null>(null);
  const [stockAssetId, setStockAssetId] = useState("");
  const [exitQuantity, setExitQuantity] = useState("");
  const [exitType, setExitType] = useState<"allocation" | "consumption">("allocation");
  const [outboundError, setOutboundError] = useState("");
  const stockLoading = view === "outbound" && Boolean(selectedAssetId) && stockAssetId !== selectedAssetId;

  async function loadAssets() {
    try {
      const result = await getAssets(request);
      setAssets(result);
      setSelectedAssetId((current) => current || (result[0] ? String(result[0].id) : ""));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load assets. Please try again.");
    }
  }

  useEffect(() => {
    let current = true;
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        if (view === "orders") {
          const result = await getOrders(request);
          if (current) setOrders(result);
        } else {
          const result = await getAssets(request);
          if (current) {
            setAssets(result);
            setSelectedAssetId((selected) => selected || (result[0] ? String(result[0].id) : ""));
          }
        }
      } catch (reason) {
        if (current) setError(reason instanceof Error ? reason.message : `Could not load ${view === "orders" ? "order history" : "assets"}. Please try again.`);
      } finally {
        if (current) setLoading(false);
      }
    };
    void load();
    return () => { current = false; };
  }, [view, request]);

  useEffect(() => {
    if ((view === "inbound" || view === "outbound") && assets.length > 0) {
      const requestedAsset = new URLSearchParams(window.location.search).get("asset");
      if (requestedAsset && assets.some((asset) => String(asset.id) === requestedAsset)) {
        // Honor product-row shortcuts once the live asset list is loaded.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setSelectedAssetId(requestedAsset);
      }
    }
  }, [view, assets]);

  useEffect(() => {
    if (view !== "outbound" || !selectedAssetId) {
      return;
    }
    let current = true;
    getAsset(request, Number(selectedAssetId)).then((asset) => {
      if (current) {
        setStockAssetId(selectedAssetId);
        setAvailableStock(asset.current_stock);
      }
    }).catch((reason: unknown) => {
      if (current) {
        const message = reason instanceof Error ? reason.message : "Could not load current stock.";
        setError(message);
        setOutboundError(message);
      }
    });
    return () => { current = false; };
  }, [view, selectedAssetId, request]);

  async function submitEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      await createAssetEntry(request, {
        asset_id: Number(form.get("asset_id")),
        quantity: Number(form.get("quantity")),
        supplier: String(form.get("supplier")).trim(),
        office: String(form.get("office")) as Office,
      });
      formElement.reset();
      setSelectedAssetId(String(assets[0]?.id ?? ""));
      void loadAssets();
      setFeedback("Asset entry registered successfully. The delivery has been added to stock.");
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Could not register the asset entry. Please try again.";
      setError(message);
      setFeedback("");
    } finally {
      setSaving(false);
    }
  }

  async function submitExit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const selected = assets.find((asset) => asset.id === Number(form.get("asset_id")));
    if (!selected) {
      setError("Select an asset before registering an exit.");
      return;
    }
    const submittedExitType = String(form.get("exit_type")) as "allocation" | "consumption";
    const assignedTo = String(form.get("assigned_to")).trim();
    if (submittedExitType === "allocation" && !assignedTo) {
      setError("Enter the employee name or ID receiving this allocation.");
      return;
    }
    setSaving(true);
    setError("");
    setOutboundError("");
    setFeedback("");
    try {
      await createAssetExit(request, {
        asset_id: selected.id,
        quantity: Number(form.get("quantity")),
        exit_type: submittedExitType,
        assigned_to: submittedExitType === "allocation" ? assignedTo : null,
        office: selected.office,
      });
      formElement.reset();
      setSelectedAssetId(String(assets[0]?.id ?? ""));
      setAvailableStock(null);
      setExitQuantity("");
      setFeedback("Asset exit registered successfully.");
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Could not register the asset exit. Please try again.";
      setError(message);
      setOutboundError(message);
      setFeedback("");
    } finally {
      setSaving(false);
    }
  }

  if (view === "products") return <>
    <PageHeading title="Assets & stock" description="Current Nexova equipment and supplies, with computed stock from asset entries minus asset exits." action={<Link className="button" href="/backoffice/inventory/orders/inbound">＋ Register asset entry</Link>} />
    <section className="stats" aria-label="Inventory summary">
      <div className="stat"><span>Assets</span><strong>{assets.length}</strong></div>
      <div className="stat"><span>Units currently in stock</span><strong>{assets.reduce((total, asset) => total + asset.current_stock, 0)}</strong></div>
      <div className="stat"><span>Low or depleted assets</span><strong>{assets.filter((asset) => asset.current_stock <= 3).length}</strong></div>
    </section>
    {error && <ErrorNotice message={error} onDismiss={() => setError("")} />}
    <section className="panel" aria-label="Asset stock list"><div className="table-wrap"><table className="inventory-table"><thead><tr><th>Asset</th><th>SKU</th><th>Category</th><th>Office</th><th>Current stock</th><th>Actions</th></tr></thead><tbody>
      {loading ? <tr><td className="empty" colSpan={6}>Loading asset stock…</td></tr> : assets.length === 0 ? <tr><td className="empty" colSpan={6}>No assets are available.</td></tr> : assets.map((asset) => {
        // Operational threshold: 1–3 units is low stock; zero or less is depleted; 4+ is healthy.
        const stockStatus = asset.current_stock <= 0 ? "depleted" : asset.current_stock <= 3 ? "low" : "healthy";
        return <tr key={asset.id}><td><span className="supplier-name">{asset.name}</span></td><td>{asset.sku}</td><td>{categoryLabels[asset.category]}</td><td>{asset.office}</td><td><span className={`stock-badge ${stockStatus}`}>{asset.current_stock} · {stockStatus}</span></td><td><div className="actions"><Link className="icon-button" href={`/backoffice/inventory/orders/inbound?asset=${asset.id}`}>Asset entry</Link><Link className="icon-button" href={`/backoffice/inventory/orders/outbound?asset=${asset.id}`}>Asset exit</Link></div></td></tr>;
      })}
    </tbody></table></div><div className="notice">Current stock is computed from registered entries and exits; it is never edited directly.</div></section>
  </>;

  if (view === "orders") return <>
    <PageHeading title="Order history" description="Read-only record of asset entries and exits, including who registered each transaction." />
    {error && <ErrorNotice message={error} onDismiss={() => { setError(""); setOutboundError(""); }} />}
    <section className="panel" aria-label="Asset entry and exit history"><div className="table-wrap"><table className="inventory-table"><thead><tr><th>Type</th><th>Asset</th><th>Quantity</th><th>Details</th><th>Office</th><th>Created</th><th>User UUID</th></tr></thead><tbody>
      {loading ? <tr><td className="empty" colSpan={7}>Loading order history…</td></tr> : orders.length === 0 ? <tr><td className="empty" colSpan={7}>No asset entries or exits have been registered.</td></tr> : orders.map((order) => <tr key={`${order.order_type}-${order.id}`}><td><span className={`order-badge ${order.order_type}`}>{order.order_type === "inbound" ? "↓ Asset entry" : "↑ Asset exit"}</span></td><td><span className="supplier-name">{order.asset_name}</span><span className="secondary-text">{order.sku}</span></td><td>{order.quantity}</td><td>{order.order_type === "inbound" ? `Supplier: ${order.supplier || "—"}` : `${order.exit_type || "exit"}${order.assigned_to ? ` · ${order.assigned_to}` : ""}`}</td><td>{order.office}</td><td>{new Date(order.created_at).toLocaleString()}</td><td className="uuid-cell">{order.user_uuid}</td></tr>)}
    </tbody></table></div><div className="notice">Order history is read-only. Entries and exits cannot be edited or deleted here.</div></section>
  </>;

  const isInbound = view === "inbound";
  const selectedAsset = assets.find((asset) => asset.id === Number(selectedAssetId));
  return <>
    <PageHeading title={isInbound ? "Register an asset entry" : "Register an asset exit"} description={isInbound ? "Record a purchase or supplier delivery received by Nexova." : "Record an asset allocation to an employee or a consumption event."} />
    {error && <ErrorNotice message={error} onDismiss={() => setError("")} />}
    {feedback && <p className="success inventory-message" role="status">{feedback}</p>}
    {loading ? <section className="panel inventory-form-panel"><p className="empty">Loading available assets…</p></section> : <section className="panel inventory-form-panel">
      {assets.length === 0 ? <p className="empty">No assets are available to record an order.</p> : <form className="inventory-form" onSubmit={isInbound ? submitEntry : submitExit}>
        <label className="field">Asset<select name="asset_id" required value={selectedAssetId} onChange={(event) => { setSelectedAssetId(event.target.value); setError(""); setOutboundError(""); }}><option value="" disabled>Select an asset by name</option>{assets.map((asset) => <option key={asset.id} value={asset.id}>{asset.name} · {asset.sku} · {asset.office}</option>)}</select></label>
        {isInbound ? <>
          <label className="field">Quantity received<input name="quantity" type="number" min="1" step="1" required /></label>
          <label className="field">Supplier<input name="supplier" type="text" maxLength={200} required placeholder="Supplier or vendor name" /></label>
          <input type="hidden" name="office" value={selectedAsset?.office ?? ""} />
          <div className="field"><span>Receiving office</span><strong className="readonly-value">{selectedAsset?.office ?? "Select an asset"}</strong></div>
        </> : <>
          <div className={`stock-availability ${stockLoading ? "loading" : availableStock !== null && availableStock <= 3 ? "low" : "healthy"}`} aria-live="polite"><span>Current available stock</span><strong>{stockLoading ? "Checking…" : stockAssetId !== selectedAssetId || availableStock === null ? "Select an asset" : `${availableStock} units`}</strong><small>{selectedAsset ? `${selectedAsset.name} · ${selectedAsset.office}` : "Stock refreshes when the asset changes."}</small></div>
          <label className="field">Quantity<input name="quantity" type="number" min="1" step="1" required value={exitQuantity} onChange={(event) => { setExitQuantity(event.target.value); setOutboundError(""); setError(""); }} />{stockAssetId === selectedAssetId && availableStock !== null && Number(exitQuantity) > availableStock && <span className="stock-warning" role="alert">Requested quantity exceeds the {availableStock} units currently available.</span>}{outboundError && <span className="stock-warning" role="alert">{outboundError}</span>}</label>
          <label className="field">Exit type<select name="exit_type" required value={exitType} onChange={(event) => setExitType(event.target.value as "allocation" | "consumption")}><option value="allocation">Allocation to an employee</option><option value="consumption">Consumption</option></select></label>
          {exitType === "allocation" && <label className="field">Assigned to (required for allocation)<input name="assigned_to" type="text" maxLength={200} required placeholder="Employee name or ID" /></label>}
          <p className="inventory-hint">For consumption, leave “Assigned to” blank. The API verifies available stock when you submit.</p>
        </>}
        <div className="inventory-form-actions"><button className="button" disabled={saving || loading || (!isInbound && stockLoading)}>{saving ? "Saving…" : isInbound ? "Register asset entry" : "Register asset exit"}</button><Link className="button secondary" href="/backoffice/inventory/products">Cancel</Link></div>
      </form>}
    </section>}
  </>;
}
