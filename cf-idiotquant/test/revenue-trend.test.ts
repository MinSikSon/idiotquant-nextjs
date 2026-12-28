import { test } from 'node:test';
import assert from 'node:assert/strict';

import { revenueTrend } from '@/lib/research/revenueTrend';
import type { BarModel } from '@/app/(search)/search/components/financialBarsData';

const model = (values: (number | null)[]): BarModel => ({
  title: '손익계산서',
  periods: ['2025.12', '2024.12', '2023.12', '2022.12', '2021.12'],
  groups: [{ labelEn: '수익', tone: 'indigo', items: [{ label: '매출액', tone: 'indigo', values }] }],
  stacks: [],
});

test('최근 매출과 가장 오래된 기간 대비 증감, 과거→최근 추이를 낸다', () => {
  const trend = revenueTrend(model([126, 120, 110, null, 100]));
  assert.deepEqual(trend, { latest: 126, latestPeriod: '2025.12', cumulative: null, since: '2021.12', pct: 26, series: [100, 110, 120, 126] });
});

test('오래된 쪽이 비면 값이 있는 가장 오래된 기간을 기준으로 삼는다', () => {
  const trend = revenueTrend(model([150, 100, null, null, null]));
  assert.equal(trend?.since, '2024.12');
  assert.equal(trend?.pct, 50);
});

test('매출이 하나뿐이면 증감 없이 최근 값만 낸다', () => {
  const trend = revenueTrend(model([80, null, null, null, null]));
  assert.equal(trend?.latest, 80);
  assert.equal(trend?.pct, null);
});

test('가장 최근에 값이 있는 미국 공시의 매출과 누적 기간을 함께 반환한다', () => {
  const report = {
    ...model([null, 60_635_000, 61_000_000]),
    periods: ['2026-12-31 · 연간', '2026-09-30 · 분기 공시', '2025-09-30 · 분기 공시'],
  };
  const trend = revenueTrend(report, [
    { form: '10-K', startDate: '2026-01-01', endDate: '2026-12-31' },
    { form: '10-Q', startDate: '2026-01-01 00:00:00', endDate: '2026-09-30 00:00:00' },
  ]);
  assert.equal(trend?.latest, 60_635_000);
  assert.equal(trend?.latestPeriod, '2026-09-30 · 분기 공시');
  assert.deepEqual(trend?.cumulative, { date: '2026-09-30', from: 1, to: 9 });
  assert.equal(trend?.since, '2025-09-30');
});

test('매출이 없으면 요약하지 않는다', () => {
  assert.equal(revenueTrend(model([null, null])), null);
  assert.equal(revenueTrend(null), null);
});
