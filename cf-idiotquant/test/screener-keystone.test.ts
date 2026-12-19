import assert from 'node:assert/strict';
import test from 'node:test';
import {
    DISCOVERY_SKILLS, PROGRESSION_RECIPE, canTakeKeystone, discoveryCode, keystoneLocks, rankDiscovery, rankShift, readDiscoveryCode, withDiscoveryBuild, withKeystone,
} from '@/app/(screener)/screener/discovery';

const rows = [
    { ticker: 'top', name: '천장', w52_hgpr: 100, w52_lwpr: 50, last_price: 98, pbr: 0.5, market_cap: 900 },
    { ticker: 'mid', name: '중간', w52_hgpr: 100, w52_lwpr: 50, last_price: 75, pbr: 0.8, market_cap: 800 },
    { ticker: 'low', name: '바닥', w52_hgpr: 100, w52_lwpr: 50, last_price: 51, pbr: 0.9, market_cap: 700 },
];
const pbr = withDiscoveryBuild(PROGRESSION_RECIPE, { ...PROGRESSION_RECIPE.build, pbr: 1 });
const contrarian = withKeystone(pbr, 'contrarian');
const skill = (id: string) => DISCOVERY_SKILLS.find(entry => entry.id === id)!;

test('역발상 키스톤은 공유 코드에 실리고 예전 코드는 키스톤 없이 읽힌다', () => {
    assert.equal(readDiscoveryCode(discoveryCode('KR', contrarian))?.recipe.keystone, 'contrarian');
    assert.equal(readDiscoveryCode(discoveryCode('KR', pbr))?.recipe.keystone, undefined);
});

test('역발상은 52주 바닥에 가까운 종목을 위로 올린다', () => {
    assert.deepEqual(rankDiscovery(rows, pbr)!.map(entry => entry.row.ticker), ['top', 'mid', 'low']);
    assert.deepEqual(rankDiscovery(rows, contrarian)!.map(entry => entry.row.ticker), ['low', 'mid', 'top']);
});

test('역발상은 수익 트리를 잠그고, 수익 트리에 포인트가 있으면 고를 수 없다', () => {
    assert.equal(keystoneLocks(contrarian, skill('profit')), true);
    assert.equal(keystoneLocks(contrarian, skill('pbr')), false);
    assert.equal(canTakeKeystone(pbr), true);
    const profit = withDiscoveryBuild(pbr, { ...pbr.build, profit: 1 });
    assert.equal(canTakeKeystone(profit), false);
    assert.equal(readDiscoveryCode(discoveryCode('KR', { ...profit, keystone: 'contrarian' })), null);
});

test('빌드를 바꿔도 키스톤은 유지되고, 빼면 사라진다', () => {
    assert.equal(withDiscoveryBuild(contrarian, { ...contrarian.build, pbr: 2 }).keystone, 'contrarian');
    assert.equal(withKeystone(contrarian, undefined).keystone, undefined);
});

test('순위 변화는 새 순위마다 이전 순위를 알려 준다', () => {
    const shift = rankShift(rows, 'KR', pbr, contrarian, 2);
    assert.deepEqual(shift.map(entry => [entry.row.ticker, entry.was]), [['low', 3], ['mid', 2]]);
});
