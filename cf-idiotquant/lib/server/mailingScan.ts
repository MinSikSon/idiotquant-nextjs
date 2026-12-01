import { applyFilters } from "@/app/(screener)/screener/filters";
import { worldcupFilters } from "@/app/(screener)/screener/worldcup";
import { createBackendHeaders } from "@/lib/server/proxyIdentity";

type Market = "KR" | "US";
type ScanRow = Parameters<typeof applyFilters>[0][number];

export async function loadMailingScan(country: Market, userId: string): Promise<ScanRow[]> {
    const base = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
    if (!base) throw new Error("Mailing scan source is not configured");

    const secret = process.env.INTERNAL_JWT_SECRET;
    const headers = secret ? await createBackendHeaders(new Headers(), { id: userId }, secret, true, true) : undefined;
    const query = new URLSearchParams({ date: "latest", strategy: "all", limit: "2500", sort: "ncav_ratio", order: "desc", country });
    const response = await fetch(`${base}/scan/daily?${query}`, {
        headers, cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error("Preview source unavailable");
    const result = await response.json();
    if (!Array.isArray(result?.data)) throw new Error("Unexpected preview data");
    return result.data;
}

export function filterMailingScan(rows: ScanRow[], country: Market, criteria: string) {
    return applyFilters(rows, {
        country,
        strategies: new Set(), q: "", markets: new Set(), sectors: new Set(),
        excludeHoldings: false, excludePreferred: false, excludeAdr: false,
        excludeHalted: false, excludeManaged: false, excludeDelisting: false,
        maxW52Pos: 0, minTrAmt: 0, minMarketCap: 0, minRoe: 0, minNcav: 0,
        ...worldcupFilters([...criteria].map(value => value === "1" ? "a" : "b"), country),
    });
}

export function mailingScanMasks(rows: ScanRow[], country: Market) {
    const masks: Record<string, number> = Object.create(null);
    for (let bit = 0; bit < 4; bit++) {
        const criteria = ["0", "0", "0", "0"];
        criteria[bit] = "1";
        for (const row of filterMailingScan(rows, country, criteria.join(""))) {
            masks[row.ticker] = (masks[row.ticker] ?? 0) | (1 << bit);
        }
    }
    return masks;
}
