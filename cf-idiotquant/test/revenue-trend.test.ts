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
  assert.deepEqual(trend, { latest: 126, since: '2021.12', pct: 26, series: [100, 110, 120, 126] });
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

test('매출이 없으면 요약하지 않는다', () => {
  assert.equal(revenueTrend(model([null, null])), null);
  assert.equal(revenueTrend(null), null);
});
