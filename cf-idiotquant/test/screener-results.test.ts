import assert from 'node:assert/strict';
import test from 'node:test';
import { resultGroups, resultStock } from '../app/(screener)/screener/resultStocks.ts';

const row = (ticker: string, patch = {}) => ({ ticker, name: ticker, last_price: '100', eps: 15, bps: 120, ncav_ratio: 0.5, net_income: 1, scan_date: '20261222', ...patch });
const stocks = [
    row('1위 비쌈', { eps: 5, bps: 80 }), row('2위 조금 쌈'), row('3위 계산 불가', { eps: null, bps: null, ncav_ratio: null }), row('4위 많이 쌈', { eps: 25, bps: 300 }),
].map(item => resultStock(item, false, null));
const view = (order: 'rank' | 'cheap', limit: number) => resultGroups(stocks, order, 'median', limit)
    .map(({ key, total, stocks }) => [key, total, stocks.map(({ item }) => item.ticker)]);

test('순위순은 빌드 순위 그대로 한 묶음으로 보여 준다', () => {
    assert.deepEqual(view('rank', 10), [['ranked', 4, ['1위 비쌈', '2위 조금 쌈', '3위 계산 불가', '4위 많이 쌈']]]);
});

test('싼 순은 순위가 아니라 적정가와의 차이로 나누고 줄 세운다', () => {
    assert.deepEqual(view('cheap', 10), [['cheap', 2, ['4위 많이 쌈', '2위 조금 쌈']], ['expensive', 1, ['1위 비쌈']], ['unvalued', 1, ['3위 계산 불가']]]);
});

test('일부만 보여 줄 때도 묶음의 종목 수는 전체를 센다', () => {
    assert.deepEqual(view('cheap', 1), [['cheap', 2, ['4위 많이 쌈']], ['expensive', 1, []], ['unvalued', 1, []]]);
    assert.deepEqual(view('rank', 3)[0].slice(0, 2), ['ranked', 4]);
});

test('종목에 스캔 날짜가 없으면 스캔 전체의 날짜로 적정가를 계산한다', () => {
    const [group] = resultGroups([resultStock(row('AAA', { scan_date: undefined }), true, '20261222')], 'rank', 'median', 1);
    assert.equal(group.stocks[0].item.is_us, 1);
    assert.equal(group.stocks[0].valuation?.price, 100);
});
