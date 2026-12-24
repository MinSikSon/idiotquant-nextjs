import type { KrUsCapitalType, StockGroup, UsCapitalStockItem } from "./capitalSlice";
import { stockBudgetProgress } from "./tradingSummary";
import { balanceHoldingQuantity, balanceTickerKey } from "../algorithmTrade/portfolioStocks";

const LIKES_GROUP_ID = "__likes__";

export type HoldingField = "name" | "price" | "avgPrice" | "quantity" | "value" | "returnRate" | "cost";

export function holdingField(item: any, field: HoldingField) {
    switch (field) {
        case "name": return item.prdt_name || item.ovrs_item_name || item.itms_nm;
        case "price": return item.prpr || item.ovrs_now_pric1 || 0;
        case "avgPrice": return item.pchs_avg_pric || item.pchs_avg_pric1 || item.avg_unpr3 || 0;
        case "quantity": return balanceHoldingQuantity(item);
        case "value": return item.evlu_amt || item.frcr_evlu_amt2 || 0;
        case "returnRate": return item.evlu_pfls_rt || item.evlu_pfls_rt1 || 0;
        case "cost": return item.pchs_amt || item.frcr_pchs_amt || 0;
    }
}

export type PendingOrder = { code?: string; side?: "buy" | "sell"; remaining?: string };
export type StatusTone = "bad" | "miss" | "ok" | "off" | "plain";
export type StatusCode = "pending" | "off" | "excluded" | "idle" | "rebalancing" | "waiting" | "collecting"
    | "bought" | "sold" | "condition_fail" | "no_financials" | "sell_no_holding" | "pdno_unresolved" | "no_price" | "order_error" | "other";

const RESULT_TONE: Partial<Record<string, StatusTone>> = {
    bought: "ok", sold: "ok", condition_fail: "plain", no_financials: "plain", sell_no_holding: "plain",
    pdno_unresolved: "bad", no_price: "bad", order_error: "bad",
};

export interface PortfolioRow {
    key: string;
    ticker: string;
    name: string;
    stock?: UsCapitalStockItem;
    group?: StockGroup;
    holding?: any;
    quantity: number;
    price: number | null;
    avgPrice: number | null;
    cost: number | null;
    value: number | null;
    weight: number | null;
    returnRate: number | null;
    pending: PendingOrder[];
    status: { code: StatusCode; tone: StatusTone };
}

function rowStatus(stock: UsCapitalStockItem | undefined, group: StockGroup | undefined, pending: PendingOrder[], tradingActive: boolean | null): PortfolioRow["status"] {
    if (pending.length) return { code: "pending", tone: "miss" };
    if (!stock || !group) return { code: "excluded", tone: "off" };
    const result = stock.last_result?.code;
    if (result && RESULT_TONE[result] === "bad") return { code: result as StatusCode, tone: "bad" };
    if (tradingActive === false || group.is_trading_active === false) return { code: "off", tone: "off" };
    if (group.rebalancing) return { code: "rebalancing", tone: "plain" };
    if (stock.action !== "active") return { code: "idle", tone: "off" };
    if (!result) return { code: "waiting", tone: "plain" };
    if (result === "insufficient_token") return { code: "collecting", tone: "plain" };
    return { code: result in RESULT_TONE ? result as StatusCode : "other", tone: RESULT_TONE[result] ?? "plain" };
}

