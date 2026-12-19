import assert from 'node:assert/strict';
import test from 'node:test';
import { EMPTY_RECIPE, droppedByDiscovery, type DiscoveryRecipe } from '@/app/(screener)/screener/discovery';

const rows = [
    { ticker: 'small', pbr: 1.5, market_cap: 100 },
    { ticker: 'big', pbr: 2.4, market_cap: 900 },
    { ticker: 'mid', pbr: 1.3, market_cap: 500 },
    { ticker: 'kept', pbr: 0.6, market_cap: 800 },
    { ticker: 'tiny', pbr: 3, market_cap: 50 },
];
const withPbr = (pbr: number): DiscoveryRecipe => ({ ...EMPTY_RECIPE, build: { ...EMPTY_RECIPE.build, pbr } });

test('조건을 높이면 빠지는 종목 수와 시가총액이 큰 종목부터 알려 준다', () => {
    const dropped = droppedByDiscovery(rows, 'KR', withPbr(0), withPbr(1), 3);
    assert.equal(dropped.count, 4);
    assert.deepEqual(dropped.top.map(row => row.ticker), ['big', 'mid', 'small']);
});

test('조건이 그대로면 빠지는 종목이 없다', () => {
    assert.deepEqual(droppedByDiscovery(rows, 'KR', withPbr(1), withPbr(1), 3), { count: 0, top: [] });
});
