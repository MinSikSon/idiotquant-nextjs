import { periodDelta, type BarModel } from '@/app/(search)/search/components/financialBarsData';

/**
 * 분석 화면의 재무 흐름 위젯이 쓰는 매출 요약. 손익 막대의 첫 항목(매출액)에서
 * 최근 값, 가장 오래된 기간 대비 증감, 추이선용 값(과거 → 최근)을 꺼낸다.
 */
export function revenueTrend(model: BarModel | null) {
  const values = model?.groups[0]?.items[0]?.values ?? [];
  const latest = values.find(value => value !== null);
  if (latest === undefined || latest === null) return null;
  let oldest = values.length - 1;
  while (oldest > 0 && values[oldest] === null) oldest--;
  return {
    latest,
    since: model?.periods[oldest] ?? '',
    pct: periodDelta(values).pct,
    series: values.filter((value): value is number => value !== null).reverse(),
  };
}
