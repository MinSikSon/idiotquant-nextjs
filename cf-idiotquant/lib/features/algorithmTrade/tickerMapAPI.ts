import { apiRequest } from "../apiRequest";
import { featureText } from "@/lib/features/featureText";

export interface TickerRow {
  ticker: string;
  name: string;
  country: string;
  source: "hardcoded" | "override";
  has_override: boolean;
  created_at?: string;
}

export interface TickerMapMeta {
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export async function fetchTickerMap(params: {
  country?: string;
  q?: string;
  page?: number;
  limit?: number;
  source?: "all" | "hardcoded" | "overrides";
}): Promise<{ data: TickerRow[]; meta: TickerMapMeta }> {
  const sp = new URLSearchParams();
  if (params.country) sp.set("country", params.country);
  if (params.q) sp.set("q", params.q);
  if (params.page) sp.set("page", String(params.page));
  if (params.limit) sp.set("limit", String(params.limit));
  if (params.source) sp.set("source", params.source);

  const json = await apiRequest(`/ticker-map?${sp.toString()}`);
  if (!json.success) throw new Error(json.error ?? await featureText("errors.loadFailed"));
  return { data: json.data, meta: json.meta };
}

export async function upsertTickerMap(ticker: string, name: string, country = "KR"): Promise<TickerRow> {
  const json = await apiRequest("/ticker-map", { method: "POST", body: { ticker, name, country } });
  if (!json.success) throw new Error(json.error ?? await featureText("errors.saveFailed"));
  return json.data;
}

export async function deleteTickerMap(ticker: string): Promise<void> {
  const json = await apiRequest(`/ticker-map/${encodeURIComponent(ticker)}`, { method: "DELETE" });
  if (!json.success) throw new Error(json.error ?? await featureText("errors.deleteFailed"));
}
