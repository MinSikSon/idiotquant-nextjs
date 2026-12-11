import type { ComparisonPrice, ComparisonStock } from './compareSlice';
import { featureTextSync } from "@/lib/features/featureText";

export type ShareCount = { date: string; shares: number };

// 시가총액은 통화 기본 단위(원/USD)로 보관한다. 과거 가격에 현재 주식 수를
// 곱해 시총을 추정하면 분할·병합 효과가 사라지므로 당시 자료만 사용한다.
const validCap = (price?: ComparisonPrice) => {
  const cap = price?.marketCap;
  return cap && Number.isFinite(cap) && cap > 0 ? cap : undefined;
};

export function comparisonPrices(stock: Pick<ComparisonStock, 'prices'>, dates: string[]) {
  const available = dates.filter(date => {
    const item = stock.prices[date];
    return !item?.loading && Number.isFinite(item?.price) && item.price! > 0;
  });
  // 한 종목의 변화율에 환산가와 종가가 섞이지 않도록 기준을 통일한다.
  const closing = available.some(date => !validCap(stock.prices[date]));
  // 각 날짜 시총을 가장 최근 날짜의 상장주식 수(그날 시총 ÷ 종가)로 나눈다.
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

// SEC 표지 주식 수는 공시마다 기준일이 있다. 기준일과 가격일 사이에 분할·병합이
// 있으면 주식 수와 원래 종가의 기준이 달라지므로, 수정주가 ÷ 원래 종가 비율이
// 그 사이 거래일 내내 같을 때만 시총을 만든다.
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
      ? featureTextSync("errors.usNoData")
      : featureTextSync("errors.krNoData");
  }
  return featureTextSync("errors.noShares");
}

export function historicalMarketCap(result: any, market: 'KR' | 'US', priceDate: string): number | undefined {
  // 미국 스캔 날짜는 한국 수집일이다. 미국 거래일 필드가 없으므로 같은 날짜의
  // 시총으로 연결하면 다른 거래일의 가격을 비교하게 된다.
  if (market === 'US') return undefined;
  if (result?.success !== true || !Array.isArray(result.data)) return undefined;
  const row = result.data.find((item: any) => typeof item?.scan_date === 'string' && item.scan_date.replaceAll('-', '') === priceDate);
  const cap = Number(row?.market_cap) * 100_000_000;
  if (Number.isFinite(cap) && cap > 0) return cap;
  // last_price와 lstn_stcn은 같은 스캔에서 받은 원가격·상장주식수다.
  // 차트의 수정주가나 현재 상장주식수로 대체하면 이중 보정될 수 있다.
  const shares = Number(row?.lstn_stcn);
  const price = Number(row?.last_price);
  if (!Number.isSafeInteger(shares) || shares <= 0 || !Number.isFinite(price) || price <= 0) return undefined;
  const reconstructed = price * shares;
  return Number.isFinite(reconstructed) && reconstructed > 0 ? reconstructed : undefined;
}
