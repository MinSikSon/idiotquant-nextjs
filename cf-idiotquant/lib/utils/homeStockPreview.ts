import { isValuationEligible } from "./stockValuationEligibility";
import { formatKrw } from "@/i18n/money";
import type { Locale } from "@/i18n/locales";
import { koTranslate, type Translate } from "@/lib/utils/libText";

// 문구는 사전 utilsText.* 에 있다. 화면은 useTranslations("utilsText") 를 마지막 인자로 넘기고, 넘기지 않으면 한국어다.
const ko = koTranslate("utilsText");

// label·description 은 한국어 원문이다. 화면 언어로는 사전 utilsText.homeFilters.<id> 를 읽는다.
const filter = <I extends string>(id: I) => ({ id, label: ko(`homeFilters.${id}.label`), description: ko(`homeFilters.${id}.description`) });
export const HOME_STOCK_FILTERS = [filter("large_cap"), filter("per10"), filter("low_pbr"), filter("ncav")] as const;
export type HomeStockFilter = typeof HOME_STOCK_FILTERS[number]["id"];
export type HomeStock = {
    ticker: string; name: string; country?: "KR" | "US"; last_price: number; per: number; pbr: number;
    ncav_ratio: number; market_cap: number; scan_date: string;
    eps?: number; bps?: number; roe?: number | null; net_income?: number; strategies?: string[];
    financial_bs_date?: string | null; financial_is_date?: string | null;
    financial_source?: "sec" | "finnhub" | "kis" | null;
};
export type HomeStockPreview = {
    groups: Record<HomeStockFilter, HomeStock[]>;
    counts: Record<HomeStockFilter, number>;
    total: number; loaded: number; scanDate: string | null;
};

// 수집 시총 단위는 국내 억 원, 미국 달러다.
export function formatHomeMarketCap(value: number, country: "KR" | "US", locale: Locale = "ko") {
    if (!Number.isFinite(value) || value <= 0) return "—";
    if (locale !== "ko") return country === "KR" ? formatKrw(value * 1e8, locale)
        : new Intl.NumberFormat(locale, { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 1 }).format(value);
    if (country === "KR" && value < 1e4) return ko("marketCap.eok", { amount: value.toLocaleString("ko-KR", { maximumFractionDigits: 0 }) });
    if (country === "US" && value < 1e9) return `$${(value / 1e6).toLocaleString("ko-KR", { maximumFractionDigits: 1 })}M`;
    const amount = (value / (country === "US" ? 1e9 : 1e4)).toLocaleString("ko-KR", { maximumFractionDigits: 1 });
    return country === "US" ? `$${amount}B` : ko("marketCap.jo", { amount });
}

export function matchesHomeFilter(item: Pick<HomeStock, "per" | "pbr" | "ncav_ratio" | "market_cap">, filter: HomeStockFilter) {
    if (!isValuationEligible(item)) return false;
    if (filter === "large_cap") return Number.isFinite(item.market_cap) && item.market_cap > 0;
    if (filter === "low_pbr") return Number.isFinite(item.pbr) && item.pbr > 0 && item.pbr < 0.5;
    if (filter === "ncav") return Number.isFinite(item.ncav_ratio) && item.ncav_ratio >= 1;
    return Number.isFinite(item.per) && item.per > 0 && item.per <= 10;
}

export function homeStockPreview<T extends Pick<HomeStock, "per" | "pbr" | "ncav_ratio" | "market_cap">>(list: T[], filter: HomeStockFilter, limit = 5): T[] {
    const cap = (item: T) => Number.isFinite(item.market_cap) ? item.market_cap : 0;
    return list.filter(item => matchesHomeFilter(item, filter)).sort((a, b) => {
        const order = filter === "large_cap" ? cap(b) - cap(a)
            : filter === "ncav" ? b.ncav_ratio - a.ncav_ratio
                : filter === "low_pbr" ? a.pbr - b.pbr : a.per - b.per;
        return order || cap(b) - cap(a);
    }).slice(0, limit);
}

export function buildHomeStockPreview(list: HomeStock[], total: number, scanDate: string | null, limit = 5): HomeStockPreview {
    return {
        groups: Object.fromEntries(HOME_STOCK_FILTERS.map(({ id }) => [id, homeStockPreview(list, id, limit)])) as HomeStockPreview["groups"],
        counts: Object.fromEntries(HOME_STOCK_FILTERS.map(({ id }) => [id, list.filter(item => matchesHomeFilter(item, id)).length])) as HomeStockPreview["counts"],
        loaded: list.length, total, scanDate,
    };
}

export function homeResultsHref(filter: HomeStockFilter, country: "KR" | "US") {
    const params = new URLSearchParams({ country, from: "preview" });
    params.set("sort", filter === "large_cap" ? "market_cap" : filter === "ncav" ? "ncav_ratio" : filter === "low_pbr" ? "pbr" : "per");
    params.set("order", filter === "large_cap" || filter === "ncav" ? "desc" : "asc");
    if (filter === "per10") params.set("maxper", "10");
    else if (filter !== "large_cap") params.set("strategies", filter);
    return `/screener?${params}`;
}

/** 공개 미리보기는 홈에서 제공하는 네 가지 조건만 해석한다. 개인 저장 필터는 섞지 않는다. */
export function homeFilterFromParams(params: { get(name: string): string | null }): HomeStockFilter {
    const strategy = params.get("strategies");
    if (strategy === "ncav" || strategy === "low_pbr") return strategy;
    if (params.get("maxper") === "10") return "per10";
    return "large_cap";
}
