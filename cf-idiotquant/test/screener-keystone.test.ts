import assert from 'node:assert/strict';
import test from 'node:test';
import {
    KEYSTONES, KEYSTONE_IDS, PROGRESSION_RECIPE, discoveryCode, keystoneCost, keystoneState, rankDiscovery, rankSteps, readDiscoveryCode, recipePoints,
    starBlocked, starCost, takeKeystone, takeStar, withStar,
} from '@/app/(screener)/screener/discovery';
import { EMPTY_STAR, STAR_NODES, allocateStar, encodeStar, type StarNodeId } from '@/app/(screener)/screener/starBuild';
import { raceLines, rankMoves } from '@/app/(screener)/screener/rankRace';

const id = (value: string) => value as StarNodeId;
const rows = [
    { ticker: 'top', name: '천장', w52_hgpr: 100, w52_lwpr: 50, last_price: 98, pbr: 0.5, market_cap: 900 },
    { ticker: 'mid', name: '중간', w52_hgpr: 100, w52_lwpr: 50, last_price: 75, pbr: 0.8, market_cap: 800 },
    { ticker: 'low', name: '바닥', w52_hgpr: 100, w52_lwpr: 50, last_price: 51, pbr: 0.9, market_cap: 700 },
];
const pbr = withStar(PROGRESSION_RECIPE, allocateStar(EMPTY_STAR, id('pbr.1'), 99));
const contrarian = takeKeystone(pbr, 'contrarian', 99, 'KR');
const zeros = '0'.repeat(17);

test('키스톤은 자기 기준 별을 잠그지 않는다', () => {
    for (const keystone of KEYSTONE_IDS) {
        const { anchor, locks } = KEYSTONES[keystone];
        assert.ok(!locks.some(condition => anchor.startsWith(`${condition}.`)), keystone);
    }
});

test('어느 키스톤을 점령해도 잠기지 않은 땅은 모두 갈 수 있다', () => {
    for (const country of ['KR', 'US'] as const) for (const keystone of KEYSTONE_IDS) {
        const taken = takeKeystone(PROGRESSION_RECIPE, keystone, 99, country), blocked = starBlocked(taken, country);
        for (const node of STAR_NODES) assert.equal(starCost(taken, node.id, country) === null, blocked.has(node.condition), `${country} ${keystone} ${node.id}`);
    }
});

test('키스톤 비용은 기준 별까지의 길에 1포인트를 더한 값이고, 찍으면 길과 키스톤을 한꺼번에 찍는다', () => {
    assert.equal(keystoneCost(PROGRESSION_RECIPE, 'contrarian', 'KR'), 4);
    assert.equal(keystoneCost(PROGRESSION_RECIPE, 'quality', 'KR'), 5);
    assert.equal(keystoneCost(PROGRESSION_RECIPE, 'deepValue', 'KR'), 4);
    assert.equal(keystoneCost(PROGRESSION_RECIPE, 'deepValue', 'US'), 4);
    const taken = takeKeystone(PROGRESSION_RECIPE, 'contrarian', 4, 'KR');
    assert.equal(taken.keystone, 'contrarian');
    assert.ok(taken.nodes!.has(id('w52.3')));
    assert.equal(recipePoints(taken), 4);
    assert.equal(keystoneState(PROGRESSION_RECIPE, 'contrarian', 3, 'KR'), 'points');
    assert.equal(takeKeystone(PROGRESSION_RECIPE, 'contrarian', 3, 'KR'), PROGRESSION_RECIPE, '포인트가 모자라면 그대로 둔다');
});

test('키스톤을 찍으면 잠긴 계열 별과 다른 키스톤을 막고, 별 비용에 키스톤 1포인트가 들어간다', () => {
    assert.equal(starCost(contrarian, id('roe.1'), 'KR'), null);
    assert.equal(takeStar(contrarian, id('profit.1'), 99, 'KR'), contrarian);
    assert.equal(keystoneState(contrarian, 'contrarian', 99, 'KR'), 'taken');
    assert.equal(keystoneState(contrarian, 'quality', 99, 'KR'), 'other');
    assert.equal(keystoneCost(contrarian, 'quality', 'KR'), null);
    assert.equal(takeKeystone(contrarian, 'quality', 99, 'KR'), contrarian);
    assert.equal(takeStar(contrarian, id('pbr.2'), recipePoints(contrarian), 'KR'), contrarian);
});

test('잠기는 조건에 별이 있으면 그 키스톤은 찍을 수 없다', () => {
    const profit = withStar(PROGRESSION_RECIPE, allocateStar(EMPTY_STAR, id('profit.1'), 99));
    assert.equal(keystoneState(profit, 'contrarian', 99, 'KR'), 'locked');
    assert.equal(keystoneCost(profit, 'contrarian', 'KR'), null);
    assert.equal(takeKeystone(profit, 'contrarian', 99, 'KR'), profit);
    assert.equal(keystoneState(pbr, 'quality', 99, 'KR'), 'locked');
});

