import { applyFilters, DEFAULT_SORT, sortList } from "@/app/(screener)/screener/filters";
import { buildCode, buildConditions, buildFilters, buildName, buildTreeView, funnelSteps, scoreByBuild, spentPoints, type Build } from "@/app/(screener)/screener/build";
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

export function filterMailingScan(rows: ScanRow[], country: Market, build: Build) {
    return applyFilters(rows, {
        country, strategies: new Set(), q: "", markets: new Set(), sectors: new Set(),
        excludeHoldings: false, excludePreferred: false, excludeAdr: false, minTrAmt: 0,
        ...buildFilters(build, country),
    });
}

/** 회원 메일에 시장별로 싣는 종목 수. 신청 미리보기와 실제 메일이 같은 값을 쓴다. */
export const MAILING_PICKS_PER_MARKET = 5;

/** 빌드를 통과한 종목 수와, 빌드 점수 순서(줄 세울 스킬이 없으면 스크리너 기본 정렬)로 고른 상위 몇 개.
 *  메일이 빌드를 다시 그릴 수 있게 빌드 이름·조건·줄인 트리·단계별 종목 수도 함께 준다. */
export function mailingPicks(rows: ScanRow[], country: Market, build: Build) {
    const passed = sortList(filterMailingScan(rows, country, build), DEFAULT_SORT, "desc");
    const scored = scoreByBuild(passed, build) ?? passed.map(row => ({ row, score: null, reasons: [] }));
    return {
        count: passed.length,
        stocks: scored.slice(0, MAILING_PICKS_PER_MARKET).map(({ row, score, reasons }) =>
            ({ ticker: String(row.ticker), name: String(row.name || row.ticker), score, reasons })),
        screener: `/screener?b=${buildCode(country, build)}`,
        name: buildName(build, country),
        points: spentPoints(build),
        conditions: buildConditions(build, country),
        trees: buildTreeView(build),
        funnel: funnelSteps(build).map(step => ({ label: step.label, count: filterMailingScan(rows, country, step.build).length })),
    };
}
