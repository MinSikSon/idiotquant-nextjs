import assert from 'node:assert/strict';
import test from 'node:test';
import {
    PROGRESSION_RECIPE, PROGRESSION_SKILLS, applyDiscovery, conditionActive, discoveryCode, discoveryPoints, readDiscoveryCode, recipePoints,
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
