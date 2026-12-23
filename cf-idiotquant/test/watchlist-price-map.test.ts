import assert from 'node:assert/strict';
import test from 'node:test';
import { axisPosition, exceedsAxis, scanDateRange, signedPercent, watchPriceMap } from '../lib/features/stockLikes/priceMap.ts';
import type { LikedStockItem } from '../lib/features/stockLikes/stockLikesSlice.tsx';

const stock = (ticker: string, patch: Partial<LikedStockItem> = {}): LikedStockItem => ({
    ticker, stock_name: ticker, is_us: 0, added_at: 1, strategies: [], ncav_ratio: 0.5, per: null, pbr: null, eps: 15, bps: 120, roe: null,
    last_price: 100, market_cap: null, scan_date: '20261222', current_assets: null, total_liabilities: null, net_income: 1, ...patch,
});
const names = (stocks: { item: LikedStockItem }[]) => stocks.map(({ item }) => item.ticker);

test('적정가 중간값이 기준가보다 높은 종목부터 차이가 큰 순서로 나눈다', () => {
    const map = watchPriceMap([
        stock('비쌈', { eps: 5, bps: 80 }), stock('조금 쌈'), stock('많이 쌈', { bps: 300, eps: 25 }), stock('더 비쌈', { eps: 2, bps: 30 }),
    ]);
    assert.deepEqual(names(map.cheap), ['많이 쌈', '조금 쌈']);
    assert.deepEqual(names(map.expensive), ['비쌈', '더 비쌈']);
    assert.deepEqual(map.cheap[1].valuation, { price: 100, target: 120, gap: (120 / 100 - 1) * 100, low: -50, high: 50 });
});

test('계산할 수 있는 모형이 둘이면 두 적정가의 가운데를 쓴다', () => {
    const [mapped] = watchPriceMap([stock('적자', { eps: -3, bps: 70 })]).expensive;
    assert.equal(mapped.valuation.target, 60);
});

test('전략을 고르면 그 전략의 적정가로 나누고 순서를 매기며 범위는 모든 전략을 담는다', () => {
    const stocks = [stock('이익이 쌈', { eps: 20, bps: 40 }), stock('장부가 쌈', { eps: 5, bps: 200 }), stock('적자', { eps: -3, bps: 110 })];
    const earnings = watchPriceMap(stocks, 'PER');
    assert.deepEqual([earnings.cheap, earnings.expensive, earnings.unvalued].map(names), [['이익이 쌈'], ['장부가 쌈'], ['적자']]);
    assert.deepEqual(earnings.cheap[0].valuation, { price: 100, target: 200, gap: 100, low: -60, high: 100 });
    const book = watchPriceMap(stocks, 'PBR');
    assert.deepEqual([book.cheap, book.expensive, book.unvalued].map(names), [['장부가 쌈', '적자'], ['이익이 쌈'], []]);
    assert.deepEqual(names(watchPriceMap(stocks, 'NCAV').expensive), ['이익이 쌈', '장부가 쌈', '적자']);
});

test('기준가와 적정가 중간값이 같으면 싼 종목으로 보지 않는다', () => {
    const map = watchPriceMap([stock('같음', { eps: 10, bps: 150 })]);
    assert.deepEqual(names(map.expensive), ['같음']);
});

test('스캔·주가·재무가 없는 종목도 목록에서 빠지지 않는다', () => {
    const map = watchPriceMap([
        stock('스캔 없음', { scan_date: null }), stock('주가 없음', { last_price: null }), stock('재무 없음', { ncav_ratio: null, eps: null, bps: null }),
    ]);
    assert.deepEqual(names(map.unvalued), ['스캔 없음', '주가 없음', '재무 없음']);
    assert.equal(map.cheap.length + map.expensive.length, 0);
});

test('축을 벗어난 적정가는 끝에 붙이고 넘침을 알린다', () => {
    assert.equal(axisPosition(-100), 0);
    assert.equal(axisPosition(0), 40);
    assert.equal(axisPosition(150), 100);
    assert.equal(axisPosition(900), 100);
    assert.equal(exceedsAxis(150), false);
    assert.equal(exceedsAxis(151), true);
});

test('차이율은 부호를 붙이고 0으로 반올림되면 부호를 뺀다', () => {
    assert.deepEqual([92.8, -32.7, -0.4, 0.4].map(signedPercent), ['+93%', '−33%', '0%', '0%']);
});

test('시장마다 스캔 날짜가 다르면 범위를 알린다', () => {
    assert.deepEqual(scanDateRange([{ scan_date: '2026-12-22' }, { scan_date: '20261221' }, { scan_date: null }]), { from: '20261221', to: '20261222' });
    assert.equal(scanDateRange([{ scan_date: null }]), null);
});
