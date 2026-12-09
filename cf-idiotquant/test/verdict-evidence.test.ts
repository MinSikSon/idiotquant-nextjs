import { test } from 'node:test';
import assert from 'node:assert/strict';

import { evidenceResult, krVerdictEvidence, secFiling, usVerdictEvidence } from '@/lib/research/verdictEvidence';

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
  assert.deepEqual(assets.filing, { source: 'opendart', url: 'https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20261114000123', endDate: '2026-09-30', consolidated: true });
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

const secReport = (patch: Record<string, unknown> = {}) => ({
  endDate: '2026-09-27', filedDate: '2026-10-31', form: '10-K',
  sourceUrl: 'https://www.sec.gov/Archives/edgar/data/320193/000032019326000105/0000320193-26-000105-index.html',
  report: { bs: [{ concept: 'AssetsCurrent', value: '150000000000' }, { concept: 'us-gaap_Liabilities', value: '120000000000' }], ic: [], cf: [] },
  ...patch,
});
const usSource = (source: 'sec' | 'finnhub') => ({
  finnhubData: { source, data: [secReport({ endDate: '2025-09-27', sourceUrl: undefined }), secReport()] as never },
  usDetail: { output: { last: '25', shar: '1000000000', epsx: '5', bpsx: '20' } },
});

test('SEC로 받은 미국 재무는 NCAV 근거와 EDGAR 원문을 보여준다', () => {
  const rows = usVerdictEvidence(usSource('sec')).ncav!;
  assert.equal(rows[3].value, 30);
  assert.equal(evidenceResult(rows), 1.2);
  assert.deepEqual(rows[0].filing, { source: 'sec', url: secReport().sourceUrl, endDate: '2026-09-27', form: '10-K' });
});

test('달러 환산값을 쓴 위안화 공시는 원래 통화를 근거에 밝히고, 달러 공시는 밝히지 않는다', () => {
  const report = secReport({ reportingCurrency: 'CNY' });
  const rows = usVerdictEvidence({ ...usSource('sec'), finnhubData: { source: 'sec', data: [report] as never } }).ncav!;
  assert.equal(rows[0].filing?.source === 'sec' && rows[0].filing.reportingCurrency, 'CNY');
  assert.deepEqual(secFiling('sec', secReport({ reportingCurrency: 'USD' })),
    { source: 'sec', url: secReport().sourceUrl, endDate: '2026-09-27', form: '10-K' });
});

test('Finnhub로 받은 미국 재무는 NCAV 근거를 만들지 않고 시세 기반 배수만 계산한다', () => {
  const evidence = usVerdictEvidence(usSource('finnhub'));
  assert.equal(evidence.ncav, null);
  assert.equal(evidenceResult(evidence.pbr), 1.25);
  assert.equal(evidenceResult(evidence.roe), 25);
});
