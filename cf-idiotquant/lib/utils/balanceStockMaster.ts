type BalanceStock = { pdno: string; prdt_name: string; ovrs_excg_cd: string };

export function buildBalanceStockMaster(
    market: 'KR' | 'US',
    byName: Record<string, { stock_code: string }>,
    exchanges: readonly (readonly string[])[],
): BalanceStock[] {
    if (market === 'KR') {
        return Object.entries(byName).map(([name, data]) => ({
            pdno: data.stock_code, prdt_name: name, ovrs_excg_cd: '',
        }));
    }
    return exchanges.flatMap((tickers, index) => tickers.map(ticker => ({
        pdno: ticker, prdt_name: ticker, ovrs_excg_cd: ['NASD', 'NYSE', 'AMEX'][index],
    })));
}

export function balanceStockOptions(master: readonly BalanceStock[]) {
    return [...new Set(master.flatMap(stock => [stock.prdt_name, stock.pdno]))];
}
