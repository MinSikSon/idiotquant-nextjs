import assert from 'node:assert/strict';
import test from 'node:test';
import { craftable, emptyMaterials, enhanceResult, GEARS, gearTier, LAND_MATERIALS, MATERIALS, MAX_PLUS, RECIPE, successRate, tripCooldown, tripReadyAt, type Plus } from '../app/(screener)/screener/land/forge.ts';
import { landSkill } from '../app/(screener)/screener/land/skills.ts';
import { STAR_NODES } from '../app/(screener)/screener/starBuild.ts';

const HOUR = 3_600_000;

test('땅마다 그 땅 재료 하나가 있고 장비 하나로 이어진다', () => {
    assert.equal(new Set(Object.values(LAND_MATERIALS)).size, GEARS.length);
    assert.deepEqual([...MATERIALS].sort(), [...Object.values(LAND_MATERIALS), 'log'].sort());
    assert.equal(landSkill('pbr.1'), 'pbr');
    assert.equal(landSkill('graham.1'), 'pbr');
    assert.equal(landSkill('cash.1'), 'roe');
    for (const node of STAR_NODES) {
        const gear = landSkill(node.id);
        if (gear) assert.ok(LAND_MATERIALS[gear], node.id);
    }
});

test('+5까지는 실패해도 그대로이고 +6부터는 한 단계 떨어진다', () => {
    assert.deepEqual(enhanceResult(0, .99), { kind: 'success', plus: 1 });
    assert.deepEqual(enhanceResult(4, .79), { kind: 'success', plus: 5 });
    assert.deepEqual(enhanceResult(4, .8), { kind: 'kept', plus: 4 });
    assert.deepEqual(enhanceResult(5, .6), { kind: 'dropped', plus: 4 });
    assert.deepEqual(enhanceResult(8, .29), { kind: 'success', plus: 9 });
    assert.deepEqual(enhanceResult(8, .3), { kind: 'dropped', plus: 7 });
});

test('강화가 오를수록 성공 확률은 낮아지고 쿨타임은 2시간씩 준다', () => {
    for (let target = 2; target <= MAX_PLUS; target++) assert.ok(successRate(target) < successRate(target - 1));
    assert.equal(tripCooldown(undefined), 24 * HOUR);
    assert.equal(tripCooldown(4), 16 * HOUR);
    assert.equal(tripCooldown(9), 6 * HOUR);
});

test('보낸 적 없는 땅은 바로 갈 수 있고 강화한 장비가 그 땅 쿨타임을 줄인다', () => {
    const sent = Date.UTC(2026, 11, 26);
    assert.equal(tripReadyAt({ gear: {}, trips: {} }, 'pbr.1', 'pbr'), 0);
    assert.equal(tripReadyAt({ gear: {}, trips: { 'pbr.1': sent } }, 'pbr.1', 'pbr'), sent + 24 * HOUR);
    assert.equal(tripReadyAt({ gear: { pbr: 5 }, trips: { 'pbr.1': sent } }, 'pbr.1', 'pbr'), sent + 14 * HOUR);
});

test('그 땅 재료 3개와 통나무 2개가 있고 아직 없는 장비만 만들 수 있다', () => {
    const materials = { ...emptyMaterials(), gold: RECIPE.main, log: RECIPE.log };
    assert.equal(craftable({ gear: {}, materials }, 'roe'), true);
    assert.equal(craftable({ gear: { roe: 0 }, materials }, 'roe'), false);
    assert.equal(craftable({ gear: {}, materials: { ...materials, log: 1 } }, 'roe'), false);
    assert.equal(craftable({ gear: {}, materials }, 'pbr'), false);
});

test('장비 그림은 +3과 +6에서 바뀐다', () => {
    assert.deepEqual(([0, 2, 3, 5, 6, 9] as Plus[]).map(gearTier), [1, 1, 2, 2, 3, 3]);
});
