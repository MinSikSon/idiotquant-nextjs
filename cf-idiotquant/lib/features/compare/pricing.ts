import type { ComparisonPrice, ComparisonStock } from './compareSlice';

export type ShareCount = { date: string; shares: number };

const validCap = (price?: ComparisonPrice) => {
  const cap = price?.marketCap;
  return cap && Number.isFinite(cap) && cap > 0 ? cap : undefined;
};

export function comparisonPrices(stock: Pick<ComparisonStock, 'prices'>, dates: string[]) {
  const available = dates.filter(date => {
    const item = stock.prices[date];
    return !item?.loading && Number.isFinite(item?.price) && item.price! > 0;
  });
  const closing = available.some(date => !validCap(stock.prices[date]));
  const latest = stock.prices[available.reduce((a, b) => b > a ? b : a, '')];
  const shares = closing || !latest ? undefined : validCap(latest)! / latest.price!;
  const prices: Record<string, number | undefined> = Object.fromEntries(dates.map(date => [
    date, !available.includes(date) ? undefined : shares ? validCap(stock.prices[date])! / shares : stock.prices[date].price,
  ]));
  return { closing, prices };
}

export function secShareCounts(result: any): ShareCount[] {
  return (Array.isArray(result?.data) ? result.data : []).filter((item: any) =>
    typeof item?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.date) && Number.isSafeInteger(item.shares) && item.shares > 0);
}

export function usHistoricalMarketCap(raw: any, adjusted: any, counts: ShareCount[], priceDate: string): number | undefined {
  const count = counts.findLast(item => item.date.replaceAll('-', '') <= priceDate);
  if (!count) return undefined;
  const closes = (result: any) => new Map<string, number>((result?.rt_cd === '0' && Array.isArray(result.output2) ? result.output2 : [])
    .flatMap((row: any) => {
      const close = Number(row?.clos);
      return /^\d{8}$/.test(row?.xymd) && Number.isFinite(close) && close > 0 ? [[row.xymd, close]] : [];
    }));
  const rawCloses = closes(raw), adjustedCloses = closes(adjusted);
  const days = [...rawCloses.keys()].filter(day => adjustedCloses.has(day) && day <= priceDate).sort();
  const start = days.findLast(day => day <= count.date.replaceAll('-', ''));
  const close = rawCloses.get(priceDate);
  if (!start || !close || !adjustedCloses.has(priceDate)) return undefined;
  const ratio = (day: string) => adjustedCloses.get(day)! / rawCloses.get(day)!;
  if (days.some(day => day >= start && Math.abs(Math.log(ratio(day) / ratio(start))) >= 0.02)) return undefined;
  const cap = close * count.shares;
  return Number.isFinite(cap) && cap > 0 ? cap : undefined;
}

export function comparisonUnavailableReason(stock: Pick<ComparisonStock, 'market' | 'currentShares'>, price?: ComparisonPrice): string {
  if (!price?.marketCap || !Number.isFinite(price.marketCap) || price.marketCap <= 0) {
    return stock.market === 'US'
      ? '미국 거래일 기준의 당시 자료가 제공되지 않아 환산할 수 없습니다.'
      : '당시 시가총액 또는 가격·상장주식 수 자료가 없어 환산할 수 없습니다.';
  }
  return '현재 상장주식 수 자료가 없어 환산할 수 없습니다.';
}

export function historicalMarketCap(result: any, market: 'KR' | 'US', priceDate: string): number | undefined {
  if (market === 'US') return undefined;
  if (result?.success !== true || !Array.isArray(result.data)) return undefined;
  const row = result.data.find((item: any) => typeof item?.scan_date === 'string' && item.scan_date.replaceAll('-', '') === priceDate);
  const cap = Number(row?.market_cap) * 100_000_000;
  if (Number.isFinite(cap) && cap > 0) return cap;
  const shares = Number(row?.lstn_stcn);
  const price = Number(row?.last_price);
  if (!Number.isSafeInteger(shares) || shares <= 0 || !Number.isFinite(price) || price <= 0) return undefined;
  const reconstructed = price * shares;
  return Number.isFinite(reconstructed) && reconstructed > 0 ? reconstructed : undefined;
}
