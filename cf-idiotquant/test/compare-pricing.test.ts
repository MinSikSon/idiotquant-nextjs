import assert from 'node:assert/strict';
import test from 'node:test';
import { comparisonPrices, historicalMarketCap, secShareCounts, usHistoricalMarketCap } from '../lib/features/compare/pricing.ts';
import { calculatePriceReturns } from '../app/(compare)/compare/priceReturns.ts';

test('미국 종목에 환산가가 없어도 종가로 변화율을 비교한다', () => {
  const dates = ['2024-10-29', '2026-10-29'];
  const stock = { prices: {
    [dates[0]]: { price: 100, priceDate: '20241029' },
    [dates[1]]: { price: 300, priceDate: '20261029' },
  } };
  const comparison = comparisonPrices(stock, dates);
  assert.equal(comparison.closing, true);
  const returns = calculatePriceReturns(dates.map(date => ({
    id: date, ticker: 'NET', market: 'US', price: comparison.prices[date], priceDate: stock.prices[date].priceDate,
  })));
  assert.equal(returns.get(dates[1])?.percent, 200);
});

test('일부 환산가가 없어도 환산가와 종가를 섞지 않는다', () => {
  const stock = { prices: {
    '2026-10-01': { price: 100, marketCap: 500 }, '2026-10-02': { price: 150 },
  } };
  assert.deepEqual(comparisonPrices(stock, ['2026-10-01', '2026-10-02']), {
    closing: true, prices: { '2026-10-01': 100, '2026-10-02': 150 },
  });
  assert.deepEqual(comparisonPrices(stock, ['2026-10-01']), {
    closing: false, prices: { '2026-10-01': 100 },
  });
});

test('가격 없음·조회 중·잘못된 종가는 비교와 기준 선택에서 제외한다', () => {
  const stock = { prices: {
    valid: { price: 100, marketCap: 500 }, loading: { price: 200, loading: true },
    missing: {}, zero: { price: 0 }, negative: { price: -1 }, infinite: { price: Infinity },
  } };
  const dates = [...Object.keys(stock.prices), 'absent'];
  const comparison = comparisonPrices(stock, dates);
  assert.equal(comparison.closing, false);
  assert.equal(comparison.prices.valid, 100);
  for (const date of dates.filter(date => date !== 'valid')) assert.equal(comparison.prices[date], undefined);
});

test('각 날짜 시총을 가장 최근 날짜의 상장주식 수로 나눈다', () => {
  // 3대1 분할 뒤 증자로 주식 수가 300주에서 330주로 늘었다.
  const stock = { prices: {
    '2026-10-02': { price: 50, marketCap: 50 * 330 },
    '2026-10-01': { price: 120, marketCap: 120 * 100 },
  } };
  const { closing, prices } = comparisonPrices(stock, ['2026-10-01', '2026-10-02']);
  assert.equal(closing, false);
  assert.equal(prices['2026-10-02'], 50);
  assert.ok(Math.abs(prices['2026-10-01']! - 120 * 100 / 330) < 1e-9);
});

test('실제 거래일의 시총만 사용하고 국내 억원을 원으로 변환한다', () => {
  const history = { success: true, data: [
    { scan_date: '2026-10-08', market_cap: 10 }, { scan_date: '2026-10-09', market_cap: 12 },
  ] };
  assert.equal(historicalMarketCap(history, 'KR', '20261009'), 1_200_000_000);
  // 미국 수집일은 한국 날짜이므로 같은 날짜의 미국 거래일로 취급하지 않는다.
  assert.equal(historicalMarketCap(history, 'US', '20261009'), undefined);
  assert.equal(historicalMarketCap(history, 'KR', '20261010'), undefined);
  assert.equal(historicalMarketCap({ ...history, success: false }, 'KR', '20261009'), undefined);
});

test('시총이 없거나 잘못된 날짜가 있으면 모든 날짜를 종가로 비교한다', () => {
  for (const cap of [undefined, 0, -1, Infinity, NaN]) {
    const stock = { prices: { '2026-10-01': { price: 100, marketCap: 1000 }, '2026-10-02': { price: 120, marketCap: cap } } };
    assert.deepEqual(comparisonPrices(stock, ['2026-10-01', '2026-10-02']), {
      closing: true, prices: { '2026-10-01': 100, '2026-10-02': 120 },
    });
  }
});

