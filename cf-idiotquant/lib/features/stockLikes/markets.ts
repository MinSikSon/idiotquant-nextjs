import type { LikedStockItem } from "./stockLikesSlice";

export const WATCHLIST_MARKETS = ["all", "KR", "US"] as const;

export type WatchlistMarket = typeof WATCHLIST_MARKETS[number];
type MarketStock = Pick<LikedStockItem, "is_us" | "market">;

export function watchlistExchange(item: MarketStock): string {
    const market = (item.market ?? "").trim().toUpperCase();
    const aliases: Record<string, string> = item.is_us ? {
        NASDAQ: "NASDAQ", NASD: "NASDAQ", NAS: "NASDAQ", 나스닥: "NASDAQ",
        NYSE: "NYSE", NYS: "NYSE", 뉴욕: "NYSE",
        AMEX: "AMEX", AMS: "AMEX", 아멕스: "AMEX", "NYSE AMERICAN": "AMEX",
    } : {
        KOSPI: "KOSPI", 코스피: "KOSPI", 유가증권: "KOSPI", 유가증권시장: "KOSPI",
        KOSDAQ: "KOSDAQ", 코스닥: "KOSDAQ",
        KONEX: "KONEX", 코넥스: "KONEX",
    };
    return aliases[market] ?? "unknown";
}

export function matchesWatchlistMarket(item: MarketStock, market: WatchlistMarket): boolean {
    return market === "all" || (market === "US") === !!item.is_us;
}
