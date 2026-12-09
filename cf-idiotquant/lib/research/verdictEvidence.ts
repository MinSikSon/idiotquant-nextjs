import { latestFirst } from '@/lib/utils/financialPeriods';
import { findFinnhubValue } from '@/lib/utils/financeCalc';
import type { FinnhubFinancialsAsReportedType } from '@/lib/features/finnhubUsMarket/finnhubUsMarketSlice';

export type VerdictCheck = 'ncav' | 'pbr' | 'per' | 'roe';
export type EvidenceKey = 'currentAssets' | 'totalLiabilities' | 'listedShares' | 'ncavPerShare' | 'price' | 'eps' | 'bps' | 'result';
export type EvidenceUnit = 'eok' | 'won' | 'usd' | 'shares';

// 공개해도 되는 공시 원문. 재배포 조건이 없는 OpenDART와 SEC EDGAR만 만든다.
export type Filing = { url: string; endDate: string } & ({ source: 'opendart'; consolidated: boolean } | { source: 'sec'; form: string; reportingCurrency?: string });

// 계산식 한 줄. op 는 앞 줄까지의 값에 이 값을 적용하는 연산, total 은 그 연산의 결과 줄이다.
export interface EvidenceRow { key: EvidenceKey; value: number; unit?: EvidenceUnit; op?: '−' | '÷'; total?: boolean; filing?: Filing }
export type VerdictEvidence = Record<VerdictCheck, EvidenceRow[] | null>;

interface BalanceRow { stac_yymm?: string; endDate?: string; filedDate?: string; cras?: string | number; total_lblt?: string | number; rcept_no?: string; fs_div?: string; source?: string }
interface KrSource {
  kiBS: { output?: BalanceRow[] };
  kiChart: { output1?: { lstn_stcn?: string; stck_prpr?: string } };
  kiPrice: { output?: { stck_prpr?: string; eps?: string; bps?: string } };
}
interface UsSource {
  finnhubData: Pick<FinnhubFinancialsAsReportedType, 'source' | 'data'>;
  usDetail: { output?: { last?: string; shar?: string; epsx?: string; bpsx?: string } };
}

export const dartFilingUrl = (receipt: string) => `https://dart.fss.or.kr/dsaf001/main.do?rcpNo=${receipt}`;

export function dartFiling(row: BalanceRow | undefined): Filing | undefined {
  if (row?.source !== 'opendart' || !/^\d{14}$/.test(row.rcept_no ?? '') || !row.endDate) return undefined;
  return { source: 'opendart', url: dartFilingUrl(row.rcept_no!), endDate: row.endDate, consolidated: row.fs_div === 'CFS' };
}

export function secFiling(source: string | undefined, report: { endDate?: string; form?: string; sourceUrl?: string; reportingCurrency?: string } | undefined): Filing | undefined {
  if (source !== 'sec' || !report?.endDate || !report.form || !report.sourceUrl?.startsWith('https://www.sec.gov/')) return undefined;
  // 위안화 등으로 공시한 회사는 회사가 함께 적은 달러 환산값을 쓴다. 원래 통화를 근거에 밝힌다.
  const currency = /^[A-Z]{3}$/.test(report.reportingCurrency ?? '') && report.reportingCurrency !== 'USD' ? report.reportingCurrency : undefined;
  return { source: 'sec', url: report.sourceUrl, endDate: report.endDate.slice(0, 10), form: report.form, ...currency ? { reportingCurrency: currency } : {} };
}

const positive = (value: unknown) => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
};

function ncavRows(currentAssets: number, liabilities: number, assetUnit: EvidenceUnit, shares: number, price: number, priceUnit: EvidenceUnit, filing: Filing | undefined, scale: number): EvidenceRow[] {
  const perShare = (currentAssets - liabilities) * scale / shares;
  return [
    { key: 'currentAssets', value: currentAssets, unit: assetUnit, filing },
    { key: 'totalLiabilities', value: liabilities, unit: assetUnit, op: '−', filing },
    { key: 'listedShares', value: shares, unit: 'shares', op: '÷' },
    { key: 'ncavPerShare', value: perShare, unit: priceUnit, total: true },
    { key: 'price', value: price, unit: priceUnit, op: '÷' },
    { key: 'result', value: perShare / price, total: true },
  ];
}

function ratioRows(price: number | null, eps: number | null, bps: number | null, unit: EvidenceUnit): Omit<VerdictEvidence, 'ncav'> {
  return {
    pbr: price && bps ? [{ key: 'price', value: price, unit }, { key: 'bps', value: bps, unit, op: '÷' }, { key: 'result', value: price / bps, total: true }] : null,
    per: price && eps ? [{ key: 'price', value: price, unit }, { key: 'eps', value: eps, unit, op: '÷' }, { key: 'result', value: price / eps, total: true }] : null,
    roe: eps && bps ? [{ key: 'eps', value: eps, unit }, { key: 'bps', value: bps, unit, op: '÷' }, { key: 'result', value: eps / bps * 100, total: true }] : null,
  };
}

// 국내 종목 저평가 기준의 값과, 그 값을 만든 입력값을 함께 만든다. 화면은 이 결과의 마지막 줄을 판정 값으로 쓴다.
export function krVerdictEvidence({ kiBS, kiChart, kiPrice }: KrSource): VerdictEvidence {
  const balance = latestFirst(kiBS.output)[0];
  const currentAssets = Number(balance?.cras);
  const liabilities = Number(balance?.total_lblt);
  const shares = positive(kiChart.output1?.lstn_stcn);
  const chartPrice = positive(kiChart.output1?.stck_prpr);
  const hasBalance = balance?.cras != null && balance?.total_lblt != null && Number.isFinite(currentAssets) && Number.isFinite(liabilities);
  return {
    ncav: hasBalance && shares && chartPrice ? ncavRows(currentAssets, liabilities, 'eok', shares, chartPrice, 'won', dartFiling(balance), 100_000_000) : null,
    ...ratioRows(positive(kiPrice.output?.stck_prpr), positive(kiPrice.output?.eps), positive(kiPrice.output?.bps), 'won'),
  };
}

// 미국 종목의 NCAV 근거는 SEC 공시로 받은 재무에만 만든다. Finnhub 자료는 재배포 조건 때문에 근거를 열지 않는다.
export function usVerdictEvidence({ finnhubData, usDetail }: UsSource): VerdictEvidence {
  const report = latestFirst(finnhubData.data)[0];
  const bs = report?.report?.bs ?? [];
  const currentAssets = findFinnhubValue(bs, ['AssetsCurrent'], NaN);
  const liabilities = findFinnhubValue(bs, ['Liabilities', 'LiabilitiesTotal'], NaN);
  const shares = positive(usDetail.output?.shar);
  const price = positive(usDetail.output?.last);
  const filing = secFiling(finnhubData.source, report);
  return {
    ncav: filing && Number.isFinite(currentAssets) && Number.isFinite(liabilities) && shares && price
      ? ncavRows(currentAssets, liabilities, 'usd', shares, price, 'usd', filing, 1) : null,
    ...ratioRows(price, positive(usDetail.output?.epsx), positive(usDetail.output?.bpsx), 'usd'),
  };
}

export const evidenceResult = (rows: EvidenceRow[] | null) => rows?.at(-1)?.value ?? null;
