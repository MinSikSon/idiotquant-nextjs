import { isUsTicker } from "./utils/stockSearchInput";

export const RESEARCH_PATHS = new Set(["/search", "/analyze", "/screener", "/compare"]);
export const PREVIEW_STRATEGIES = ["low_per", "low_pbr", "ncav"] as const;
export const PREVIEW_RESULT_LIMIT = 5;

export function researchDetailPath(value: unknown) {
    if (typeof value !== "string" || !/^\/(analyze|screener|compare)\?/.test(value)) return;
    const url = new URL(value, "https://example.invalid");
    if (url.searchParams.get("detail") === "1") return url.pathname + url.search;
}

export function previewScanQuery(country: string, strategy: string) {
    return new URLSearchParams({ country, strategy, date: "latest", limit: String(PREVIEW_RESULT_LIMIT), sort: "market_cap", order: "desc" });
}

export function parsePreviewStock(value: string) {
    const [market, ticker = "", extra] = value.split(":");
    if (extra !== undefined) return;
    if (market === "KR" && /^[A-Z0-9]{6}$/.test(ticker)) return { market, ticker } as const;
    if (market === "US" && isUsTicker(ticker)) return { market, ticker } as const;
}
