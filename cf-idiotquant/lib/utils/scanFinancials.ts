const finiteNumber = (value: unknown): number | null => {
    if (value === null || value === undefined || value === "") return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
};

export const isUsScanStock = (item: Record<string, any>): boolean =>
    String(item.country ?? "").toUpperCase() === "US";

export function profitableScanStock(item: Record<string, any>): boolean {
    const income = finiteNumber(item.net_income);
    if (isUsScanStock(item)) return income !== null && income > 0;
    return (finiteNumber(item.eps) ?? 0) > 0;
}

export function scanRoePercent(item: Record<string, any>): number {
    if (isUsScanStock(item) && !profitableScanStock(item)) return 0;
    const eps = finiteNumber(item.eps);
    const bps = finiteNumber(item.bps);
    if (eps !== null && bps !== null && bps > 0) return eps / bps * 100;
    if (isUsScanStock(item)) return (finiteNumber(item.roe) ?? 0) * 100;
    return 0;
}

export function scanMarketCap(item: Record<string, any>, country: "KR" | "US"): number {
    const value = finiteNumber(item.market_cap) ?? 0;
    return country === "US" ? value / 1_000_000 : value;
}

export function scanTradingAmount(item: Record<string, any>, country: "KR" | "US"): number | null {
    const value = finiteNumber(item.acml_tr_pbmn);
    if (value === null) return null;
    return value / (country === "US" ? 1_000_000 : 100_000_000);
}

export function scanEquity(item: Record<string, any>, country: "KR" | "US"): number | null {
    const bps = finiteNumber(item.bps), price = finiteNumber(item.last_price), cap = scanMarketCap(item, country);
    return bps && price && price > 0 && cap > 0 ? bps * cap / price : null;
}

export function scanRiskFigures({ current_assets, risk_financials }: Record<string, any>) {
    const [assets, liabilities, stock, equity, revenue, operatingIncome] = [current_assets, risk_financials?.current_liabilities, risk_financials?.capital_stock,
        risk_financials?.total_equity, risk_financials?.revenue, risk_financials?.operating_income].map(finiteNumber);
    return {
        currentRatio: assets !== null && liabilities !== null && liabilities > 0 ? assets / liabilities * 100 : null,
        impairment: stock !== null && stock > 0 && equity !== null ? (stock - equity) / stock * 100 : null,
        revenue, operatingIncome,
    };
}

export function scanIncomeTax(item: Record<string, any>, country: "KR" | "US"): number | null {
    const value = finiteNumber(item.income_tax);
    return value === null ? null : value / (country === "US" ? 1_000_000 : 100_000_000);
}
