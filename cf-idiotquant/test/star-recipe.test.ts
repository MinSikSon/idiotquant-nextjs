import assert from 'node:assert/strict';
import test from 'node:test';
import {
    DISCOVERY_SKILLS, PROGRESSION_RECIPE, PROGRESSION_SKILLS, applyDiscoveryLevel, canReachRecipe, progressionRecords, progressionRewards, applyDiscovery, conditionActive, discoveryCode, discoveryPoints, readDiscoveryCode, recipeConditions, recipePoints, starCost, takeKeystone, takeStar,
    withDiscoveryBuild, withStar, type DiscoveryRecipe,
} from '@/app/(screener)/screener/discovery';
import { EMPTY_BUILD } from '@/app/(screener)/screener/build';
import { EMPTY_STAR, allocateStar, encodeStar, type StarNodeId } from '@/app/(screener)/screener/starBuild';

const id = (value: string) => value as StarNodeId;
const skill = (condition: string) => PROGRESSION_SKILLS.find(entry => entry.id === condition)!;
const v3 = (build: Partial<typeof EMPTY_BUILD>, keystone = '') =>
    `3.k.direct.${DISCOVERY_SKILLS.map(entry => (build[entry.id] ?? 0).toString(36)).join('')}.${'0'.repeat(DISCOVERY_SKILLS.length)}${keystone}`;

test('예전 3. 링크는 같은 레벨의 땅 빌드로 열린다', () => {
    const build = { ...EMPTY_BUILD, pbr: 4, ncav: 2, profit: 1, roe: 6, mktcap: 1, liquid: 1 };
    const read = readDiscoveryCode(v3(build))!;
    assert.deepEqual(read.recipe.build, { ...build, graham: 0, tax: 0, equity: 0, price: 0, ratio: 0, operating: 0, revenue: 0, impaired: 0 });
    assert.ok(recipePoints(read.recipe) <= discoveryPoints(build));
    assert.match(discoveryCode('KR', read.recipe), /^6\.k\.[0-9a-v]{19}\.0{17}$/);
    assert.deepEqual(readDiscoveryCode(discoveryCode('KR', read.recipe)), read);
});

test('지름길로 찍은 별은 노드 수만큼만 포인트를 쓰고 조건은 켜진다', () => {
    const recipe = withStar(PROGRESSION_RECIPE, allocateStar(EMPTY_STAR, id('pbr.9'), 99));
    assert.deepEqual([recipe.build.pbr, recipe.build.ncav], [9, 0]);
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
    assert.equal(readDiscoveryCode(`6.k.${encodeStar(new Set([id('per.2')]))}.${zeros}`), null);
    const quality = withStar(PROGRESSION_RECIPE, allocateStar(EMPTY_STAR, id('profit.1'), 99));
    assert.equal(readDiscoveryCode(`${discoveryCode('KR', quality)}.contrarian`), null);
    for (const version of [4, 5, 6]) assert.equal(readDiscoveryCode(`${version}.k.zz.00000000000000000`), null);
});

test('찍지 않은 별을 고르면 그 별까지 가는 길을 한꺼번에 찍는다', () => {
    const recipe = withStar(PROGRESSION_RECIPE, allocateStar(EMPTY_STAR, id('pbr.1'), 99));
    assert.equal(starCost(recipe, id('pbr.9'), 'KR'), 4);
    const next = takeStar(recipe, id('pbr.9'), 10, 'KR');
    assert.deepEqual([...next.nodes!].sort(), ['pbr.1', 'pbr.2', 'pbr.4', 'pbr.6', 'pbr.9']);
    assert.equal(takeStar(recipe, id('pbr.9'), 4, 'KR'), recipe, '포인트가 모자라면 그대로 둔다');
});

test('국내에서는 미국 전용 별을, 역발상 키스톤은 수익 계열 별을 지나지 못한다', () => {
    assert.equal(starCost(PROGRESSION_RECIPE, id('china.1'), 'KR'), null);
    assert.equal(starCost(PROGRESSION_RECIPE, id('china.1'), 'US'), 3);
    const contrarian = takeKeystone(PROGRESSION_RECIPE, 'contrarian', 99, 'KR');
    assert.equal(starCost(contrarian, id('roe.1'), 'KR'), null);
    assert.equal(takeStar(contrarian, id('profit.1'), 10, 'KR'), contrarian);
});

test('레벨을 올린 빌드는 이어진 길을 따라 땅을 덧붙인다', () => {
    const shortcut = withStar(PROGRESSION_RECIPE, allocateStar(EMPTY_STAR, id('pbr.9'), 99));
    const raised = withDiscoveryBuild(shortcut, { ...shortcut.build, ncav: 2 });
    assert.deepEqual([...raised.nodes!].sort(), ['ncav.1', 'ncav.2', 'pbr.1', 'pbr.2', 'pbr.4', 'pbr.6', 'pbr.9']);
});