for (const [name, beforePrice, beforeShares, currentShares] of [
  ['10대1 분할', 1000, 100, 1000],
  ['10대1 병합', 10, 100, 10],
] as const) {
  test(`${name}: 저장 시총이 없으면 당시 원가격과 당시 상장주식수로 역산한다`, () => {
    const history = { success: true, data: [{
      scan_date: '2026-10-01', market_cap: null, last_price: String(beforePrice), lstn_stcn: String(beforeShares),
    }] };
    const cap = historicalMarketCap(history, 'KR', '20261001');
    assert.equal(cap, beforePrice * beforeShares);
    const stock = { prices: { '2026-10-01': { price: 999, marketCap: cap }, '2026-10-02': { price: 100, marketCap: currentShares * 100 } } };
    assert.equal(comparisonPrices(stock, ['2026-10-01', '2026-10-02']).prices['2026-10-01'], 100);
    assert.equal(historicalMarketCap(history, 'KR', '20261002'), undefined);
  });
}

test('저장된 시총을 우선하고 역산은 유효한 당시 가격·주식수가 모두 있을 때만 한다', () => {
  const history = (row: object) => ({ success: true, data: [{ scan_date: '20261001', ...row }] });
  assert.equal(historicalMarketCap(history({ market_cap: 10, last_price: 1, lstn_stcn: 1 }), 'KR', '20261001'), 1_000_000_000);
  for (const row of [
    { last_price: 100 }, { lstn_stcn: 100 },
    { last_price: 100, lstn_stcn: 0 }, { last_price: 100, lstn_stcn: 1.5 },
    { last_price: 0, lstn_stcn: 100 }, { last_price: Infinity, lstn_stcn: 100 },
    { last_price: Number.MAX_VALUE, lstn_stcn: 2 },
  ]) {
    assert.equal(historicalMarketCap(history(row), 'KR', '20261001'), undefined);
  }
});

const usDaily = (rows: [string, number][]) => ({ rt_cd: '0', output2: rows.map(([xymd, clos]) => ({ xymd, clos: String(clos) })) });

test('미국 종목은 공시 기준일 이후 분할이 없으면 당시 종가 × 공시 주식 수로 시총을 만든다', () => {
  const raw = usDaily([['20170801', 340], ['20170804', 350], ['20170807', 355.17]]);
  const adjusted = usDaily([['20170801', 340 / 15], ['20170804', 350 / 15], ['20170807', 355.17 / 15]]);
  const counts = [{ date: '2017-04-28', shares: 164000000 }, { date: '2017-08-01', shares: 168045000 }, { date: '2017-10-27', shares: 169000000 }];
  assert.equal(usHistoricalMarketCap(raw, adjusted, counts, '20170807'), 355.17 * 168045000);
  // 공시 기준일이 시세 범위보다 앞서면 분할 여부를 확인할 수 없다.
  assert.equal(usHistoricalMarketCap(raw, adjusted, counts.slice(0, 1), '20170807'), undefined);
  assert.equal(usHistoricalMarketCap(raw, adjusted, [], '20170807'), undefined);
  assert.equal(usHistoricalMarketCap(raw, undefined, counts, '20170807'), undefined);
});

test('미국 종목은 공시 기준일과 가격일 사이에 분할이 있으면 시총을 만들지 않는다', () => {
  // 2022-08-25 3대1 분할. 공시 주식 수는 분할 전 기준이다.
  const raw = usDaily([['20220819', 890], ['20220824', 891], ['20220825', 296], ['20220826', 288]]);
  const adjusted = usDaily([['20220819', 890 / 3], ['20220824', 891 / 3], ['20220825', 296], ['20220826', 288]]);
  const counts = [{ date: '2022-07-15', shares: 1000 }, { date: '2022-08-20', shares: 1040 }];
  assert.equal(usHistoricalMarketCap(raw, adjusted, counts, '20220826'), undefined);
  assert.equal(usHistoricalMarketCap(raw, adjusted, counts, '20220824'), 891 * 1040);
});

test('SEC 주식 수 응답에서 날짜와 양의 정수 주식 수만 받는다', () => {
  assert.deepEqual(secShareCounts({ data: [
    { date: '2017-07-28', shares: 168045000 }, { date: '20170728', shares: 1 }, { date: '2017-07-29', shares: 1.5 }, { date: '2017-07-30', shares: 0 },
  ] }), [{ date: '2017-07-28', shares: 168045000 }]);
  assert.deepEqual(secShareCounts({ error: 'x' }), []);
});
