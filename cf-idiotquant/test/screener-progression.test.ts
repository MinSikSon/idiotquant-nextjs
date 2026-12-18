import assert from 'node:assert/strict';
import test from 'node:test';
import {
    PROGRESSION_RECIPE, applyDiscovery, applyDiscoveryLevel, canReachProgression, changeCondition,
    discoveryCode, discoveryPoints, discoveryRecipeFor, discoverySkillsFor, progressionRecords,
    progressionRewards, readDiscoveryCode, withDiscoveryBuild, type DiscoveryRecipe,
} from '@/app/(screener)/screener/discovery';
import { EMPTY_BUILD, type ConditionId } from '@/app/(screener)/screener/build';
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

test('7포인트에서 목표 보상으로 모든 전략 티켓을 해금할 수 있다', () => {
    assert.equal(progressionRecords(PROGRESSION_RECIPE).length, 9);
    let recipe = PROGRESSION_RECIPE;
    for (const [id, target] of [
        ['pbr', 4], ['ncav', 1], ['pbr', 6], ['ncav', 4], ['profit', 1], ['per', 1],
        ['roe', 1], ['graham', 1], ['per', 6], ['roe', 6], ['roe', 11],
    ] as const) recipe = buy(recipe, id, target);
    assert.equal(progressionRewards(recipe).discovered, 9);
    assert.equal(progressionRewards(recipe).earned, 25);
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
