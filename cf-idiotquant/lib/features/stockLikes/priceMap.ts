import { scanValuationSummary } from "../../utils/valuationSummary.ts";
import type { LikedStockItem } from "./stockLikesSlice";

const AXIS_LOW = -100;
const AXIS_HIGH = 150;

export const PRICE_BASES = ["median", "NCAV", "PER", "PBR"] as const;

export type PriceBasis = typeof PRICE_BASES[number];
type ValuationModels = ReturnType<typeof scanValuationSummary>;

export type UnvaluedStock = { item: LikedStockItem; models: ValuationModels; valuation: null };
export type ValuedStock = {
    item: LikedStockItem;
    models: ValuationModels;
    valuation: { price: number; target: number; gap: number; low: number; high: number };
};
export type MappedStock = ValuedStock | UnvaluedStock;

export const isValued = (stock: MappedStock): stock is ValuedStock => stock.valuation !== null;

function median(sorted: number[]) {
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function mapStock(item: LikedStockItem, basis: PriceBasis): MappedStock {
    const models = item.scan_date ? scanValuationSummary(item) : [];
    const targets = models.flatMap(model => model.targetPrice ?? []).sort((a, b) => a - b);
    const price = item.last_price;
    const target = basis === "median" ? targets.length ? median(targets) : null
        : models.find(model => model.label === basis)?.targetPrice ?? null;
    if (target === null || price === null || !(price > 0)) return { item, models, valuation: null };
    const gapTo = (value: number) => (value / price - 1) * 100;
    return { item, models, valuation: { price, target, gap: gapTo(target), low: gapTo(targets[0]), high: gapTo(targets[targets.length - 1]) } };
}

export function watchPriceMap(items: readonly LikedStockItem[], basis: PriceBasis = "median") {
    const stocks = items.map(item => mapStock(item, basis));
    const valued = stocks.filter(isValued).sort((a, b) => b.valuation.gap - a.valuation.gap);
    return {
        cheap: valued.filter(stock => stock.valuation.gap > 0),
        expensive: valued.filter(stock => stock.valuation.gap <= 0),
        unvalued: stocks.filter(stock => !isValued(stock)),
    };
}

export type PriceGroup = { key: "ranked" | "cheap" | "expensive" | "unvalued"; total: number; stocks: MappedStock[] };

export const priceGroups = (map: ReturnType<typeof watchPriceMap>): PriceGroup[] =>
    (["cheap", "expensive", "unvalued"] as const).map(key => ({ key, total: map[key].length, stocks: map[key] }));

export function firstStocks(groups: readonly PriceGroup[], limit: number): PriceGroup[] {
    let left = limit;
    return groups.map(group => {
        const stocks = group.stocks.slice(0, left);
        left -= stocks.length;
        return { ...group, stocks };
    });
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
