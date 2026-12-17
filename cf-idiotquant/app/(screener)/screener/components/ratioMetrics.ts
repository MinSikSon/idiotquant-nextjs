
export interface RatioInput {
    current_assets?: unknown;
    total_liabilities?: unknown;
    market_cap?: unknown;
}

export interface RatioMetrics {
    currentAssets: number;
    liabilities: number;
    marketCap: number;
    netCurrent: number;
    ncavMultiple: number | null;
    debtToAssets: number | null;
    capToAssets: number | null;
    scale: number;
}

const num = (v: unknown): number => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
};

// 0 이하 분모는 비율을 만들 수 없다 → null. (자본잠식·데이터 누락 종목에서 Infinity/NaN 방지)
const ratio = (a: number, b: number): number | null => (b > 0 ? a / b : null);

export function ratioMetrics(item: RatioInput): RatioMetrics {
    const currentAssets = num(item.current_assets);
    const liabilities = num(item.total_liabilities);
    const marketCap = num(item.market_cap);
    const netCurrent = currentAssets - liabilities;

    return {
        currentAssets,
        liabilities,
        marketCap,
        netCurrent,
        ncavMultiple: ratio(netCurrent, marketCap),
        debtToAssets: ratio(liabilities, currentAssets),
        capToAssets: ratio(marketCap, currentAssets),
        scale: Math.max(currentAssets, liabilities, marketCap, 0),
    };
}

export function barPct(value: number, scale: number): number {
    if (!(scale > 0)) return 0;
    return Math.min(100, Math.max(0, (value / scale) * 100));
}
