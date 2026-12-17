import { periodDelta, type BarModel } from '@/app/(search)/search/components/financialBarsData';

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
