import assert from 'node:assert/strict';
import test from 'node:test';
import {
    PROGRESSION_RECIPE, PROGRESSION_SKILLS, switchedRecipe, applyDiscoveryLevel, canReachRecipe, progressionRecords, progressionRewards, applyDiscovery, conditionActive, discoveryCode, discoveryPoints, readDiscoveryCode, recipePoints, starCost, takeKeystone, takeStar,
    withDiscoveryBuild, withStar, type DiscoveryRecipe,
} from '@/app/(screener)/screener/discovery';
import { EMPTY_BUILD } from '@/app/(screener)/screener/build';
import { EMPTY_STAR, allocateStar, encodeStar, type StarNodeId } from '@/app/(screener)/screener/starBuild';

const id = (value: string) => value as StarNodeId;
const skill = (condition: string) => PROGRESSION_SKILLS.find(entry => entry.id === condition)!;
const v3 = (build: Partial<typeof EMPTY_BUILD>, keystone = '') =>
    `3.k.direct.${PROGRESSION_SKILLS.map(entry => (build[entry.id] ?? 0).toString(36)).join('')}.${'0'.repeat(PROGRESSION_SKILLS.length)}${keystone}`;

test('예전 3. 링크는 같은 레벨과 같은 포인트의 별 빌드로 열린다', () => {
    const build = { ...EMPTY_BUILD, pbr: 4, ncav: 2, profit: 1, roe: 6, cash: 1, mktcap: 1, liquid: 1 };
    const read = readDiscoveryCode(v3(build))!;
    assert.deepEqual(read.recipe.build, { ...build, graham: 0, tax: 0 });
    assert.equal(recipePoints(read.recipe), discoveryPoints(build));
    assert.match(discoveryCode('KR', read.recipe), /^4\.k\.[0-9a-v]{19}\.0{17}$/);
    assert.deepEqual(readDiscoveryCode(discoveryCode('KR', read.recipe)), read);
});

test('지름길로 찍은 별은 노드 수만큼만 포인트를 쓰고 조건은 켜진다', () => {
    const recipe = withStar(PROGRESSION_RECIPE, allocateStar(EMPTY_STAR, id('pbr.9'), 99));
    assert.deepEqual([recipe.build.pbr, recipe.build.ncav], [9, 1]);
    assert.equal(recipePoints(recipe), 5);
    assert.ok(conditionActive(recipe, skill('pbr')));
    const read = readDiscoveryCode(discoveryCode('US', recipe))!;
    assert.deepEqual(read.recipe.nodes, recipe.nodes);
    assert.equal(recipePoints(read.recipe), 5);
});

test('선행 레벨을 건너뛴 별도 필터에 쓰인다', () => {
    const recipe = withStar(PROGRESSION_RECIPE, allocateStar(EMPTY_STAR, id('ncav.1'), 99));
    assert.equal(recipe.build.pbr, 0);
    assert.ok(conditionActive(recipe, skill('ncav')));
    const rows = [{ code: 'A', ncav_ratio: 9, pbr: 9 }, { code: 'B', ncav_ratio: 0, pbr: 0.1 }];
    assert.notDeepEqual(applyDiscovery(rows, 'US', recipe), applyDiscovery(rows, 'US', PROGRESSION_RECIPE));
});

test('레벨만 바꾼 빌드는 별 집합을 다시 맞춘다', () => {
    const shortcut = withStar(PROGRESSION_RECIPE, allocateStar(EMPTY_STAR, id('pbr.9'), 99));
    const edited: DiscoveryRecipe = withDiscoveryBuild(shortcut, { ...EMPTY_BUILD, pbr: 2 });
    assert.deepEqual([...edited.nodes!].sort(), ['pbr.1', 'pbr.2']);
});

