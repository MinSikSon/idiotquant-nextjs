import { periodDelta, type BarModel } from '@/app/(search)/search/components/financialBarsData';

import { latestFirst, usReportPeriodLabel } from '@/lib/utils/financialPeriods';

export function revenueTrend(model: BarModel | null, usReports: Parameters<typeof usReportPeriodLabel>[0][] = []) {
  const values = model?.groups[0]?.items[0]?.values ?? [];
  const latestIndex = values.findIndex(value => value !== null);
  const latest = values[latestIndex];
  if (latest == null) return null;
  const latestPeriod = model?.periods[latestIndex] ?? '';
  const report = latestFirst(usReports).find(row => usReportPeriodLabel(row) === latestPeriod);
  const start = report?.startDate?.slice(0, 10) ?? '';
  const end = report?.endDate?.slice(0, 10) ?? '';
  const cumulative = !latestPeriod.endsWith(' · 연간') && start.slice(0, 4) === end.slice(0, 4)
    && Date.parse(end) - Date.parse(start) >= 120 * 86400000
    ? { date: end, from: Number(start.slice(5, 7)), to: Number(end.slice(5, 7)) }
    : null;
  let oldest = values.length - 1;
  while (oldest > 0 && values[oldest] === null) oldest--;
  return {
    latest,
    latestPeriod,
    cumulative,
    since: model?.periods[oldest]?.split(' · ')[0].split(' ~ ').at(-1) ?? '',
    pct: periodDelta(values).pct,
    series: values.filter((value): value is number => value !== null).reverse(),
  };
}
