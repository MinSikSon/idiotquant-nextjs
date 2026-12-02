import { applyFilters, DEFAULT_SORT, sortList } from "@/app/(screener)/screener/filters";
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

/** 회원 메일에 시장별로 싣는 종목 수. 신청 미리보기와 실제 메일이 같은 값을 쓴다. */
export const MAILING_PICKS_PER_MARKET = 5;

/** 조건(앞 세 자리)에 맞는 종목을 스크리너 기본 정렬 순서로 시장별 상위 몇 개만 고른다. */
export function mailingPicks(rows: ScanRow[], country: Market, criteria: string) {
    return sortList(filterMailingScan(rows, country, criteria), DEFAULT_SORT, "desc").slice(0, MAILING_PICKS_PER_MARKET)
        .map(stock => ({ ticker: String(stock.ticker), name: String(stock.name || stock.ticker) }));
}

/** 세 조건의 켬·끔 조합 여덟 가지마다 고른 종목. 워커가 시장마다 한 번만 받아 회원 조건으로 꺼내 쓴다. */
export function mailingPicksByCriteria(rows: ScanRow[], country: Market) {
    return Object.fromEntries(Array.from({ length: 8 }, (_, mask) => {
        const criteria = [0, 1, 2].map(bit => (mask >> bit) & 1).join("");
        return [criteria, mailingPicks(rows, country, criteria)];
    }));
}
