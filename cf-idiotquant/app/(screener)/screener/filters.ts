import { screenerRisks } from "./risk";
/**
 * 스크리너의 판단부 — 어떤 종목을 남기고 어떤 순서로 세울 것인가.
 *
 * page.tsx 안에 있던 것을 옮겨 왔다. 화면 밖으로 꺼낸 이유는 줄 수를 줄이려는 게
 * 아니라, 여기가 이 서비스의 값어치가 걸린 자리이기 때문이다 — 조건 하나가 어긋나면
 * 사용자는 "잘못된 종목 목록"을 보게 되는데, 화면 안에 있으면 확인할 방법이 없다.
 * 동작은 한 줄도 바꾸지 않았다(옮기기만 했다). 이제 test/screener-filters.test.ts 가 건다.
 */

import { isValuationEligible } from "@/lib/utils/stockValuationEligibility";
import { STRATEGY_PRESETS_CLIENT as STRATEGY_PRESETS } from "@/lib/constants/strategies";
import { isHalted, isManaged, isDelisting, w52Position } from "@/lib/utils/stockRisk";
import { profitableScanStock, scanIncomeTax, scanMarketCap, scanRoePercent, scanTradingAmount } from "@/lib/utils/scanFinancials";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const safeNum = (v: any): number => { const n = Number(v); return isNaN(n) ? 0 : n; };

/** 삼성전자우·현대차2우B 같은 우선주. 본주와 같은 회사가 목록에 두 번 서는 것을 막는다. */
export const isPreferredStock = (name: string, ticker = "", country: "KR" | "US" = "KR"): boolean =>
    country === "US"
        ? /\b(preferred|depositary shares)\b/i.test(name) || /[.-]P[A-Z]?$/.test(ticker.toUpperCase())
        // 국내 보통주 코드는 0으로 끝나고 우선주는 5·7·9·K 등으로 끝난다. 이름만 보면 '이오플로우'를 우선주로 오판한다.
        : /^[0-9A-Z]{6}$/i.test(ticker.trim()) ? !ticker.trim().endsWith("0") : /\d*우[A-C]?$/.test((name ?? "").trim());

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function marketOf(i: any): string {
    const raw = String(i?.market ?? "").trim().toUpperCase();
    if (!raw) return "";
    if (raw.includes("KOSDAQ") || raw.includes("코스닥")) return "KOSDAQ"; // i18n-ignore KIS 시장 표기 원문 매칭
    if (raw.includes("KONEX") || raw.includes("코넥스")) return "KONEX"; // i18n-ignore KIS 시장 표기 원문 매칭
    if (raw.includes("KOSPI") || raw.includes("코스피") || raw.includes("유가")) return "KOSPI"; // i18n-ignore KIS 시장 표기 원문 매칭
    return raw;
}

// 업종명 — 워커는 sector 로 저장한다(inquire-price 의 bstp_kor_isnm). 예전 응답 호환으로 industry 도 본다.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const sectorOf = (i: any): string => String(i?.sector ?? i?.industry ?? "").trim();

/** ROE = EPS ÷ BPS (지배주주 기준). bps 가 없으면 0 — 필터에서는 minRoe > 0 이라 자동으로 걸러진다. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const roeOf = scanRoePercent;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const grahamOk = (i: any) => safeNum(i.per) > 0 && safeNum(i.pbr) > 0 && safeNum(i.per) * safeNum(i.pbr) < 22.5;

// 백엔드 strategies + 프론트엔드 clientFilter 병합 (백엔드 미분류 종목도 표시)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function resolveStrategies(item: Record<string, any>): string[] {
    const base = new Set<string>((item.strategies ?? []).filter((id: string) => {
        const preset = STRATEGY_PRESETS.find(p => p.id === id);
        return !preset?.clientFilter || preset.clientFilter(item);
    }));
    for (const preset of STRATEGY_PRESETS) {
        if (preset.clientFilter && preset.clientFilter(item)) base.add(preset.id);
    }
    return Array.from(base);
}

// 대표 전략 — 한 종목이 여러 전략에 걸리므로 비율 띠를 그리려면 하나로 정해야 한다.
// 규칙은 전략 묶기(buildGroups)·요약 산점도의 점 색과 같아야 한다: 프리셋 순서상 첫 번째,
// 없으면 백엔드가 붙여 준 첫 전략. 뒤쪽 폴백을 빼먹으면 어느 프리셋에도 안 걸린 종목이
// 띠에서만 사라져 합계가 전체보다 적어지고, 점 색의 범례로도 성립하지 않는다.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const primaryStrategyOf = (i: any): string =>
    STRATEGY_PRESETS.find(p => p.clientFilter?.(i))?.id ?? resolveStrategies(i)[0] ?? "";

// 미국 종목은 한글 표시명 대신 영문 원명으로 종목 유형을 판별한다.
const filterNameOf = (item: { eng_name?: string; name?: string }, country: "KR" | "US"): string =>
    (country === "US" ? item.eng_name?.trim() : "") || item.name || "";

/** 미국 스캔 행은 이름이 티커뿐이라 ADR·지주사를 가릴 수 없다. 증권사 종목 마스터의 영문명을 채운다.
 *  스크리너와 메일이 같은 함수를 써야 같은 빌드가 같은 종목을 거른다. */
