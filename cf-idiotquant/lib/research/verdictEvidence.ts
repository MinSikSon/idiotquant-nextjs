import { latestFirst } from '@/lib/utils/financialPeriods';

export type VerdictCheck = 'ncav' | 'pbr' | 'per' | 'roe';
export type EvidenceKey = 'currentAssets' | 'totalLiabilities' | 'listedShares' | 'ncavPerShare' | 'price' | 'eps' | 'bps' | 'result';

export interface DartFiling { receipt: string; endDate: string; consolidated: boolean }

// 계산식 한 줄. op 는 앞 줄까지의 값에 이 값을 적용하는 연산, total 은 그 연산의 결과 줄이다.
export interface EvidenceRow { key: EvidenceKey; value: number; op?: '−' | '÷'; total?: boolean; filing?: DartFiling }

interface BalanceRow { stac_yymm?: string; endDate?: string; filedDate?: string; cras?: string | number; total_lblt?: string | number; rcept_no?: string; fs_div?: string; source?: string }
interface EvidenceSource {
  kiBS: { output?: BalanceRow[] };
  kiChart: { output1?: { lstn_stcn?: string; stck_prpr?: string } };
  kiPrice: { output?: { stck_prpr?: string; eps?: string; bps?: string } };
}

export const dartFilingUrl = (receipt: string) => `https://dart.fss.or.kr/dsaf001/main.do?rcpNo=${receipt}`;

export function dartFiling(row: BalanceRow | undefined): DartFiling | undefined {
  if (row?.source !== 'opendart' || !/^\d{14}$/.test(row.rcept_no ?? '') || !row.endDate) return undefined;
  return { receipt: row.rcept_no!, endDate: row.endDate, consolidated: row.fs_div === 'CFS' };
}

const positive = (value: unknown) => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
};

// 국내 종목 저평가 기준의 값과, 그 값을 만든 입력값을 함께 만든다. 화면은 이 결과의 마지막 줄을 판정 값으로 쓴다.
export function krVerdictEvidence({ kiBS, kiChart, kiPrice }: EvidenceSource): Record<VerdictCheck, EvidenceRow[] | null> {
  const balance = latestFirst(kiBS.output)[0];
  const filing = dartFiling(balance);
  const currentAssets = Number(balance?.cras);
  const liabilities = Number(balance?.total_lblt);
  const shares = positive(kiChart.output1?.lstn_stcn);
  const chartPrice = positive(kiChart.output1?.stck_prpr);
  const price = positive(kiPrice.output?.stck_prpr);
  const eps = positive(kiPrice.output?.eps);
  const bps = positive(kiPrice.output?.bps);

  const hasBalance = balance?.cras != null && balance?.total_lblt != null && Number.isFinite(currentAssets) && Number.isFinite(liabilities);
  const perShare = hasBalance && shares ? (currentAssets - liabilities) * 100_000_000 / shares : null;

  return {
    ncav: perShare !== null && chartPrice ? [
      { key: 'currentAssets', value: currentAssets, filing },
      { key: 'totalLiabilities', value: liabilities, op: '−', filing },
      { key: 'listedShares', value: shares!, op: '÷' },
      { key: 'ncavPerShare', value: perShare, total: true },
      { key: 'price', value: chartPrice, op: '÷' },
      { key: 'result', value: perShare / chartPrice, total: true },
    ] : null,
    pbr: price && bps ? [
      { key: 'price', value: price },
      { key: 'bps', value: bps, op: '÷' },
      { key: 'result', value: price / bps, total: true },
    ] : null,
    per: price && eps ? [
      { key: 'price', value: price },
      { key: 'eps', value: eps, op: '÷' },
      { key: 'result', value: price / eps, total: true },
    ] : null,
    roe: eps && bps ? [
      { key: 'eps', value: eps },
      { key: 'bps', value: bps, op: '÷' },
      { key: 'result', value: eps / bps * 100, total: true },
    ] : null,
  };
}

export const evidenceResult = (rows: EvidenceRow[] | null) => rows?.at(-1)?.value ?? null;
