import { test } from 'node:test';
import assert from 'node:assert/strict';

import { analysisConclusion } from '@/lib/research/analysisConclusion';

const models = (targets: Record<string, number | null>) => Object.entries(targets).map(([type, targetPrice]) => ({ type, targetPrice }));

test('이익 모형은 현재가보다 높고 자산 모형은 낮으면 "이익으로는 싸다"는 결론을 낸다', () => {
  const result = analysisConclusion(models({ NCAV: 34200, PBR: 38000, SRIM: 66000, DCF: 74800, PER: 71200 }), 53400)!;
  assert.equal(result.stance, 'earningCheap');
  assert.equal(result.median, 66000);
  assert.equal(result.low, 34200);
  assert.equal(result.high, 74800);
  assert.equal(result.upside.toFixed(1), '23.6');
  assert.deepEqual(result.above.map(model => model.type), ['SRIM', 'PER', 'DCF']);
  assert.deepEqual(result.below.map(model => model.type), ['PBR', 'NCAV']);
});

test('네 가지 결론을 자산·이익 모형의 가운데값으로 가른다', () => {
  assert.equal(analysisConclusion(models({ NCAV: 120, SRIM: 130 }), 100)!.stance, 'bothCheap');
  assert.equal(analysisConclusion(models({ NCAV: 120, SRIM: 80 }), 100)!.stance, 'assetCheap');
  assert.equal(analysisConclusion(models({ NCAV: 70, SRIM: 80 }), 100)!.stance, 'bothExpensive');
});

test('한쪽 모형만 있으면 그쪽 가운데값만으로 결론을 낸다', () => {
  assert.equal(analysisConclusion(models({ SRIM: 120, DCF: 90, PER: 110 }), 100)!.stance, 'earningOnlyCheap');
  assert.equal(analysisConclusion(models({ DCF: 40, PER: 70, SRIM: 50, PEG: 80 }), 100)!.stance, 'earningOnlyExpensive');
  assert.equal(analysisConclusion(models({ NCAV: 120, PBR: 130 }), 100)!.stance, 'assetOnlyCheap');
  assert.equal(analysisConclusion(models({ NCAV: 60, PBR: 70 }), 100)!.stance, 'assetOnlyExpensive');
});

test('계산된 모형이 둘 미만이거나 현재가가 없으면 결론을 만들지 않는다', () => {
  assert.equal(analysisConclusion(models({ NCAV: -10, PBR: null, SRIM: 120 }), 100), null);
  assert.equal(analysisConclusion(models({ NCAV: 120, SRIM: 130 }), 0), null);
});
