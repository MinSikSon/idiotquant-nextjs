import { test } from 'node:test';
import assert from 'node:assert/strict';

import { assumedConclusion, defaultAssumptions } from '@/lib/research/assumedValuation';
import { analysisConclusion } from '@/lib/research/analysisConclusion';
import { valuationModels } from '@/lib/utils/valuationModels';
import { valuationSummary } from '@/lib/utils/valuationSummary';

const kr = {
  kiBS: { output: [{ stac_yymm: '202512', total_cptl: '5000', cras: '4000', lblt: '2500' }] },
  kiIS: { output: [{ stac_yymm: '202512', thtr_ntin: '600' }] },
  kiCF: { output: [{ bspl_cclo: '450' }] },
  kiChart: { output1: { lstn_stcn: '10000000', stck_prpr: '53400' } },
};
const base = (data: any, isUs: boolean, price: number) => analysisConclusion(valuationSummary(valuationModels(data, isUs)), price);

test('기본 가정으로 다시 계산하면 결론 카드와 같은 적정가가 나온다', () => {
  const { conclusion, targets } = assumedConclusion(kr, false, 53400, defaultAssumptions(false));
  const summary = valuationSummary(valuationModels(kr, false));
  assert.equal(targets.SRIM, summary.find(model => model.type === 'SRIM')!.targetPrice);
  assert.equal(targets.DCF, summary.find(model => model.type === 'DCF')!.targetPrice);
  assert.deepEqual(conclusion, base(kr, false, 53400));
});

test('요구수익률을 낮추면 S-RIM 적정가가 오르고, 할인율을 낮추면 DCF 적정가가 오른다', () => {
  const start = assumedConclusion(kr, false, 53400, defaultAssumptions(false)).targets;
  const moved = assumedConclusion(kr, false, 53400, { ke: 6, wacc: 8, growth: 1.5 }).targets;
  assert.ok(moved.SRIM! > start.SRIM!);
  assert.ok(moved.DCF! > start.DCF!);
});

test('재무 자료가 없는 모형은 다시 계산하지 않는다', () => {
  const { targets } = assumedConclusion({ kiBS: kr.kiBS, kiChart: kr.kiChart }, false, 53400, defaultAssumptions(false));
  assert.deepEqual(targets, { SRIM: null, DCF: null });
});