test('끊긴 별, 키스톤이 막은 별, 깨진 별 코드는 거부한다', () => {
    const zeros = '0'.repeat(PROGRESSION_SKILLS.length);
    assert.equal(readDiscoveryCode(`4.k.${encodeStar(new Set([id('per.2')]))}.${zeros}`), null);
    const quality = withStar(PROGRESSION_RECIPE, allocateStar(EMPTY_STAR, id('profit.1'), 99));
    assert.equal(readDiscoveryCode(`${discoveryCode('KR', quality)}.contrarian`), null);
    assert.equal(readDiscoveryCode('4.k.zz.00000000000000000'), null);
});

test('찍지 않은 별을 고르면 그 별까지 가는 길을 한꺼번에 찍는다', () => {
    const recipe = withStar(PROGRESSION_RECIPE, allocateStar(EMPTY_STAR, id('pbr.1'), 99));
    assert.equal(starCost(recipe, id('per.3'), 'KR'), 3);
    const next = takeStar(recipe, id('per.3'), 10, 'KR');
    assert.deepEqual([...next.nodes!].sort(), ['pbr.1', 'per.1', 'per.2', 'per.3']);
    assert.equal(takeStar(recipe, id('per.3'), 3, 'KR'), recipe, '포인트가 모자라면 그대로 둔다');
});

test('국내에서는 미국 전용 별을, 역발상 키스톤은 수익 계열 별을 지나지 못한다', () => {
    assert.equal(starCost(PROGRESSION_RECIPE, id('china.1'), 'KR'), null);
    assert.equal(starCost(PROGRESSION_RECIPE, id('china.1'), 'US'), 3);
    const contrarian = takeKeystone(PROGRESSION_RECIPE, 'contrarian', 99, 'KR');
    assert.equal(starCost(contrarian, id('roe.1'), 'KR'), null);
    assert.equal(takeStar(contrarian, id('profit.1'), 10, 'KR'), contrarian);
});

test('레벨을 올린 빌드는 이어진 길을 따라 별을 덧붙인다', () => {
    const shortcut = withStar(PROGRESSION_RECIPE, allocateStar(EMPTY_STAR, id('pbr.9'), 99));
    const raised = withDiscoveryBuild(shortcut, { ...shortcut.build, ncav: 2 });
    assert.deepEqual([...raised.nodes!].sort(), ['adr.1', 'china.1', 'ncav.1', 'ncav.2', 'pbr.9', 'preferred.1']);
});

test('예전 3. 역발상 링크는 기준 별까지의 길을 덧붙이고, 잠긴 계열에 레벨이 있으면 거부한다', () => {
    const read = readDiscoveryCode(v3({ pbr: 2 }, '.contrarian'))!;
    assert.equal(read.recipe.keystone, 'contrarian');
    assert.deepEqual([read.recipe.build.pbr, read.recipe.build.w52, read.recipe.build.liquid], [2, 3, 1]);
    assert.equal(recipePoints(read.recipe), 8);
    assert.equal(readDiscoveryCode(v3({ pbr: 1, profit: 1 }, '.contrarian')), null);
});

test('분기된 NCAV 경로는 별 선택 후 각각 정확한 필터와 티켓을 활성화한다', () => {
    for (const market of ['KR', 'US'] as const) {
        const first = takeStar(PROGRESSION_RECIPE, 'ncav.direct_end', 7, market);
        assert.equal(recipePoints(first), 2);
        assert.equal(first.build.ncav, 4);
        assert.equal(first.build.pbr, 0);
        assert.ok(progressionRecords(first).find(record => record.id === 'ncav')?.revealed);
        assert.ok(!progressionRecords(first).find(record => record.id === 'graham_net_net')?.revealed);
        const deep = takeStar(PROGRESSION_RECIPE, 'ncav.net_net_end', 7, market);
        assert.equal(recipePoints(deep), 4);
        assert.equal(deep.build.ncav, 9);
        assert.equal(deep.build.pbr, 4);
        assert.ok(!progressionRecords(deep).find(record => record.id === 'ncav')?.revealed);
        assert.ok(progressionRecords(deep).find(record => record.id === 'graham_net_net')?.revealed);
        const both = takeStar(deep, 'ncav.direct_end', 7, market);
        assert.equal(both.build.ncav, 9);
        assert.ok(progressionRecords(both).find(record => record.id === 'ncav')?.revealed);
        assert.ok(canReachRecipe(both, 7));
        assert.match(discoveryCode(market, both), /^5\./);
        assert.deepEqual(readDiscoveryCode(discoveryCode(market, both))?.recipe.nodes, both.nodes);
        const rows = [{ code: 'A', ncav_ratio: 1.1, pbr: 0.5 }, { code: 'B', ncav_ratio: 1.6, pbr: 0.5 }];
        assert.deepEqual(applyDiscovery(rows, market, first), rows);
        assert.deepEqual(applyDiscovery(rows, market, both), [rows[1]]);
    }
});

