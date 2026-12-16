export type Office = "Valencia" | "Miami";
export type AssetCategory = "hardware" | "peripherals" | "office_supplies" | "training_materials";
export type ExitType = "allocation" | "consumption";

export interface Asset {
  id: number;
  name: string;
  sku: string;
  category: AssetCategory;
  office: Office;
  current_stock: number;
}

export interface InventoryOrder {
  order_type: "inbound" | "outbound";
  id: number;
  asset_id: number;
  asset_name: string;
  sku: string;
  quantity: number;
  office: Office;
  created_at: string;
  user_uuid: string;
  supplier: string | null;
  exit_type: ExitType | null;
  assigned_to: string | null;
}

type AuthenticatedRequest = typeof fetch;

const API_BASE = (process.env.NEXT_PUBLIC_INVENTORY_API_URL || "/api").replace(/\/$/, "");

async function requestJson<T>(request: AuthenticatedRequest, path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await request(`${API_BASE}${path}`, {
      ...init,
      cache: "no-store",
      headers: mergeHeaders(init?.headers),
    });
  } catch (reason) {
    throw reason instanceof Error ? reason : new Error("The inventory service is unavailable. Check your connection and try again.");
  }

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new Error(readableApiError(body, response.status));
  return body as T;
}

function mergeHeaders(input?: HeadersInit): Headers {
  const headers = new Headers(input);
  if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  return headers;
}

function readableApiError(body: unknown, status: number): string {
  if (typeof body === "object" && body !== null && "detail" in body) {
    const detail = (body as { detail: unknown }).detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail)) {
      const messages = detail.map((issue) => {
        if (typeof issue === "object" && issue !== null && "msg" in issue) return String((issue as { msg: unknown }).msg);
        return String(issue);
      });
      if (messages.length) return messages.join(" ");
    }
  }
  if (typeof body === "object" && body !== null && "message" in body && typeof (body as { message: unknown }).message === "string") {
    return (body as { message: string }).message;
  }
  return `The inventory request failed (HTTP ${status}). Please review the details and try again.`;
}

export function getAssets(request: AuthenticatedRequest) {
  return requestJson<Asset[]>(request, "/inventory/products");
}

export function getAsset(request: AuthenticatedRequest, assetId: number) {
  return requestJson<Asset>(request, `/inventory/products/${assetId}`);
}

export function getOrders(request: AuthenticatedRequest) {
  return requestJson<InventoryOrder[]>(request, "/inventory/orders");
}

export function createAssetEntry(request: AuthenticatedRequest, payload: {
  asset_id: number;
  quantity: number;
  supplier: string;
  office: Office;
}) {
  return requestJson(request, "/inventory/orders/inbound", { method: "POST", body: JSON.stringify(payload) });
}

export function createAssetExit(request: AuthenticatedRequest, payload: {
  asset_id: number;
  quantity: number;
  exit_type: ExitType;
  assigned_to: string | null;
  office: Office;
}) {
  return requestJson(request, "/inventory/orders/outbound", { method: "POST", body: JSON.stringify(payload) });
}
