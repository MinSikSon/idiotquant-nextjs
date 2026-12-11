import { koTranslate } from '@/lib/utils/libText';

const koCompare = koTranslate('compare');

/** 화면은 code 로 사전(compare.errors.<code>)을 그 언어로 다시 읽는다. message 는 한국어다. */
export class CompareError extends Error {
  readonly code: 'noQuote' | 'noTrade' | 'stockInfo';
  constructor(code: 'noQuote' | 'noTrade' | 'stockInfo') {
    super(koCompare(`errors.${code}`));
    this.code = code;
  }
}

export function historicalPrice(result: any, market: 'KR' | 'US', end: string) {
  if (result?.rt_cd !== '0') throw new CompareError('noQuote');
  const dateKey = market === 'KR' ? 'stck_bsop_date' : 'xymd';
  const priceKey = market === 'KR' ? 'stck_clpr' : 'clos';
  const row = (Array.isArray(result.output2) ? result.output2 : [])
    .filter((item: any) => /^\d{8}$/.test(item?.[dateKey]) && item[dateKey] <= end)
    .sort((a: any, b: any) => b[dateKey].localeCompare(a[dateKey]))[0];
  const price = Number(row?.[priceKey]);
  if (!Number.isFinite(price) || price <= 0) throw new CompareError('noTrade');
  return { price, priceDate: row[dateKey] as string };
}
