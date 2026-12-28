import { apiRequest } from "@/lib/features/apiRequest";

export type AssetMarket = "KR" | "US";
export type AssetRecord = { date: string; total_krw: number; estimated: boolean };
export type AssetMode = "day" | "month";
export type AssetPoint = { date: string; total: number; estimated: boolean; recordedLine: number | null; estimatedLine: number | null; change: number | null };

const DAYS_SHOWN = 92;

export function marketToday(country: AssetMarket, at = Date.now()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: country === "KR" ? "Asia/Seoul" : "America/New_York" }).format(at);
}

export function withCurrent(records: AssetRecord[], today: string, total: number | null): AssetRecord[] {
  if (!total) return records;
  return [...records.filter(record => record.date < today), { date: today, total_krw: Math.round(total), estimated: false }];
}

export function assetPoints(records: AssetRecord[], mode: AssetMode, months = 12): AssetPoint[] {
  const latest = records.at(-1)?.date;
  if (!latest) return [];
  const from = new Date(Date.parse(latest) - DAYS_SHOWN * 86_400_000).toISOString().slice(0, 10);
  const selected = mode === "day"
    ? records.filter(record => record.date >= from)
    : [...new Map(records.map(record => [record.date.slice(0, 7), record])).values()];
  return selected.map((record, i) => {
    const previous = selected[i - 1];
    return {
      date: record.date,
      total: record.total_krw,
      estimated: record.estimated,
      recordedLine: record.estimated ? null : record.total_krw,
      estimatedLine: record.estimated || previous?.estimated ? record.total_krw : null,
      change: previous && previous.total_krw > 0 ? (record.total_krw / previous.total_krw - 1) * 100 : null,
    };
  }).slice(mode === "month" ? -months : 0);
}

export function assetChange(points: AssetPoint[]) {
  if (points.length < 2) return null;
  const first = points[0].total, amount = points[points.length - 1].total - first;
  return { amount, rate: first > 0 ? amount / first * 100 : null };
}

const historyPath = (country: AssetMarket, account: string) =>
  `/trading/asset-history?${new URLSearchParams({ country, account })}`;

export async function getAssetHistory(country: AssetMarket, account: string, signal: AbortSignal) {
  const result = await apiRequest(historyPath(country, account), { signal });
  return result.success === true && Array.isArray(result.data?.rows)
    ? result.data as { rows: AssetRecord[]; unfinished: boolean } : null;
}

export async function stepAssetBackfill(country: AssetMarket, account: string, signal: AbortSignal) {
  const result = await apiRequest(historyPath(country, account), { method: "POST", signal });
  if (result.success !== true) throw new Error(result.error);
  return result.data as { done: boolean; progress: number };
}
