import assert from 'node:assert/strict';
import test from 'node:test';
import {
    PROGRESSION_RECIPE, PROGRESSION_SKILLS, applyDiscovery, conditionActive, discoveryCode, discoveryPoints, readDiscoveryCode, recipePoints, starCost, takeKeystone, takeStar,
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
    const recipe = withStar(PROGRESSION_RECIPE, allocateStar(EMPTY_STAR, id('mktcap.5'), 99));
    assert.deepEqual([recipe.build.mktcap, recipe.build.liquid], [5, 2]);
    assert.equal(recipePoints(recipe), 4);
    assert.ok(conditionActive(recipe, skill('mktcap')));
    const read = readDiscoveryCode(discoveryCode('US', recipe))!;
    assert.deepEqual(read.recipe.nodes, recipe.nodes);
    assert.equal(recipePoints(read.recipe), 4);
});

test('선행 레벨을 건너뛴 별도 필터에 쓰인다', () => {
    const recipe = withStar(PROGRESSION_RECIPE, allocateStar(EMPTY_STAR, id('ncav.1'), 99));
    assert.equal(recipe.build.pbr, 0);
    assert.ok(conditionActive(recipe, skill('ncav')));
    const rows = [{ code: 'A', ncav_ratio: 9, pbr: 9 }, { code: 'B', ncav_ratio: 0, pbr: 0.1 }];
    assert.notDeepEqual(applyDiscovery(rows, 'US', recipe), applyDiscovery(rows, 'US', PROGRESSION_RECIPE));
});

test('레벨만 바꾼 빌드는 별 집합을 다시 맞춘다', () => {
    const shortcut = withStar(PROGRESSION_RECIPE, allocateStar(EMPTY_STAR, id('mktcap.5'), 99));
    const edited: DiscoveryRecipe = withDiscoveryBuild(shortcut, { ...EMPTY_BUILD, mktcap: 2 });
    assert.deepEqual([...edited.nodes!].sort(), ['mktcap.1', 'mktcap.2']);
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
    const shortcut = withStar(PROGRESSION_RECIPE, allocateStar(EMPTY_STAR, id('mktcap.5'), 99));
    const raised = withDiscoveryBuild(shortcut, { ...shortcut.build, mktcap: 6 });
    assert.deepEqual([...raised.nodes!].sort(), ['liquid.1', 'liquid.2', 'mktcap.1', 'mktcap.5', 'mktcap.6']);
});

test('예전 3. 역발상 링크는 기준 별까지의 길을 덧붙이고, 잠긴 계열에 레벨이 있으면 거부한다', () => {
    const read = readDiscoveryCode(v3({ pbr: 2 }, '.contrarian'))!;
    assert.equal(read.recipe.keystone, 'contrarian');
    assert.deepEqual([read.recipe.build.pbr, read.recipe.build.w52, read.recipe.build.liquid], [2, 3, 1]);
    assert.equal(recipePoints(read.recipe), 8);
    assert.equal(readDiscoveryCode(v3({ pbr: 1, profit: 1 }, '.contrarian')), null);
});
