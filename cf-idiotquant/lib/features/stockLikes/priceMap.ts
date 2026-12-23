import { scanValuationSummary } from "../../utils/valuationSummary.ts";
import type { LikedStockItem } from "./stockLikesSlice";

const AXIS_LOW = -100;
const AXIS_HIGH = 150;

type ValuationModels = ReturnType<typeof scanValuationSummary>;

export type UnvaluedStock = { item: LikedStockItem; models: ValuationModels; valuation: null };
export type ValuedStock = {
    item: LikedStockItem;
    models: ValuationModels;
    valuation: { price: number; median: number; gap: number; low: number; high: number };
};
export type MappedStock = ValuedStock | UnvaluedStock;

export const isValued = (stock: MappedStock): stock is ValuedStock => stock.valuation !== null;

function median(sorted: number[]) {
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function mapStock(item: LikedStockItem): MappedStock {
    const models = item.scan_date ? scanValuationSummary(item) : [];
    const targets = models.flatMap(model => model.targetPrice ?? []).sort((a, b) => a - b);
    const price = item.last_price;
    if (!targets.length || price === null || !(price > 0)) return { item, models, valuation: null };
    const gapTo = (target: number) => (target / price - 1) * 100;
    const middle = median(targets);
    return { item, models, valuation: { price, median: middle, gap: gapTo(middle), low: gapTo(targets[0]), high: gapTo(targets[targets.length - 1]) } };
}

export function watchPriceMap(items: readonly LikedStockItem[]) {
    const stocks = items.map(mapStock);
    const valued = stocks.filter(isValued).sort((a, b) => b.valuation.gap - a.valuation.gap);
    return {
        cheap: valued.filter(stock => stock.valuation.gap > 0),
        expensive: valued.filter(stock => stock.valuation.gap <= 0),
        unvalued: stocks.filter(stock => !isValued(stock)),
    };
}

export const exceedsAxis = (gap: number) => gap > AXIS_HIGH;

export const axisPosition = (gap: number) =>
    (Math.max(AXIS_LOW, Math.min(AXIS_HIGH, gap)) - AXIS_LOW) / (AXIS_HIGH - AXIS_LOW) * 100;

export function signedPercent(value: number) {
    const rounded = Math.round(value);
    return `${rounded > 0 ? "+" : rounded < 0 ? "−" : ""}${Math.abs(rounded)}%`;
}

export function scanDateRange(items: readonly Pick<LikedStockItem, "scan_date">[]) {
    const dates = items.flatMap(item => item.scan_date?.replaceAll("-", "") ?? []).sort();
    return dates.length ? { from: dates[0], to: dates[dates.length - 1] } : null;
}
