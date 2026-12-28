import { balanceTickerKey } from "../algorithmTrade/portfolioStocks";
import type { StockGroup, UsCapitalStockItem } from "./capitalSlice";

export function stockPlacement(ticker: string, country: "KR" | "US", groups: readonly StockGroup[], candidates: readonly UsCapitalStockItem[], liked: ReadonlySet<string>) {
    const candidate = candidates.find(stock => balanceTickerKey(stock.symbol, country === "US") === ticker);
    return {
        symbol: candidate?.symbol ?? ticker,
        group: groups.find(group => group.id === candidate?.group_id)?.name ?? null,
        allowed: !!candidate || liked.has(ticker),
    };
}
