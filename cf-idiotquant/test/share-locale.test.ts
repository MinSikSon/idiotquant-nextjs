import assert from 'node:assert/strict';
import test from 'node:test';
import { calculatorSnapshot } from '../lib/share/calculator.ts';
import { analysisTableTab, snapshotGrowthRows, snapshotMoney, snapshotNumber } from '../lib/share/presentation.ts';
import { shareServiceTarget } from '../lib/share/navigation.ts';
import { parseSnapshot, serializeSnapshot } from '../lib/share/snapshot.ts';
import { DEFAULTS, simulate } from '../app/(calculator)/calculator/calc.ts';

test('공유 스냅샷은 공유하는 사람의 언어로 만들어지고 받는 쪽도 같은 표를 찾아 읽는다', () => {
  const result = simulate(DEFAULTS);
  const ko = calculatorSnapshot(DEFAULTS, 'simple', result, 'ko');
  for (const locale of ['en', 'ja'] as const) {
    const snapshot = calculatorSnapshot(DEFAULTS, 'simple', result, locale);
    assert.equal(snapshot.locale, locale);
    assert.ok(!/[가-힣]/.test(JSON.stringify(snapshot)), `${locale} 스냅샷에 한글이 남았다`);
    assert.deepEqual(parseSnapshot(serializeSnapshot(snapshot)).locale, locale);
    const rows = snapshotGrowthRows(snapshot);
    assert.equal(rows.length, result.rows.length);
    // 금액 표기가 달라도 같은 만원 단위로 복원된다(en 은 축약 표기라 근사).
    assert.ok(Math.abs(rows.at(-1)!.value - snapshotGrowthRows(ko).at(-1)!.value) / snapshotGrowthRows(ko).at(-1)!.value < 0.01);
  }
});

test('언어가 다른 금액·배수 표기를 읽는다', () => {
  assert.equal(snapshotMoney('2億6,262万ウォン'), 26262);
  assert.equal(Math.round(snapshotMoney('₩262.62M')!), 26262);
  assert.equal(snapshotMoney('₩50,000'), 5);
  assert.equal(snapshotNumber('1.5x'), 1.5);
  assert.equal(snapshotNumber('2.5倍'), 2.5);
  assert.equal(snapshotNumber('1,000 shares'), 1000);
});

test('분석 표 분류와 안내 제목은 스냅샷 언어를 따른다', () => {
  assert.equal(analysisTableTab({ title: 'Balance sheet · USD', columns: ['Account', '2025'], rows: [] }, 'en'), 'financials');
  assert.equal(analysisTableTab({ title: 'NCAV', columns: ['仮定', '評価価格', '基準価格比'], rows: [] }, 'ja'), 'valuation');
  const snapshot = { version: 1 as const, kind: 'analyze' as const, locale: 'en' as const, title: 'AAPL analysis', createdAt: '2026-10-16T00:00:00Z', sourcePath: '/analyze?ticker=AAPL', summary: [], tables: [], notes: [] };
  assert.ok(shareServiceTarget(snapshot).title.includes('AAPL'));
  assert.ok(!shareServiceTarget(snapshot).title.includes('analysis'));
});