test('소형주 사냥은 비정상값 제외 땅에 붙어 시총 별 없이 찍을 수 있다', () => {
    assert.equal(keystoneCost(PROGRESSION_RECIPE, 'smallCap', 'KR'), 3);
    const taken = takeKeystone(PROGRESSION_RECIPE, 'smallCap', 3, 'KR');
    assert.equal(taken.keystone, 'smallCap');
    assert.equal(readDiscoveryCode(discoveryCode('KR', taken))?.recipe.keystone, 'smallCap');
    assert.equal(keystoneState(withStar(PROGRESSION_RECIPE, allocateStar(EMPTY_STAR, id('mktcap.1'), 99)), 'smallCap', 99, 'KR'), 'locked');
});

test('찍은 키스톤은 공유 코드로 그대로 돌아온다', () => {
    for (const [keystone, country] of [['contrarian', 'KR'], ['deepValue', 'KR'], ['deepValue', 'US'], ['quality', 'US']] as const) {
        const recipe = takeKeystone(PROGRESSION_RECIPE, keystone, 99, country);
        assert.equal(recipe.keystone, keystone);
        assert.deepEqual(readDiscoveryCode(discoveryCode(country, recipe)), { country, recipe });
    }
    assert.equal(readDiscoveryCode(discoveryCode('KR', pbr))?.recipe.keystone, undefined);
    assert.equal(readDiscoveryCode(`${discoveryCode('KR', pbr)}.unknown`), null);
});

test('기준 별이 없는 예전 역발상 코드는 기준 별까지의 길을 덧붙여 연다', () => {
    const read = readDiscoveryCode(`4.k.1000000000000000000.${zeros}.contrarian`)!;
    assert.equal(read.recipe.keystone, 'contrarian');
    assert.deepEqual([...read.recipe.nodes!].sort(), ['clean.1', 'pbr.1', 'w52.2', 'w52.3']);
    assert.equal(recipePoints(read.recipe), 5);
});

test('역발상은 52주 바닥에 가까운 종목을 위로 올린다', () => {
    assert.deepEqual(rankDiscovery(rows, pbr)!.map(entry => entry.row.ticker), ['top', 'mid', 'low']);
    assert.deepEqual(rankDiscovery(rows, contrarian)!.map(entry => entry.row.ticker), ['low', 'mid', 'top']);
});

test('소형주 사냥은 시가총액이 작은 종목을 위로 올린다', () => {
    const smallCap = { ...pbr, keystone: 'smallCap' as const };
    const ranked = rankDiscovery([...rows, { ticker: 'none', name: '모름', pbr: 0.95, market_cap: Number.NaN }], smallCap)!;
    assert.deepEqual(ranked.map(entry => entry.row.ticker), ['low', 'mid', 'top', 'none']);
});

test('순위 단계는 빌드마다 상위 종목을 순서대로 담는다', () => {
    const steps = rankSteps(rows, 'KR', [{ label: '지금', recipe: pbr }, { label: '찍은 뒤', recipe: { ...pbr, keystone: 'contrarian' } }], 2);
    assert.deepEqual(steps.map(step => [step.label, step.stocks.map(stock => stock.ticker)]), [['지금', ['top', 'mid']], ['찍은 뒤', ['low', 'mid']]]);
});

test('순위 선은 마지막 변화로 새로 들어옴·크게 오름·밀려남을 가른다', () => {
    const step = (label: string, tickers: string[]) => ({ label, stocks: tickers.map(ticker => ({ ticker, name: ticker })) });
    const lines = raceLines([step('직전', ['a', 'b', 'c', 'd']), step('지금', ['d', 'a', 'b', 'e'])]);
    assert.deepEqual(lines.map(line => [line.ticker, line.ranks, line.move, line.shift]), [
        ['a', [1, 2], 'rest', -1], ['b', [2, 3], 'rest', -1], ['c', [3, null], 'drop', null], ['d', [4, 1], 'up', 3], ['e', [null, 4], 'new', null],
    ]);
});

test('종목 표의 순위 변화는 새로 들어온 종목과 오르내린 칸 수만 알린다', () => {
    const step = (tickers: string[]) => ({ label: '', stocks: tickers.map(ticker => ({ ticker, name: ticker })) });
    assert.deepEqual([...rankMoves([step(['a', 'b', 'c', 'd']), step(['b', 'a', 'c', 'e'])])], [['a', -1], ['b', 1], ['e', 'new']]);
    assert.deepEqual([...rankMoves([step(['a', 'b']), step(['a', 'b'])])], []);
});