export function withUsEngNames<T extends { ticker?: unknown; eng_name?: string }>(list: T[], engNameOf: (ticker: string) => string | undefined): T[] {
    return list.map(item => ({ ...item, eng_name: item.eng_name?.trim() || engNameOf(String(item.ticker ?? "").trim().toUpperCase()) }));
}

/* ── 필터 ─────────────────────────────────────────────────────── */

export interface ScreenerFilters {
    country?: "KR" | "US";
    strategies: Set<string>;
    q: string;
    excludeHoldings: boolean;
    excludeDeficit: boolean;
    excludePreferred: boolean;
    excludeAdr: boolean;
    excludeChinaSmall?: boolean;
    /** 크기와 관계없이 본사가 중국·홍콩인 미국 상장 종목을 뺀다. */
    excludeChina?: boolean;
    excludeLowLiquidity?: boolean;
    excludeCashBurn?: boolean;
    excludeOutliers?: boolean;
    excludeHalted: boolean;
    excludeManaged: boolean;
    excludeDelisting: boolean;
    sectors: Set<string>;
    markets: Set<string>;
    maxW52Pos: number;
    minTrAmt: number;
    minMarketCap: number;
    maxPbr: number;
    maxPer: number;
    minRoe: number;
    minNcav: number;
    minIncomeTax?: number | null;
    maxIncomeTax?: number | null;
}

// 필터 그룹 — 서랍 카드 순서와 1:1. 누적 카운트(→N)는 이 순서대로 쌓아 계산한다.
export type FilterGroupKey = "mktcap" | "pbr" | "per" | "ncav" | "profit" | "market" | "sector" | "w52" | "liquidity" | "exclude";
export const FILTER_GROUP_ORDER: FilterGroupKey[] = ["mktcap", "pbr", "per", "ncav", "profit", "market", "sector", "w52", "liquidity", "exclude"];
export const GROUP_DEFAULTS: Record<FilterGroupKey, Partial<ScreenerFilters>> = {
    mktcap:  { minMarketCap: 0 },
    pbr:     { maxPbr: 0 },
    per:     { maxPer: 0 },
    ncav:    { minNcav: 0 },
    profit:  { minRoe: 0, excludeDeficit: false, minIncomeTax: null, maxIncomeTax: null },
    market:    { markets: new Set<string>() },
    sector:    { sectors: new Set<string>() },
    w52:       { maxW52Pos: 0 },
    liquidity: { minTrAmt: 0 },
    exclude:   { excludeHoldings: false, excludePreferred: false, excludeAdr: false, excludeChinaSmall: false, excludeChina: false, excludeLowLiquidity: false, excludeCashBurn: false, excludeOutliers: false, excludeHalted: false, excludeManaged: false, excludeDelisting: false },
};

