import { apiRequest } from "@/lib/features/apiRequest";
import { numericValue } from "./tradingSummary";

export type AssetMarket = "KR" | "US";
export type AssetParts = Record<AssetMarket, number>;
export type AssetSnapshot = { date: string; parts: AssetParts };
export type AssetRecord = { date: string; total_krw: number; estimated: boolean; parts?: AssetParts };
export type AssetMode = "day" | "month" | "all";
export type AssetAccount = { account: string; country: AssetMarket; since: string | null; filled: boolean };
export type AssetPoint = { date: string; total: number; estimated: boolean; parts?: AssetParts; recordedLine: number | null; estimatedLine: number | null; change: number | null };

const DAYS_SHOWN = 92;

export function marketToday(country: AssetMarket, at = Date.now()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: country === "KR" ? "Asia/Seoul" : "America/New_York" }).format(at);
}

export function withCurrent(records: AssetRecord[], today: string, total: number | null): AssetRecord[] {
  if (total === null || !Number.isFinite(total)) return records;
  return [...records.filter(record => record.date < today), { date: today, total_krw: Math.round(total), estimated: false }];
}

export function combineMarkets(kr: AssetRecord[], us: AssetRecord[], current: AssetSnapshot | null = null): AssetRecord[] {
  const byDate = { KR: new Map(kr.map(record => [record.date, record])), US: new Map(us.map(record => [record.date, record])) };
  const latest: Partial<Record<AssetMarket, AssetRecord>> = {};
  const dates = new Set([...byDate.KR.keys(), ...byDate.US.keys()]);
  if (current) dates.add(current.date);
  return [...dates].sort().flatMap(date => {
    latest.KR = byDate.KR.get(date) ?? latest.KR;
    latest.US = byDate.US.get(date) ?? latest.US;
    if (current?.date === date) {
      const { parts } = current;
      return [{ date, total_krw: parts.KR + parts.US, estimated: false, parts }];
    }
    if (!latest.KR || !latest.US) return [];
    return [{
      date,
      total_krw: latest.KR.total_krw + latest.US.total_krw,
      estimated: latest.KR.estimated || latest.US.estimated,
      parts: { KR: latest.KR.total_krw, US: latest.US.total_krw },
    }];
  });
}

export function assetPoints(records: AssetRecord[], mode: AssetMode, months = 12): AssetPoint[] {
  const latest = records.at(-1)?.date;
  if (!latest) return [];
  const from = new Date(Date.parse(latest) - DAYS_SHOWN * 86_400_000).toISOString().slice(0, 10);
  const selected = mode === "all" ? records : mode === "day"
    ? records.filter(record => record.date >= from)
    : [...new Map(records.map(record => [record.date.slice(0, 7), record])).values()];
  return selected.map((record, i) => {
    const previous = selected[i - 1];
    return {
      date: record.date,
      total: record.total_krw,
      estimated: record.estimated,
      parts: record.parts,
      recordedLine: record.estimated ? null : record.total_krw,
      estimatedLine: record.estimated || previous?.estimated ? record.total_krw : null,
      change: previous && previous.total_krw > 0 ? (record.total_krw / previous.total_krw - 1) * 100 : null,
    };
  }).slice(mode === "month" ? -months : 0);
}

export function usAssetTotal(
  cash: { crcy_cd?: unknown; frst_bltn_exrt?: unknown; frcr_dncl_amt_2?: unknown; frcr_buy_amt_smtl?: unknown; frcr_sll_amt_smtl?: unknown }[] | undefined,
  summary: { evlu_amt_smtl_amt?: unknown } | undefined,
) {
  const stocks = numericValue(summary?.evlu_amt_smtl_amt);
  if (stocks === null) return null;
  const usd = cash?.find(row => row.crcy_cd === "USD");
  const settled = (numericValue(usd?.frcr_dncl_amt_2) ?? 0) - (numericValue(usd?.frcr_buy_amt_smtl) ?? 0) + (numericValue(usd?.frcr_sll_amt_smtl) ?? 0);
  return stocks + settled * (numericValue(usd?.frst_bltn_exrt) ?? 0);
}

export function coversRange(points: AssetPoint[], mode: "day" | "all") {
  const days = mode === "day" ? DAYS_SHOWN - 7 : 3 * 365 - 30;
  return points.length > 1 && Date.parse(points[points.length - 1].date) - Date.parse(points[0].date) >= days * 86_400_000;
}

export function axisDates(points: AssetPoint[], mode: AssetMode = "day") {
  const unit = mode === "all" ? 4 : 7;
  const starts = points.filter((point, i) => i > 0 && point.date.slice(0, unit) !== points[i - 1].date.slice(0, unit)).map(point => point.date);
  return starts.length > 1 ? starts : [...new Set([points[0], points[points.length - 1]].filter(Boolean).map(point => point.date))];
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
    ? result.data as { rows: AssetRecord[]; filled?: boolean } : null;
}

export async function getAssetAccounts(signal: AbortSignal) {
  const result = await apiRequest("/trading/asset-history", { signal });
  return result.success === true && Array.isArray(result.data) ? result.data as AssetAccount[] : null;
}

export async function getCurrentAssetSnapshot(account: string, signal: AbortSignal): Promise<AssetSnapshot | null> {
  const result = await apiRequest(`/trading/asset-history?${new URLSearchParams({ account, live: "1" })}`, { signal });
  const { date, parts } = result.data ?? {};
  if (result.success !== true || typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(parts?.KR) || !Number.isFinite(parts?.US)) return null;
  return { date, parts };
}

export async function stepAssetBackfill(country: AssetMarket, account: string, signal: AbortSignal) {
  const result = await apiRequest(historyPath(country, account), { method: "POST", signal });
  if (result.success !== true) throw new Error(result.error);
  return result.data as { done: boolean; progress: number };
}