test('예전 지도에서 만든 코드는 켠 조건과 끈 조건을 그대로 새 지도로 옮긴다', () => {
    const on = (code: string) => {
        const { country, recipe } = readDiscoveryCode(code)!;
        assert.deepEqual(readDiscoveryCode(discoveryCode(country, recipe)), { country, recipe });
        return recipeConditions(country, recipe).map(({ skill, level }) => `${skill.id}.${level}`).sort().join(' ');
    };
    assert.equal(on('4.k.703000000g00080o100.00000000000000000.contrarian'), 'liquid.1 mktcap.1 pbr.3 per.2 w52.3');
    assert.equal(on('4.k.f0v300000g700ofo300.10000000000000000.contrarian'), 'liquid.6 mktcap.4 per.7 w52.4');
    assert.equal(on('4.k.000000v00g00080o080.00000000000000000.quality'), 'liquid.1 mktcap.1 preferred.1 profit.1 roe.4 w52.2');
    assert.equal(on('4.u.0c0020000g00080o183.00000000000000000'), 'adr.1 china.1 liquid.1 mktcap.1 ncav.1 pbr.9 preferred.1 w52.3');
    assert.equal(on('5.k.10v100000of0000100033.10000000000000000'), 'clean.1 liquid.8 mktcap.5 ncav.4 per.6');
});

test('예전 역발상 링크는 기준 땅까지 잇되 새 조건은 꺼 두고, 잠긴 계열에 레벨이 있으면 거부한다', () => {
    const read = readDiscoveryCode(v3({ pbr: 2 }, '.contrarian'))!;
    assert.equal(read.recipe.keystone, 'contrarian');
    assert.ok(read.recipe.nodes!.has('w52.3'));
    assert.deepEqual(recipeConditions('KR', read.recipe).map(({ skill, level }) => [skill.id, level]), [['pbr', 2]]);
    assert.equal(readDiscoveryCode(v3({ pbr: 1, profit: 1 }, '.contrarian')), null);
});

test('조건 레벨을 갖추면 어느 길로 왔든 전략을 발견하고, 남은 땅 수는 실제로 점령할 수다', () => {
    const missing = (recipe: DiscoveryRecipe, strategy: string) => progressionRecords(recipe).find(record => record.id === strategy)!.missing;
    assert.equal(missing(PROGRESSION_RECIPE, 'ncav'), 4);
    const value = takeStar(PROGRESSION_RECIPE, 'pbr.4', 7, 'KR');
    assert.equal(missing(value, 'ncav'), 1);
    const found = takeStar(value, 'ncav.4', 7, 'KR');
    assert.ok(progressionRecords(found).find(record => record.id === 'ncav')!.revealed);
    assert.equal(recipePoints(found), 4);
    assert.ok(canReachRecipe(found, 4));
    assert.ok(!canReachRecipe(found, 1));
});

test('끈 조건은 공유 코드에도 남고 땅을 더 점령해도 꺼져 있다', () => {
    const rows = [{ ticker: 'A', pbr: 0.5, per: 5 }, { ticker: 'B', pbr: 9, per: 5 }];
    const pbr = takeStar(PROGRESSION_RECIPE, 'pbr.3', 7, 'KR'), off = applyDiscoveryLevel(pbr, 'pbr', 0);
    const stored = readDiscoveryCode(discoveryCode('KR', off))!.recipe;
    assert.deepEqual(stored.applied, { pbr: 0 });
    assert.deepEqual(stored.nodes, pbr.nodes);
    const grown = takeStar(stored, 'pbr.4', 40, 'KR');
    assert.equal(grown.build.pbr, 4);
    assert.deepEqual(grown.applied, { pbr: 0 });
    assert.equal(applyDiscoveryLevel(grown, 'pbr', 4).applied, undefined);
    assert.equal(applyDiscovery(rows, 'KR', pbr).length, 1);
    assert.equal(applyDiscovery(rows, 'KR', off).length, 2);
});

test('점령한 값 중 하나를 골라도 땅과 포인트는 그대로이고 공유 코드에 남는다', () => {
    const rows = [{ ticker: 'A', pbr: 0.75, per: 5 }, { ticker: 'B', pbr: 0.95, per: 5 }];
    const pbr = takeStar(PROGRESSION_RECIPE, 'pbr.3', 7, 'KR'), lowered = applyDiscoveryLevel(pbr, 'pbr', 1);
    assert.deepEqual(lowered.applied, { pbr: 1 });
    assert.equal(recipePoints(lowered), recipePoints(pbr));
    assert.deepEqual(readDiscoveryCode(discoveryCode('KR', lowered))!.recipe, lowered);
    assert.equal(applyDiscovery(rows, 'KR', pbr).length, 1);
    assert.equal(applyDiscovery(rows, 'KR', lowered).length, 2);
    assert.deepEqual(takeStar(lowered, 'per.1', 40, 'KR').applied, { pbr: 1 });
    assert.deepEqual(takeStar(lowered, 'pbr.4', 40, 'KR').applied, { pbr: 1 });
});
