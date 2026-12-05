import { test } from 'node:test';
import assert from 'node:assert/strict';

import { dartFilingUrl, evidenceResult, krVerdictEvidence } from '@/lib/research/verdictEvidence';

const balance = { stac_yymm: '202609', endDate: '2026-09-30', filedDate: '2026-11-14', cras: '31700', total_lblt: '11200', rcept_no: '20261114000123', fs_div: 'CFS', source: 'opendart' };
const source = (patch: Partial<typeof balance> = {}) => ({
  kiBS: { output: [{ ...balance, stac_yymm: '202606', endDate: '2026-06-30', cras: '1', rcept_no: '20260814000001' }, { ...balance, ...patch }] },
  kiChart: { output1: { lstn_stcn: '60000000', stck_prpr: '53400' } },
  kiPrice: { output: { stck_prpr: '53400', eps: '5225', bps: '63333' } },
});

test('NCAV 배수는 최신 분기 유동자산·부채총계·상장주식수·현재가를 차례로 보여주고 그 결과로 끝난다', () => {
  const rows = krVerdictEvidence(source()).ncav!;
  assert.deepEqual(rows.map(row => [row.key, row.op ?? '', row.total ?? false]), [
    ['currentAssets', '', false], ['totalLiabilities', '−', false], ['listedShares', '÷', false],
    ['ncavPerShare', '', true], ['price', '÷', false], ['result', '', true],
  ]);
  assert.equal(Math.round(rows[3].value), 34167);
  assert.equal(evidenceResult(rows)!.toFixed(2), '0.64');
});

test('OpenDART 행에만 공시 원문 정보를 붙인다', () => {
  const [assets] = krVerdictEvidence(source()).ncav!;
  assert.deepEqual(assets.filing, { receipt: '20261114000123', endDate: '2026-09-30', consolidated: true });
  assert.equal(dartFilingUrl(assets.filing!.receipt), 'https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20261114000123');
  assert.equal(krVerdictEvidence(source({ source: 'kis' })).ncav![0].filing, undefined);
});

test('PBR·PER·ROE는 화면의 현재가·EPS·BPS로 계산한 값을 판정 값으로 쓴다', () => {
  const evidence = krVerdictEvidence(source());
  assert.equal(evidenceResult(evidence.pbr)!.toFixed(2), '0.84');
  assert.equal(evidenceResult(evidence.per)!.toFixed(1), '10.2');
  assert.equal(evidenceResult(evidence.roe)!.toFixed(1), '8.3');
});

test('입력값이 없거나 0 이하이면 근거를 만들지 않는다', () => {
  const missing = { ...source(), kiChart: { output1: { lstn_stcn: '0', stck_prpr: '53400' } }, kiPrice: { output: { stck_prpr: '53400', eps: '-10', bps: '' } } };
  const evidence = krVerdictEvidence(missing);
  assert.equal(evidence.ncav, null);
  assert.equal(evidence.pbr, null);
  assert.equal(evidence.per, null);
  assert.equal(evidence.roe, null);
});
