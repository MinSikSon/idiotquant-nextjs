import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test, { type TestContext } from 'node:test';
import { discoveryCode, PROGRESSION_RECIPE, takeStar } from '../app/(screener)/screener/discovery.ts';
import { craftable, emptyMaterials, enhanceable, enhanceResult, makeGear, pickLands, tripMain, GEARS, LAND_MATERIALS, MATERIALS, MAX_PLUS, pastCooldown, pastReadyAt, RECIPE, successRate, tripCooldown, tripReadyAt, type ForgeState, type Plus } from '../app/(screener)/screener/land/forge.ts';
import { landSkill } from '../app/(screener)/screener/land/skills.ts';
import { STAR_NODES, type StarNodeId } from '../app/(screener)/screener/starBuild.ts';
import type { ExpeditionDatabase } from '../lib/server/expedition.ts';
import { craftGear, enhanceGear, forgeState, leavePast, sendTrips, type ForgeView } from '../lib/server/forge.ts';

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite');

const HOUR = 3_600_000, MINUTE = 60_000;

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

test('과거 여행은 10분을 쉬고 강화 +1마다 10초씩 줄어 합계 +60이면 바로 간다. 검도 한 자루마다 10초를 줄인다', () => {
    const all = (plus: Plus) => Object.fromEntries(GEARS.map(gear => [gear, plus]));
    assert.equal(pastCooldown({ gear: {}, sword: 1 }), 10 * MINUTE);
    assert.equal(pastCooldown({ gear: { pbr: 2, roe: 1 }, sword: 1 }), 9.5 * MINUTE);
    assert.equal(pastCooldown({ gear: all(3), sword: 1 }), 6 * MINUTE);
    assert.equal(pastCooldown({ gear: { ...all(7), pbr: 9, roe: 9 }, sword: 1 }), 0);
    assert.equal(pastCooldown({ gear: all(9), sword: 20 }), 0);
    assert.equal(pastCooldown({ gear: {}, sword: 5 }), 10 * MINUTE - 40_000);
    assert.equal(pastCooldown({ gear: { ...all(5), pbr: 6 }, sword: 20 }), 0);
    assert.equal(pastReadyAt({ gear: {}, past: 0, sword: 1 }), 0);
    assert.equal(pastReadyAt({ gear: all(6), past: HOUR, sword: 1 }), HOUR + 2 * MINUTE);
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
    sqlite.exec('CREATE TABLE user_attendance (user_id TEXT PRIMARY KEY, xp INTEGER NOT NULL DEFAULT 0)');
    t.after(() => sqlite.close());
    return db;
}

const always = (roll: number) => () => roll;

const golden = (from: number, count: number) => Array.from({ length: 200 }, (_, index) => from + index * HOUR).find(at => tripMain('roe.1', at) === count)!;

test('땅에서 나오는 재료는 2개나 3개이고 줍기 전에 이미 정해져 있다', () => {
    const counts = Array.from({ length: 400 }, (_, index) => tripMain('pbr.1', index * HOUR));
    assert.deepEqual([...new Set(counts)].sort(), [2, 3]);
    const threes = counts.filter(count => count === 3).length;
    assert.ok(threes > 140 && threes < 260, String(threes));
    assert.equal(tripMain('pbr.1', 5), tripMain('pbr.1', 5));
});

test('저장한 빌드의 땅만 줍고 쿨타임 전에는 다시 못 줍는다', async t => {
    const db = forgeDb(t, ['roe.1']), now = golden(Date.UTC(2026, 11, 26), 2);
    const state = await forgeState(db, 'me', now);
    assert.ok(state.lands.includes('roe.1'));
    assert.equal(await sendTrips(db, 'me', ['pbr.3'], now), 'notOwned');
    const first = await sendTrips(db, 'me', ['roe.1', 'roe.1'], now) as ForgeView;
    assert.deepEqual([first.materials.gold, first.materials.log, first.trips['roe.1']], [tripMain('roe.1', 0), 1, now]);
    assert.equal(await sendTrips(db, 'me', ['roe.1'], now + 23 * HOUR), 'notReady');
    const second = await sendTrips(db, 'me', ['roe.1'], now + 24 * HOUR) as ForgeView;
    assert.deepEqual([second.materials.gold, second.materials.log], [first.materials.gold + 2, 2]);
    assert.deepEqual(await forgeState(db, 'me', now + 24 * HOUR), second);
});

test('화면이 먼저 그린 줍기와 제작은 서버 결과와 같다', async t => {
    const db = forgeDb(t, ['roe.1', 'pbr.1']), start = Date.UTC(2026, 11, 26);
    let shown = await forgeState(db, 'me', start);
    for (const now of [start, start + 24 * HOUR]) {
        shown = pickLands({ ...shown, now }, ['roe.1', 'pbr.1'], now);
        assert.deepEqual(await sendTrips(db, 'me', ['roe.1', 'pbr.1'], now), shown);
    }
    assert.deepEqual(pickLands(shown, ['roe.1'], start + 25 * HOUR), shown);
    assert.deepEqual(await craftGear(db, 'me', 'roe', shown.now), makeGear(shown, 'roe'));
});

test('줍기·제작·강화는 두 번만 DB를 오간다', async t => {
    const db = forgeDb(t, ['roe.1']), now = Date.UTC(2026, 11, 26);
    await forgeState(db, 'me', now);
    let trips = 0;
    const counted = { ...db, batch: (statements: Parameters<typeof db.batch>[0]) => { trips++; return db.batch(statements); } } as ExpeditionDatabase;
    const spent = async (run: () => Promise<unknown>) => { trips = 0; assert.notEqual(typeof await run(), 'string'); return trips; };
    assert.equal(await spent(() => sendTrips(counted, 'me', ['roe.1'], now)), 2);
    await sendTrips(db, 'me', ['roe.1'], now + 24 * HOUR);
    assert.equal(await spent(() => craftGear(counted, 'me', 'roe', now)), 2);
    assert.equal(await spent(() => enhanceGear(counted, 'me', 'roe', always(0), now)), 2);
});

test('제작은 재료를 한 번만 쓰고 강화 결과는 서버 주사위로 정한다', async t => {
    const db = forgeDb(t, ['roe.1']);
    const first = golden(Date.UTC(2026, 11, 26), 3), second = golden(first + 24 * HOUR, 3), third = second + 24 * HOUR;
    await sendTrips(db, 'me', ['roe.1'], first);
    assert.equal(await craftGear(db, 'me', 'roe', first), 'short');
    await sendTrips(db, 'me', ['roe.1'], second);
    const picked = await sendTrips(db, 'me', ['roe.1'], third) as ForgeView;
    const gold = tripMain('roe.1', 0) + 6;
    assert.equal(picked.materials.gold, gold);
    const made = await craftGear(db, 'me', 'roe', third) as ForgeState;
    assert.deepEqual([made.gear.roe, made.materials.gold, made.materials.log], [0, gold - 3, 1]);
    assert.equal(await craftGear(db, 'me', 'roe', third), 'crafted');
    const once = await enhanceGear(db, 'me', 'roe', always(.99), third);
    assert.ok(typeof once !== 'string');
    assert.deepEqual(once.result, { kind: 'success', plus: 1 });
    assert.equal(once.state.materials.gold, gold - 4);
    const twice = await enhanceGear(db, 'me', 'roe', always(.99), third);
    assert.ok(typeof twice !== 'string');
    assert.deepEqual(twice.result, { kind: 'kept', plus: 1 });
    assert.equal(twice.state.materials.gold, gold - 6);
    assert.equal(enhanceable(twice.state, 'roe'), gold - 6 >= 2);
    assert.equal(await enhanceGear(db, 'me', 'pbr', always(0), third), 'missing');
});

test('과거로 떠나면 쉬는 동안 다시 못 떠나고 먼저 만든 표만 있어도 새 표를 만든다', async t => {
    const db = forgeDb(t, ['roe.1']), now = Date.UTC(2026, 11, 26);
    await forgeState(db, 'me', now);
    await db.prepare('DROP TABLE screener_past_trips').run();
    assert.equal((await forgeState(db, 'me', now)).past, 0);
    assert.equal((await leavePast(db, 'me', now) as ForgeView).past, now);
    assert.equal(await leavePast(db, 'me', now + 10 * MINUTE - 1), 'pastNotReady');
    assert.equal((await leavePast(db, 'me', now + 10 * MINUTE) as ForgeView).past, now + 10 * MINUTE);
});

test('서버는 출석 레벨의 검만큼 과거 여행을 앞당기고 그만큼 기다리지 않으면 막는다', async t => {
    const db = forgeDb(t, ['roe.1']), now = Date.UTC(2026, 11, 26);
    assert.equal((await forgeState(db, 'me', now)).sword, 1);
    await db.prepare("INSERT INTO user_attendance (user_id, xp) VALUES ('me', 240)").run();
    assert.equal((await leavePast(db, 'me', now) as ForgeView).sword, 5);
    assert.equal(await leavePast(db, 'me', now + 10 * MINUTE - 40_001), 'pastNotReady');
    assert.equal((await leavePast(db, 'me', now + 10 * MINUTE - 40_000) as ForgeView).past, now + 10 * MINUTE - 40_000);
});
