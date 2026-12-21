import assert from 'node:assert/strict';
import test from 'node:test';
import {
    PROGRESSION_RECIPE, applyDiscovery, applyDiscoveryLevel, canReachProgression, changeCondition,
    discoveryCode, discoveryPoints, discoveryRecipeFor, discoverySkillsFor, progressionRecords,
    progressionRewards, readDiscoveryCode, withDiscoveryBuild, recipePoints, takeStar, strategyDiscoveryReward, type DiscoveryRecipe,
} from '@/app/(screener)/screener/discovery';
import { EMPTY_BUILD, type ConditionId } from '@/app/(screener)/screener/build';
import { starNodeId, type StarNodeId } from '@/app/(screener)/screener/starBuild';
import { collectionSources } from '@/app/(screener)/screener/collectionSources';
import { withinTrialPoints } from '@/app/(screener)/screener/trial';

const skills = discoverySkillsFor('US', null, true);
const buy = (recipe: DiscoveryRecipe, id: ConditionId, target: number) => {
    const skill = skills.find(entry => entry.id === id)!;
    let result = recipe;
    while ((result.build[id] ?? 0) < target) {
        assert.ok(discoveryPoints(result.build) < 7 + progressionRewards(result).earned);
        const next = changeCondition(result.build, EMPTY_BUILD, skill, (result.build[id] ?? 0) + 1, true);
        assert.notEqual(next, result.build);
        result = withDiscoveryBuild(result, next);
    }
    return result;
};

test('7포인트에서 기존 9종과 새 조합의 보상을 함께 해금할 수 있다', () => {
    assert.equal(progressionRecords(PROGRESSION_RECIPE).length, 19);
    let recipe = PROGRESSION_RECIPE;
    for (const [id, target] of [
        ['pbr', 4], ['ncav', 1], ['pbr', 6], ['ncav', 4], ['profit', 1], ['per', 1],
        ['roe', 1], ['graham', 1], ['per', 6], ['roe', 6], ['roe', 11],
    ] as const) recipe = buy(recipe, id, target);
    assert.equal(progressionRewards(recipe).discovered, 12);
    assert.equal(progressionRewards(recipe).earned, 28);
    assert.ok(canReachProgression(recipe.build, 7));
    assert.ok(withinTrialPoints(recipe, true));
    const restored = readDiscoveryCode(discoveryCode('US', recipe));
    assert.ok(restored?.recipe.progression);
    assert.deepEqual(progressionRewards(restored!.recipe), progressionRewards(recipe));
});

test('세밀한 조건을 낮추거나 끈 뒤에도 투자한 단계와 보상을 유지한다', () => {
    let recipe = buy(PROGRESSION_RECIPE, 'pbr', 6);
    const earned = progressionRewards(recipe);
    const candidates = [{ ticker: 'A', pbr: 0.4 }, { ticker: 'B', pbr: 0.9 }, { ticker: 'C', pbr: 1.2 }];
    assert.equal(applyDiscovery(candidates, 'US', recipe).length, 1);
    recipe = applyDiscoveryLevel(recipe, 'pbr', 2);
    assert.equal(recipe.build.pbr, 6);
    assert.equal(applyDiscovery(candidates, 'US', recipe).length, 2);
    assert.deepEqual(progressionRewards(recipe), earned);
    const next = buy(recipe, 'pbr', 7);
    assert.equal(next.applied?.pbr, 2);
    const off = applyDiscoveryLevel(next, 'pbr', 0);
    assert.equal(applyDiscovery(candidates, 'US', off).length, 3);
    assert.equal(discoveryPoints(off.build), 7);
    assert.deepEqual(progressionRewards(off), earned);
    const skill = skills.find(entry => entry.id === 'pbr')!;
    assert.equal(changeCondition(off.build, EMPTY_BUILD, skill, 2, true), off.build);
});

test('10단계 이상, 적용값, 시장 전환을 새 공유 코드에 보존한다', () => {
    let recipe: DiscoveryRecipe = { ...PROGRESSION_RECIPE, build: { ...EMPTY_BUILD, pbr: 1, profit: 1, roe: 11, preferred: 1, adr: 1 } };
    recipe = applyDiscoveryLevel(recipe, 'roe', 10);
    const switched = discoveryRecipeFor('KR', recipe);
    assert.equal(switched, recipe);
    assert.equal(switched.build.adr, 1);
    const restored = readDiscoveryCode(discoveryCode('KR', switched));
    assert.ok(restored);
    assert.equal(restored.recipe.build.roe, 11);
    assert.equal(restored.recipe.applied?.roe, 10);
    assert.equal(restored.recipe.build.adr, 1);
});

test('아직 도달할 수 없는 목표 보상으로 초기 체험 한도를 넘을 수 없다', () => {
    const recipe = { ...PROGRESSION_RECIPE, build: { ...EMPTY_BUILD, pbr: 6 } };
    assert.equal(progressionRewards(recipe).earned, 2);
    assert.equal(canReachProgression(recipe.build, 5), false);
    assert.equal(withinTrialPoints(recipe, false), false);
    assert.equal(canReachProgression(recipe.build, 7), true);
});

test('새 전략은 국내와 미국 별자리에서 기본 포인트로 각각 발견 가능하며 공유 코드로 복원된다', () => {
    const early = ['pbr.1', 'profit.1', 'graham.1', 'per.1', 'roe.1'] as const;
    const value = [...early, 'pbr.6', 'ncav.1', 'ncav.4', 'per.6', 'roe.6', 'roe.11'] as const;
    for (const country of ['KR', 'US'] as const) {
        for (const record of progressionRecords(PROGRESSION_RECIPE).slice(9)) {
            let recipe = PROGRESSION_RECIPE;
            const safety = record.id === 'contrarian_value' || record.id === 'profitable_bottom';
            const route: readonly StarNodeId[] = safety ? early : value;
            for (const node of route) {
                recipe = takeStar(recipe, node, 7 + progressionRewards(recipe).earned, country);
            }
            for (const { id, level, node: routeNode } of record.requirements) {
                const node = routeNode ?? starNodeId(id, level);
                assert.ok(node);
                recipe = takeStar(recipe, node, 7 + progressionRewards(recipe).earned, country);
            }
            assert.ok(progressionRecords(recipe).find(entry => entry.id === record.id)?.revealed, record.id);
            assert.ok(recipePoints(recipe) <= 7 + progressionRewards(recipe).earned);
            assert.equal(strategyDiscoveryReward(record.id), 1);
            assert.ok(readDiscoveryCode(discoveryCode(country, recipe)));
            assert.ok(collectionSources[record.id]);
        }
    }
});

test('기존 전략의 발견 보상과 레거시 전략 목록을 유지한다', () => {
    const legacy = progressionRecords({ strategy: null, build: EMPTY_BUILD });
    assert.equal(legacy.length, 9);
    for (const { id } of legacy) assert.equal(strategyDiscoveryReward(id), 2);
});
