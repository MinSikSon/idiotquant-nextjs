import { test } from 'node:test';
import assert from 'node:assert/strict';

import { priceFairTrend } from '@/lib/research/priceFairTrend';

const snapshot = (price: number, targets: (number | null)[]) => ({
  date: '2025-01-01', name: '예시', price,
  models: targets.map((targetPrice, index) => ({ label: `M${index}`, basis: '', targetPrice, gapPercent: null })),
});

test('분기 적정가는 계산된 모형의 가운데값이고, 마지막 분기는 지금 값으로 바꾼다', () => {
  const { points } = priceFairTrend([
    { end: '2025-03-31', snapshot: snapshot(100, [90, 150, null, -5, 120]) },
    { end: '2025-06-30' },
    { end: '2025-09-30', snapshot: snapshot(110, [130]) },
  ], { price: 115, fair: 140 });
  assert.deepEqual(points, [
    { end: '2025-03-31', price: 100, fair: 120 },
    { end: '2025-06-30', price: null, fair: null },
    { end: '2025-09-30', price: 115, fair: 140 },
  ]);
});

test('주가와 적정가가 모두 있는 분기만 세어 제목을 고른다', () => {
  const quarters = [
    { end: '2025-03-31', snapshot: snapshot(100, [120]) },
    { end: '2025-06-30', snapshot: snapshot(100, []) },
    { end: '2025-09-30', snapshot: snapshot(100, [120]) },
  ];
  assert.deepEqual(
    (({ compared, below, headline }) => ({ compared, below, headline }))(priceFairTrend(quarters, { price: 100, fair: 130 })),
    { compared: 2, below: 2, headline: 'allBelow' });
  assert.equal(priceFairTrend(quarters, { price: 100, fair: 80 }).headline, 'mixed');
  assert.equal(priceFairTrend(quarters.map(item => ({ ...item, snapshot: snapshot(200, [120]) })), { price: 200, fair: 80 }).headline, 'allAbove');
});
