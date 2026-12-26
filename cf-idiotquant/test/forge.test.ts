import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test, { type TestContext } from 'node:test';
import { discoveryCode, PROGRESSION_RECIPE, takeStar } from '../app/(screener)/screener/discovery.ts';
import { craftable, emptyMaterials, enhanceResult, GEARS, gearTier, LAND_MATERIALS, MATERIALS, MAX_PLUS, RECIPE, successRate, tripCooldown, tripReadyAt, type ForgeState, type Plus } from '../app/(screener)/screener/land/forge.ts';
import { landSkill } from '../app/(screener)/screener/land/skills.ts';
import { STAR_NODES, type StarNodeId } from '../app/(screener)/screener/starBuild.ts';
import type { ExpeditionDatabase } from '../lib/server/expedition.ts';
import { craftGear, enhanceGear, forgeState, sendTrips, type Haul } from '../lib/server/forge.ts';

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite');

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

function forgeDb(t: TestContext, lands: StarNodeId[]) {
    const sqlite = new DatabaseSync(':memory:');
    sqlite.exec("CREATE TABLE users (id TEXT PRIMARY KEY); INSERT INTO users VALUES ('me')");
    const prepare = (query: string) => {
        const statement = sqlite.prepare(query);
        let values: (string | number)[] = [];
        const self = {
            bind(...next: unknown[]) { values = next as (string | number)[]; return self; },
            async run() { return statement.run(...values); },
            async first() { return statement.get(...values) ?? null; },
            async all() { return { results: statement.all(...values) }; },
        };
        return self;
    };
    const db = { prepare, async batch(statements: ReturnType<typeof prepare>[]) {
        sqlite.exec('BEGIN');
        const results = [];
        for (const statement of statements) results.push(await statement.all());
        sqlite.exec('COMMIT');
        return results;
    } } as unknown as ExpeditionDatabase;
    const recipe = lands.reduce((recipe, land) => takeStar(recipe, land, 99, 'KR'), PROGRESSION_RECIPE);
    sqlite.exec('CREATE TABLE user_screener_builds (user_id TEXT PRIMARY KEY, code TEXT NOT NULL, view TEXT NOT NULL, updated_at INTEGER)');
    sqlite.prepare("INSERT INTO user_screener_builds (user_id, code, view) VALUES ('me', ?, 'KR')").run(`v4:${discoveryCode('KR', recipe)}`);
    t.after(() => sqlite.close());
    return db;
}

const always = (roll: number) => () => roll;

test('저장한 빌드의 땅만 보내고 쿨타임 전에는 다시 못 보낸다', async t => {
    const db = forgeDb(t, ['roe.1']), now = Date.UTC(2026, 11, 26);
    const state = await forgeState(db, 'me', now);
    assert.ok(state.lands.includes('roe.1'));
    assert.equal(await sendTrips(db, 'me', ['pbr.3'], always(0), now), 'notOwned');
    assert.deepEqual(await sendTrips(db, 'me', ['roe.1'], always(.9), now), [{ land: 'roe.1', material: 'gold', count: 3 }, { land: 'roe.1', material: 'log', count: 1 }]);
    assert.equal(await sendTrips(db, 'me', ['roe.1'], always(0), now + 23 * HOUR), 'notReady');
    assert.equal((await sendTrips(db, 'me', ['roe.1'], always(0), now + 24 * HOUR) as Haul[])[0].count, 2);
    const after = await forgeState(db, 'me', now + 24 * HOUR);
    assert.equal(after.materials.gold, 5);
    assert.equal(after.materials.log, 2);
});

test('제작은 재료를 한 번만 쓰고 강화 결과는 서버 주사위로 정한다', async t => {
    const db = forgeDb(t, ['roe.1']), now = Date.UTC(2026, 11, 26);
    await sendTrips(db, 'me', ['roe.1'], always(.9), now);
    assert.equal(await craftGear(db, 'me', 'roe', now), 'short');
    await sendTrips(db, 'me', ['roe.1'], always(.9), now + 24 * HOUR);
    const made = await craftGear(db, 'me', 'roe', now) as ForgeState;
    assert.deepEqual([made.gear.roe, made.materials.gold, made.materials.log], [0, 3, 0]);
    assert.equal(await craftGear(db, 'me', 'roe', now), 'crafted');
    const first = await enhanceGear(db, 'me', 'roe', always(.99), now);
    assert.ok(typeof first !== 'string');
    assert.deepEqual(first.result, { kind: 'success', plus: 1 });
    assert.equal(first.state.materials.gold, 2);
    const second = await enhanceGear(db, 'me', 'roe', always(.99), now);
    assert.ok(typeof second !== 'string');
    assert.deepEqual(second.result, { kind: 'kept', plus: 1 });
    assert.equal(second.state.materials.gold, 0);
    assert.equal(await enhanceGear(db, 'me', 'roe', always(0), now), 'short');
    assert.equal(await enhanceGear(db, 'me', 'pbr', always(0), now), 'missing');
});
