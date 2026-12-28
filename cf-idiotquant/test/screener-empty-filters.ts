import type { ScreenerFilters } from '../app/(screener)/screener/filters.ts';

export const emptyFilters = (country: 'KR' | 'US'): ScreenerFilters => ({
    country, strategies: new Set(), q: '',
    excludeHoldings: false, excludeDeficit: false, excludePreferred: false, excludeAdr: false,
    excludeChinaSmall: false, excludeChina: false, excludeLowLiquidity: false, excludeCashBurn: false,
    excludeOutliers: false, excludeHalted: false, excludeManaged: false, excludeDelisting: false,
    sectors: new Set(), markets: new Set(), maxW52Pos: 0, minTrAmt: 0,
    minMarketCap: 0, maxPbr: 0, maxPer: 0, minRoe: 0, minNcav: 0, minIncomeTax: null, maxIncomeTax: null,
});