export function buildPortfolioRows({ holdings, capital, pending, tradingActive, isUs, exchangeRate, totalAssetWon, nameOf }: {
    holdings: any[];
    capital: Pick<KrUsCapitalType, "stock_list" | "candidate_pool" | "groups">;
    pending: PendingOrder[];
    tradingActive: boolean | null;
    isUs: boolean;
    exchangeRate: number;
    totalAssetWon: number;
    nameOf: (ticker: string) => string | undefined;
}): PortfolioRow[] {
    const groups = new Map((capital.groups ?? []).filter(group => group.id !== LIKES_GROUP_ID).map(group => [group.id, group]));
    const held = new Map<string, any[]>();
    const krCodesByName = new Map<string, string | null>();
    for (const holding of holdings) {
        if (!(Number(holdingField(holding, "quantity")) > 0)) continue;
        const ticker = balanceTickerKey(holding.pdno || holding.ovrs_pdno, isUs);
        held.set(ticker, [...(held.get(ticker) ?? []), holding]);
        if (!isUs && ticker) {
            const name = String(holdingField(holding, "name") ?? "").trim();
            const previous = krCodesByName.get(name);
            if (name) krCodesByName.set(name, previous === undefined || previous === ticker ? ticker : null);
        }
    }
    const stockTicker = (stock: UsCapitalStockItem) => {
        const ticker = balanceTickerKey(stock.symbol, isUs);
        if (isUs || held.has(ticker) || /^\d{6}$/.test(ticker)) return ticker;
        return krCodesByName.get(ticker) ?? ticker;
    };
    const local = (won: unknown) => isUs ? (exchangeRate > 0 ? Number(won) / exchangeRate : null) : Number(won);
    const rows: PortfolioRow[] = [];
    const add = (ticker: string, stock: UsCapitalStockItem | undefined, holding: any) => {
        const group = groups.get(stock?.group_id ?? "");
        const orders = pending.filter(order => balanceTickerKey(order.code, isUs) === ticker);
        const saved = Number(stock?.condition?.LastPrice);
        const holdingName = holding && holdingField(holding, "name");
        const stockName = stock?.name && stock.name !== stock.symbol ? stock.name : undefined;
        rows.push({
            key: `${group?.id ?? ""}:${ticker}:${rows.length}`,
            ticker, stock, group, holding, pending: orders,
            name: holdingName || stockName || nameOf(ticker) || ticker,
            quantity: holding ? Number(holdingField(holding, "quantity")) : 0,
            price: holding ? local(holdingField(holding, "price")) : saved > 0 ? saved : null,
            avgPrice: holding ? local(holdingField(holding, "avgPrice")) : null,
            cost: holding ? local(holdingField(holding, "cost")) : null,
            value: holding ? local(holdingField(holding, "value")) : null,
            weight: holding && totalAssetWon > 0 ? Number(holdingField(holding, "value")) / totalAssetWon * 100 : null,
            returnRate: holding ? Number(holdingField(holding, "returnRate")) : null,
            status: rowStatus(stock, group, orders, tradingActive),
        });
    };
    const placed = new Set<string>();
    for (const stock of capital.stock_list ?? []) {
        if (!groups.has(stock.group_id ?? "")) continue;
        const ticker = stockTicker(stock);
        placed.add(ticker);
        for (const holding of held.get(ticker) ?? [undefined]) add(ticker, stock, holding);
    }
    const ungrouped = [...(capital.stock_list ?? []), ...(capital.candidate_pool ?? [])].filter(stock => stock.group_id !== LIKES_GROUP_ID);
    for (const [ticker, items] of held) {
        if (placed.has(ticker)) continue;
        const stock = ungrouped.find(item => stockTicker(item) === ticker);
        for (const holding of items) add(ticker, stock, holding);
    }
    return rows;
}

export const needsAttention = (row: PortfolioRow) => row.status.tone === "bad" || row.status.tone === "miss";

export type PortfolioSort = "value" | "returnRate" | "attention";

export function sortPortfolioRows(rows: PortfolioRow[], sort: PortfolioSort) {
    const byValue = (a: PortfolioRow, b: PortfolioRow) => (b.value ?? -1) - (a.value ?? -1);
    const rank = (row: PortfolioRow) => row.status.tone === "bad" ? 2 : row.status.tone === "miss" ? 1 : 0;
    return [...rows].sort((a, b) => sort === "returnRate"
        ? (b.returnRate ?? -Infinity) - (a.returnRate ?? -Infinity) || byValue(a, b)
        : sort === "attention" ? rank(b) - rank(a) || byValue(a, b) : byValue(a, b));
}

export function accruedPoints(stocks: UsCapitalStockItem[]) {
    return stocks.filter(stock => stock.group_id !== LIKES_GROUP_ID).reduce((sum, stock) => sum + (Number(stock.token) || 0), 0);
}

export function usesAccruedBudget(row: PortfolioRow) {
    return !!row.stock && !!row.group && !row.group.rebalancing && !(row.group.side === "sell" && !row.group.dca);
}

export function rowBudget(row: PortfolioRow, country: "KR" | "US", exchangeRate: number) {
    return row.stock && usesAccruedBudget(row) ? stockBudgetProgress(row.stock, country, exchangeRate) : null;
}