test('동일한 PER 상한도 경로에 따라 별개 티켓을 수집한다', () => {
    const value = takeStar(PROGRESSION_RECIPE, 'per.direct_end', 7, 'KR');
    assert.ok(progressionRecords(value).find(record => record.id === 'low_per')?.revealed);
    let quality = PROGRESSION_RECIPE;
    for (const node of ['pbr.1', 'profit.1', 'graham.1', 'roe.1', 'per.quality_end'] as const) {
        quality = takeStar(quality, node, 7 + progressionRewards(quality).earned, 'KR');
    }
    assert.equal(quality.build.per, 6);
    assert.equal(quality.build.roe, 6);
    assert.ok(progressionRecords(quality).find(record => record.id === 'profitable_value')?.revealed);
    assert.ok(!progressionRecords(quality).find(record => record.id === 'low_per')?.revealed);
    const both = takeStar(quality, 'per.direct_end', 7 + progressionRewards(quality).earned, 'KR');
    assert.equal(both.build.per, 6);
    assert.ok(progressionRecords(both).find(record => record.id === 'low_per')?.revealed);
    assert.ok(canReachRecipe(both, 7));
    assert.ok(!canReachRecipe(both, 1));
});

test('끈 조건은 갈림길 땅이 있는 공유 코드에도 남고 땅을 더 점령해도 꺼져 있다', () => {
    const rows = [{ ticker: 'A', pbr: 0.5, per: 5 }, { ticker: 'B', pbr: 9, per: 5 }];
    for (const target of ['pbr.3', 'per.quality_end'] as const) {
        const original = takeStar(takeStar(PROGRESSION_RECIPE, 'pbr.1', 40, 'KR'), target, 40, 'KR');
        const off = applyDiscoveryLevel(original, 'pbr', 0);
        const code = discoveryCode('KR', off);
        assert.equal(code[0], target === 'pbr.3' ? '4' : '5');
        const stored = switchedRecipe(readDiscoveryCode(code)!.recipe);
        assert.deepEqual(stored.applied, { pbr: 0 }, target);
        assert.deepEqual(stored.nodes, original.nodes, target);
        const grown = takeStar(stored, 'pbr.4', 40, 'KR');
        assert.equal(grown.build.pbr, 4);
        assert.deepEqual(grown.applied, { pbr: 0 });
        assert.equal(recipePoints(applyDiscoveryLevel(grown, 'pbr', 4)), recipePoints(grown));
        assert.equal(applyDiscoveryLevel(grown, 'pbr', 4).applied, undefined);
    }
    const pbr = takeStar(PROGRESSION_RECIPE, 'pbr.3', 7, 'KR');
    assert.equal(applyDiscovery(rows, 'KR', pbr).length, 1);
    assert.equal(applyDiscovery(rows, 'KR', applyDiscoveryLevel(pbr, 'pbr', 0)).length, 2);
});

test('예전에 레벨만 낮춰 둔 조건은 편집할 때 점령한 레벨로 켠다', () => {
    const lowered = applyDiscoveryLevel(takeStar(PROGRESSION_RECIPE, 'pbr.3', 7, 'KR'), 'pbr', 1);
    assert.equal(switchedRecipe(lowered).applied, undefined);
    assert.equal(takeStar(lowered, 'ncav.net_net_end', 1, 'KR'), lowered);
});
