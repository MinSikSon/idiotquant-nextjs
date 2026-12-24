import { screenerRisks } from "./risk";

import { isValuationEligible } from "@/lib/utils/stockValuationEligibility";
import { STRATEGY_PRESETS_CLIENT as STRATEGY_PRESETS } from "@/lib/constants/strategies";
import { isHalted, isManaged, isDelisting, w52Position } from "@/lib/utils/stockRisk";
import { profitableScanStock, scanIncomeTax, scanMarketCap, scanRoePercent, scanTradingAmount } from "@/lib/utils/scanFinancials";

export const safeNum = (v: any): number => { const n = Number(v); return isNaN(n) ? 0 : n; };

export const isPreferredStock = (name: string, ticker = "", country: "KR" | "US" = "KR"): boolean =>
    country === "US"
        ? /\b(preferred|depositary shares)\b/i.test(name) || /[.-]P[A-Z]?$|\^[A-Z]*$/.test(ticker.toUpperCase())
        : /^[0-9A-Z]{6}$/i.test(ticker.trim()) ? !ticker.trim().endsWith("0") : /\d*우[A-C]?$/.test((name ?? "").trim());

export function marketOf(i: any): string {
    const raw = String(i?.market ?? "").trim().toUpperCase();
    if (!raw) return "";
    if (raw.includes("KOSDAQ") || raw.includes("코스닥")) return "KOSDAQ";
    if (raw.includes("KONEX") || raw.includes("코넥스")) return "KONEX";
    if (raw.includes("KOSPI") || raw.includes("코스피") || raw.includes("유가")) return "KOSPI";
    return raw;
}

export const sectorOf = (i: any): string => String(i?.sector ?? i?.industry ?? "").trim();

export const roeOf = scanRoePercent;

export const grahamOk = (i: any) => safeNum(i.per) > 0 && safeNum(i.pbr) > 0 && safeNum(i.per) * safeNum(i.pbr) < 22.5;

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

export const primaryStrategyOf = (i: any): string =>
    STRATEGY_PRESETS.find(p => p.clientFilter?.(i))?.id ?? resolveStrategies(i)[0] ?? "";

const filterNameOf = (item: { eng_name?: string; name?: string }, country: "KR" | "US"): string =>
    (country === "US" ? item.eng_name?.trim() : "") || item.name || "";

export function withUsEngNames<T extends { ticker?: unknown; eng_name?: string }>(list: T[], engNameOf: (ticker: string) => string | undefined): T[] {
    return list.map(item => ({ ...item, eng_name: item.eng_name?.trim() || engNameOf(String(item.ticker ?? "").trim().toUpperCase()) }));
}


export interface ScreenerFilters {
    country?: "KR" | "US";
    strategies: Set<string>;
    q: string;
    excludeHoldings: boolean;
    excludeDeficit: boolean;
    excludePreferred: boolean;
    excludeAdr: boolean;
    excludeChinaSmall?: boolean;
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

export const hasOutlierValue = (item: Record<string, any>) => {
    const per = safeNum(item.per);
    const pbr = safeNum(item.pbr);
    return (per > 0 && per < 2) || (pbr > 0 && pbr < 0.1) || roeOf(item) > 50;
};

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
    if (f.minTrAmt > 0) out = out.filter(item => { const v = scanTradingAmount(item, country); return v === null ? country === "KR" : v >= f.minTrAmt; });
    if (f.maxW52Pos > 0) out = out.filter(item => { const v = w52Position(item); return v === null ? country === "KR" : v <= f.maxW52Pos; });
    if (f.excludeHalted) out = out.filter(item => !isHalted(item));
    if (f.excludeManaged) out = out.filter(item => !isManaged(item));
    if (f.excludeDelisting) out = out.filter(item => !isDelisting(item));

    return out;
}


export type DiscoverySortKey = "ticker" | "ncav_ratio" | "per" | "pbr" | "roe" | "market_cap" | "last_price";
export type SortOrder = "asc" | "desc";

export const DEFAULT_SORT: DiscoverySortKey = "ncav_ratio";
export const VALID_SORT_KEYS: DiscoverySortKey[] = ["ticker", "ncav_ratio", "per", "pbr", "roe", "market_cap", "last_price"];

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

export function parseIncomeTaxBound(raw: unknown): number | null {
    if (raw == null || String(raw).trim() === "") return null;
    const value = Number(raw);
    return Number.isFinite(value) ? value : null;
}
