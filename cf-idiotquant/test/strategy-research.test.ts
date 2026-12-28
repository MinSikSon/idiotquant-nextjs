import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeBars, technicalSummary } from '../lib/research/technical.ts';

const near = (value: number, expected: number) => assert.ok(Math.abs(value - expected) < 1e-7, `${value} != ${expected}`);

test('기술적 지표는 오래된 시세부터 정렬하며 누락 가격을 0으로 만들지 않는다', () => {
    const bars = normalizeBars([{ xymd: '20260102', clos: '20', tvol: '0' }, { xymd: '20260101', clos: '10', tvol: '100' }, { xymd: '20260103', clos: '' }], 'US');
    assert.deepEqual(bars.map(b => b.close), [10, 20]); assert.equal(bars[1].volume, 0);
    assert.equal(technicalSummary(bars).sma20, null); assert.equal(technicalSummary(bars).rsi14, null);
});

test('이동평균·20기간 변화율·이전 거래량 평균은 현재 데이터를 중복 포함하지 않는다', () => {
    const bars = Array.from({ length: 21 }, (_, i) => ({ date: String(i), close: 100 + i, volume: i === 20 ? 200 : 100 }));
    const result = technicalSummary(bars);
    near(result.sma20!, 110.5); near(result.momentum20!, 20); near(result.volumeRatio!, 2);
    assert.equal(result.sma60, null); assert.equal(result.rsi14, 100);
});

test('RSI는 Wilder 초기 평균과 후속 평활을 사용하며 횡보·하락도 계산한다', () => {
    const prices = [44.34, 44.09, 44.15, 43.61, 44.33, 44.83, 45.10, 45.42, 45.84, 46.08, 45.89, 46.03, 45.61, 46.28, 46.28, 46.00];
    const bars = prices.map((close, i) => ({ date: String(i), close }));
    near(technicalSummary(bars.slice(0, 15)).rsi14!, 70.46413502109705);
    near(technicalSummary(bars).rsi14!, 66.24961855355505);
    assert.equal(technicalSummary(Array.from({ length: 20 }, (_, i) => ({ date: String(i), close: 100 }))).rsi14, 50);
    assert.equal(technicalSummary(Array.from({ length: 20 }, (_, i) => ({ date: String(i), close: 100 - i }))).rsi14, 0);
});
