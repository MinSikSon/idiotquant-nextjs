import { firstStocks, mapStock, priceGroups, watchPriceMap, type PriceBasis, type PriceGroup } from '@/lib/features/stockLikes/priceMap';
import type { LikedStockItem } from '@/lib/features/stockLikes/stockLikesSlice';
import { roeOf, safeNum } from './filters';

export const RESULT_ORDERS = ['rank', 'cheap'] as const;
export type ResultOrder = typeof RESULT_ORDERS[number];

type ScanRow = Record<string, any>;

const numberOf = (value: unknown) => value === null || value === undefined || value === '' || !Number.isFinite(Number(value)) ? null : Number(value);

export function resultStock(row: ScanRow, isUs: boolean, scanDate: string | null): LikedStockItem {
    return {
        ...row,
        ticker: String(row.ticker), stock_name: String(row.name ?? row.ticker), is_us: Number(isUs), added_at: 0, strategies: [],
        ncav_ratio: numberOf(row.ncav_ratio), per: numberOf(row.per), pbr: numberOf(row.pbr), eps: numberOf(row.eps), bps: numberOf(row.bps),
        roe: safeNum(row.bps) > 0 || row.roe != null ? roeOf(row) : null,
        last_price: numberOf(row.last_price), market_cap: numberOf(row.market_cap), net_income: numberOf(row.net_income),
        current_assets: numberOf(row.current_assets), total_liabilities: numberOf(row.total_liabilities),
        scan_date: row.scan_date ? String(row.scan_date) : scanDate,
    };
}

export function resultGroups(stocks: readonly LikedStockItem[], order: ResultOrder, basis: PriceBasis, limit: number): PriceGroup[] {
    const groups: PriceGroup[] = order === 'cheap' ? priceGroups(watchPriceMap(stocks, basis))
        : [{ key: 'ranked', total: stocks.length, stocks: stocks.map(item => mapStock(item, basis)) }];
    return firstStocks(groups, limit);
}
