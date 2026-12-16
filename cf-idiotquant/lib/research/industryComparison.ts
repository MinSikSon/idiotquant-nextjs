const metrics = ['per', 'pbr', 'roe', 'cap'] as const;
type Metric = typeof metrics[number];
type Market = 'KR' | 'US';

export type IndustryMetric = {
    metric: Metric;
    value: number | null;
    average: number | null;
    count: number;
};

export type IndustryComparison = {
    industry: string;
    date: string;
    rows: IndustryMetric[];
};

function finite(value: unknown): number | null {
    if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
}

function valuation(row: Record<string, unknown>, metric: Metric, country: Market) {
    const value = finite(row[metric === 'cap' ? 'market_cap' : metric]);
    if (value === null) return null;
    if (metric === 'roe') return value * 100;
    if (value <= 0) return null;
    if (metric === 'per' && country === 'US' && (finite(row.net_income) ?? 1) <= 0) return null;
    return metric === 'cap' && country === 'KR' ? value * 100_000_000 : value;
}

function dateOf(row: Record<string, unknown>) {
    const match = typeof row.scan_date === 'string' && /^(\d{4})-?(\d{2})-?(\d{2})$/.exec(row.scan_date);
    return match ? `${match[1]}-${match[2]}-${match[3]}` : null;
}

function industryOf(row: Record<string, unknown>) {
    for (const value of [row.sector, row.industry]) {
        if (typeof value === 'string' && value.trim()) return value.trim();
    }
    return '';
}

export function compareIndustry(rows: readonly unknown[], country: Market, ticker: string): IndustryComparison | null {
    const key = ticker.trim().toUpperCase();
    const byTicker = new Map<string, Record<string, unknown>>();
    for (const entry of rows) {
        if (!entry || typeof entry !== 'object') continue;
        const row = entry as Record<string, unknown>;
        if (row.country && row.country !== country) continue;
        if (typeof row.ticker !== 'string' || !row.ticker.trim()) continue;
        const symbol = row.ticker.trim().toUpperCase();
        const date = dateOf(row);
        const previous = byTicker.get(symbol);
        if (date && (!previous || date > (dateOf(previous) ?? ''))) byTicker.set(symbol, row);
    }

    const stock = byTicker.get(key);
    const date = stock && dateOf(stock);
    const industry = stock && industryOf(stock);
    if (!date || !industry) return null;

    const peers = [...byTicker].filter(([symbol, row]) =>
        symbol !== key && dateOf(row) === date && industryOf(row).toLowerCase() === industry.toLowerCase());
    const summary = metrics.map(metric => {
        const values = peers.flatMap(([, row]) => {
            const value = valuation(row, metric, country);
            return value === null ? [] : [value];
        });
        return {
            metric,
            value: valuation(stock, metric, country),
            average: values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null,
            count: values.length,
        };
    });
    return { industry, date, rows: summary };
}
