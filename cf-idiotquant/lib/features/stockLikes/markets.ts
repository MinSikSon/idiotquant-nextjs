import type { LikedStockItem } from "./stockLikesSlice";
import { featureTextSync } from "@/lib/features/featureText";

// label 은 한국어 원문이다. 화면 언어로는 사전 features.watchlistMarkets.<value> 를 읽는다.
const market = <V extends string>(value: V) => ({ value, label: featureTextSync(`watchlistMarkets.${value}`) });
export const WATCHLIST_MARKETS = [
    market("all"), market("KR"), market("US"), market("KOSPI"), market("KOSDAQ"),
    market("KONEX"), market("NASDAQ"), market("NYSE"), market("AMEX"), market("unknown"),
] as const;

export type WatchlistMarket = typeof WATCHLIST_MARKETS[number]["value"];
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
    if (market === "all") return true;
    if (market === "KR") return !item.is_us;
    if (market === "US") return !!item.is_us;
    return watchlistExchange(item) === market;
}