/** 일회성 이익이나 자료 오류로 보이는 값. 0 이하(적자·자본잠식)는 다른 조건이 다룬다. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const hasOutlierValue = (item: Record<string, any>) => {
    const per = safeNum(item.per);
    const pbr = safeNum(item.pbr);
    return (per > 0 && per < 2) || (pbr > 0 && pbr < 0.1) || roeOf(item) > 50;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function applyFilters(list: Record<string, any>[], f: ScreenerFilters): Record<string, any>[] {
    const country = f.country ?? "KR";
    let out = list.filter(item => isValuationEligible(item, country));

    if (f.strategies.size > 0) {
        const ids = Array.from(f.strategies);
        out = out.filter(item =>
            ids.every(stratId => {
                const preset = STRATEGY_PRESETS.find(p => p.id === stratId);
                return preset?.clientFilter ? preset.clientFilter(item) : resolveStrategies(item).includes(stratId);
            })
        );
    }

    if (f.q) {
        const q = f.q.toLowerCase();
        out = out.filter(item =>
            (item.ticker ?? "").toLowerCase().includes(q) ||
            (item.name ?? "").toLowerCase().includes(q) ||
            filterNameOf(item, country).toLowerCase().includes(q)
        );
    }

    if (f.excludeHoldings)  out = out.filter(item => !/홀딩스|\bholdings?\b/i.test(filterNameOf(item, country)));
    if (f.excludeDeficit)   out = out.filter(profitableScanStock);
    if (f.excludePreferred) out = out.filter(item => !isPreferredStock(filterNameOf(item, country), item.ticker ?? "", country));
    // ADS-TEC 같은 회사명이나 미국 우선주의 Depositary Shares는 ADR로 분류하지 않는다.
    if (country === "US" && f.excludeAdr) out = out.filter(item =>
        !/\bAmerican\s+depos(?:itary|itory)\s+(?:shares?|receipts?)\b|(?:^|\s)(?:ADRs?|ADSs?)(?=$|[\s(,.;])/i.test(filterNameOf(item, country))
    );
    if (f.excludeChinaSmall || f.excludeChina || f.excludeLowLiquidity || f.excludeCashBurn) out = out.filter(item => {
        const risk = screenerRisks(item, country);
        return !(f.excludeChinaSmall && risk.chinaSmall === true)
            && !(f.excludeChina && risk.china === true)
            && !(f.excludeLowLiquidity && risk.lowLiquidity === true)
            && !(f.excludeCashBurn && risk.cashBurn === true);
    });
    if (f.excludeOutliers) out = out.filter(item => !hasOutlierValue(item));
    if (f.minMarketCap > 0) out = out.filter(item => scanMarketCap(item, country) >= f.minMarketCap);
    if (f.maxPbr > 0)  out = out.filter(item => safeNum(item.pbr) > 0 && safeNum(item.pbr) <= f.maxPbr);
    if (f.maxPer > 0)  out = out.filter(item => safeNum(item.per) > 0 && safeNum(item.per) <= f.maxPer && (country !== "US" || profitableScanStock(item)));
    if (f.minNcav > 0) out = out.filter(item => safeNum(item.ncav_ratio) >= f.minNcav);
    if (f.minRoe > 0)  out = out.filter(item => roeOf(item) >= f.minRoe);

    if (f.minIncomeTax != null || f.maxIncomeTax != null) out = out.filter(item => {
        const value = scanIncomeTax(item, country);
        return value !== null && (f.minIncomeTax == null || value >= f.minIncomeTax)
            && (f.maxIncomeTax == null || value <= f.maxIncomeTax);
    });

    if (f.sectors.size > 0) out = out.filter(item => f.sectors.has(sectorOf(item)));
    if (f.markets.size > 0) out = out.filter(item => f.markets.has(marketOf(item)));
    // KR의 과거 수집 누락은 기존 동작대로 통과시킨다. US는 수집 누락이 흔하므로
    // 선택한 수치 조건에서 값이 없는 종목을 제외해야 필터 결과를 믿을 수 있다.
    if (f.minTrAmt > 0) out = out.filter(item => { const v = scanTradingAmount(item, country); return v === null ? country === "KR" : v >= f.minTrAmt; });
    if (f.maxW52Pos > 0) out = out.filter(item => { const v = w52Position(item); return v === null ? country === "KR" : v <= f.maxW52Pos; });
    if (f.excludeHalted) out = out.filter(item => !isHalted(item));
    if (f.excludeManaged) out = out.filter(item => !isManaged(item));
    if (f.excludeDelisting) out = out.filter(item => !isDelisting(item));

    return out;
}

/* ── 정렬 ─────────────────────────────────────────────────────── */

export type DiscoverySortKey = "ticker" | "ncav_ratio" | "per" | "pbr" | "roe" | "market_cap" | "last_price";
export type SortOrder = "asc" | "desc";

export const DEFAULT_SORT: DiscoverySortKey = "ncav_ratio";
export const VALID_SORT_KEYS: DiscoverySortKey[] = ["ticker", "ncav_ratio", "per", "pbr", "roe", "market_cap", "last_price"];

/**
 * 받은 배열을 그 자리에서 정렬한다(부르는 쪽이 이미 사본을 넘긴다).
 *
 * ROE 만 -Infinity 를 쓴다: bps 가 없는 종목은 값을 모르는 것이지 0 이 아니라서,
 * 0 으로 두면 적자 기업들 사이에 섞여 올라온다. 아래로 가라앉히는 편이 맞다.
 * (필터의 roeOf 는 0 을 쓴다 — 거기서는 minRoe > 0 조건이 어차피 걸러낸다.)
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function sortList(list: Record<string, any>[], sortKey: DiscoverySortKey, sortOrder: SortOrder) {
    list.sort((a, b) => {
        if (sortKey === "ticker") {
            return sortOrder === "asc"
                ? (a.ticker ?? "").localeCompare(b.ticker ?? "")
                : (b.ticker ?? "").localeCompare(a.ticker ?? "");
        }
        if (sortKey === "roe") {
            const ra = safeNum(a.bps) > 0 || (a.country === "US" && a.roe != null) ? roeOf(a) : -Infinity;
            const rb = safeNum(b.bps) > 0 || (b.country === "US" && b.roe != null) ? roeOf(b) : -Infinity;
            return sortOrder === "asc" ? ra - rb : rb - ra;
        }
        const va = safeNum(a[sortKey]);
        const vb = safeNum(b[sortKey]);
        return sortOrder === "asc" ? va - vb : vb - va;
    });
    return list;
}

// 0·음수도 유효한 금액 조건이며, 빈 값은 미적용이다.
export function parseIncomeTaxBound(raw: unknown): number | null {
    if (raw == null || String(raw).trim() === "") return null;
    const value = Number(raw);
    return Number.isFinite(value) ? value : null;
}
