import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test, { type TestContext } from 'node:test';
import { discoveryCode, PROGRESSION_RECIPE, takeStar } from '../app/(screener)/screener/discovery.ts';
import { craftable, emptyMaterials, enhanceable, enhanceCost, enhanceResult, failRefund, gearCooldown, gearMain, losesLevel, swordSaving, gearReadyAt, makeGear, pickGears, tripMain, GEARS, LAND_MATERIALS, MATERIALS, MAX_PLUS, pastCooldown, pastReadyAt, RECIPE, successRate, tripCooldown, type ForgeState, type Plus } from '../app/(screener)/screener/land/forge.ts';
import { moreAttendanceXp, moreJournalXp } from '../app/(screener)/screener/land/relicEffects.ts';
import { landSkill } from '../app/(screener)/screener/land/skills.ts';
import { STAR_NODES, type StarNodeId } from '../app/(screener)/screener/starBuild.ts';
import type { ExpeditionDatabase } from '../lib/server/expedition.ts';
import { craftGear, enhanceGear, forgeState, leavePast, pickMaterials, type ForgeView } from '../lib/server/forge.ts';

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
    const lands: StarNodeId[] = ['pbr.1'];
    assert.equal(gearReadyAt({ gear: {}, trips: {}, lands }, 'pbr'), 0);
    assert.equal(gearReadyAt({ gear: {}, trips: { 'pbr.1': sent }, lands }, 'pbr'), sent + 24 * HOUR);
    assert.equal(gearReadyAt({ gear: { pbr: 5 }, trips: { 'pbr.1': sent }, lands }, 'pbr'), sent + 14 * HOUR);
});

test('그 땅 재료 3개와 통나무 2개가 있고 아직 없는 장비만 만들 수 있다', () => {
    const materials = { ...emptyMaterials(), coins: RECIPE.main, log: RECIPE.log };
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
            all() { return { results: statement.all(...values) }; },
        };
        return self;
    };
    const db = { prepare, async batch(statements: ReturnType<typeof prepare>[]) {
        sqlite.exec('BEGIN');
        try {
            const results = statements.map(statement => statement.all());
            sqlite.exec('COMMIT');
            return results;
        } catch (error) {
            sqlite.exec('ROLLBACK');
            throw error;
        }
    } } as unknown as ExpeditionDatabase;
    const recipe = lands.reduce((recipe, land) => takeStar(recipe, land, 99, 'KR'), PROGRESSION_RECIPE);
    sqlite.exec('CREATE TABLE user_screener_builds (user_id TEXT PRIMARY KEY, code TEXT NOT NULL, view TEXT NOT NULL, updated_at INTEGER)');
    sqlite.prepare("INSERT INTO user_screener_builds (user_id, code, view) VALUES ('me', ?, 'KR')").run(`v4:${discoveryCode('KR', recipe)}`);
    sqlite.exec("CREATE TABLE user_attendance (user_id TEXT PRIMARY KEY, xp INTEGER NOT NULL DEFAULT 0, last_day TEXT NOT NULL DEFAULT '')");
    t.after(() => sqlite.close());
    return db;
}

const always = (roll: number) => () => roll;

const golden = (from: number, count: number) => Array.from({ length: 200 }, (_, index) => from + index * HOUR).find(at => tripMain('mktcap.1', at) === count)!;

test('땅에서 나오는 재료는 2개나 3개이고 줍기 전에 이미 정해져 있다', () => {
    const counts = Array.from({ length: 400 }, (_, index) => tripMain('pbr.1', index * HOUR));
    assert.deepEqual([...new Set(counts)].sort(), [2, 3]);
    const threes = counts.filter(count => count === 3).length;
    assert.ok(threes > 140 && threes < 260, String(threes));
    assert.equal(tripMain('pbr.1', 5), tripMain('pbr.1', 5));
});

test('저장한 빌드의 땅만 줍고 쿨타임 전에는 다시 못 줍는다', async t => {
    const db = forgeDb(t, ['mktcap.1']), now = golden(Date.UTC(2026, 11, 26), 2);
    const state = await forgeState(db, 'me', now);
    assert.ok(state.lands.includes('mktcap.1'));
    assert.equal(await pickMaterials(db, 'me', ['pbr'], now), 'notOwned');
    const first = await pickMaterials(db, 'me', ['mktcap', 'mktcap'], now) as ForgeView;
    assert.deepEqual([first.materials.leather, first.materials.log, first.trips['mktcap.1']], [tripMain('mktcap.1', 0), 1, now]);
    assert.equal(await pickMaterials(db, 'me', ['mktcap'], now + 23 * HOUR), 'notReady');
    const second = await pickMaterials(db, 'me', ['mktcap'], now + 24 * HOUR) as ForgeView;
    assert.deepEqual([second.materials.leather, second.materials.log], [first.materials.leather + 2, 2]);
    assert.deepEqual(await forgeState(db, 'me', now + 24 * HOUR), second);
});

test('재료 이름을 바꾸기 전에 모은 개수가 그 장비의 새 재료로 이어진다', async t => {
    const db = forgeDb(t, ['mktcap.1']);
    await forgeState(db, 'me');
    const before = { iron: 1, hide: 2, coin: 3, feather: 4, gold: 5, fur: 6, reed: 7, shell: 8, log: 9 };
    for (const [material, count] of Object.entries(before)) await db.prepare('INSERT INTO screener_forge_materials (user_id, material, count) VALUES (?, ?, ?)').bind('me', material, count).run();
    assert.deepEqual((await forgeState(db, 'me')).materials, { yarn: 1, ingot: 2, gem: 3, spring: 4, coins: 5, leather: 6, cloth: 7, shell: 8, log: 9 });
    const made = await craftGear(db, 'me', 'roe') as ForgeView;
    assert.deepEqual([made.gear.roe, made.materials.coins, made.materials.log], [0, 5 - RECIPE.main, 9 - RECIPE.log]);
});

test('화면이 먼저 그린 줍기와 제작은 서버 결과와 같다', async t => {
    const db = forgeDb(t, ['roe.1', 'pbr.1']), start = Date.UTC(2026, 11, 26);
    let shown = await forgeState(db, 'me', start);
    for (const now of [start, start + 24 * HOUR]) {
        shown = pickGears({ ...shown, now }, ['roe', 'pbr'], now);
        assert.deepEqual(await pickMaterials(db, 'me', ['roe', 'pbr'], now), shown);
    }
    assert.deepEqual(pickGears(shown, ['roe'], start + 25 * HOUR), shown);
    assert.deepEqual(await craftGear(db, 'me', 'roe', shown.now), makeGear(shown, 'roe'));
});

test('같은 종류의 땅은 한 번에 주워 땅 수만큼 더 받고 새로 점령한 땅은 다음 차례부터 합쳐진다', async t => {
    const now = Date.UTC(2026, 11, 26), one = await forgeState(forgeDb(t, ['mktcap.1']), 'me', now);
    const db = forgeDb(t, ['mktcap.1', 'mktcap.2']), before = await forgeState(db, 'me', now);
    assert.ok(gearMain({}, before.lands, 'mktcap') >= gearMain({}, one.lands, 'mktcap') + 2);
    const picked = await pickMaterials(db, 'me', ['mktcap'], now) as ForgeView;
    const lands = before.lands.filter(land => landSkill(land) === 'mktcap');
    assert.equal(picked.materials[LAND_MATERIALS.mktcap], gearMain({}, before.lands, 'mktcap'));
    assert.equal(picked.materials.log, lands.length);
    assert.deepEqual(lands.map(land => picked.trips[land]), lands.map(() => now));
    const grown = { ...one, trips: { 'mktcap.1': now }, lands: ['mktcap.1', 'mktcap.2'] as StarNodeId[] };
    assert.deepEqual(pickGears(grown, ['mktcap'], now + HOUR), grown);
    assert.equal(gearReadyAt(grown, 'mktcap'), now + 24 * HOUR);
    assert.equal(pickGears(grown, ['mktcap'], now + 24 * HOUR).materials.log, 2);
});

test('줍기·제작·강화는 두 번만 DB를 오간다', async t => {
    const db = forgeDb(t, ['mktcap.1']), now = Date.UTC(2026, 11, 26);
    await forgeState(db, 'me', now);
    let trips = 0;
    const counted = { ...db, batch: (statements: Parameters<typeof db.batch>[0]) => { trips++; return db.batch(statements); } } as ExpeditionDatabase;
    const spent = async (run: () => Promise<unknown>) => { trips = 0; assert.notEqual(typeof await run(), 'string'); return trips; };
    assert.equal(await spent(() => pickMaterials(counted, 'me', ['mktcap'], now)), 2);
    await pickMaterials(db, 'me', ['mktcap'], now + 24 * HOUR);
    assert.equal(await spent(() => craftGear(counted, 'me', 'mktcap', now)), 2);
    assert.equal(await spent(() => enhanceGear(counted, 'me', 'mktcap', always(0), now)), 2);
});

test('제작은 재료를 한 번만 쓰고 강화 결과는 서버 주사위로 정한다', async t => {
    const db = forgeDb(t, ['mktcap.1']);
    const first = golden(Date.UTC(2026, 11, 26), 3), second = golden(first + 24 * HOUR, 3), third = second + 24 * HOUR;
    await pickMaterials(db, 'me', ['mktcap'], first);
    assert.equal(await craftGear(db, 'me', 'mktcap', first), 'short');
    await pickMaterials(db, 'me', ['mktcap'], second);
    const picked = await pickMaterials(db, 'me', ['mktcap'], third) as ForgeView;
    const gold = tripMain('mktcap.1', 0) + 6;
    assert.equal(picked.materials.leather, gold);
    const made = await craftGear(db, 'me', 'mktcap', third) as ForgeState;
    assert.deepEqual([made.gear.mktcap, made.materials.leather, made.materials.log], [0, gold - 3, 1]);
    assert.equal(await craftGear(db, 'me', 'mktcap', third), 'crafted');
    const once = await enhanceGear(db, 'me', 'mktcap', always(.99), third);
    assert.ok(typeof once !== 'string');
    assert.deepEqual(once.result, { kind: 'success', plus: 1 });
    assert.equal(once.state.materials.leather, gold - 4);
    const twice = await enhanceGear(db, 'me', 'mktcap', always(.99), third);
    assert.ok(typeof twice !== 'string');
    assert.deepEqual(twice.result, { kind: 'kept', plus: 1 });
    assert.equal(twice.state.materials.leather, gold - 6);
    assert.equal(enhanceable(twice.state, 'mktcap'), gold - 6 >= 2);
    assert.equal(await enhanceGear(db, 'me', 'pbr', always(0), third), 'missing');
});

test('과거로 떠나면 쉬는 동안 다시 못 떠나고 먼저 만든 표만 있어도 새 표를 만든다', async t => {
    const db = forgeDb(t, ['mktcap.1']), now = Date.UTC(2026, 11, 26);
    await forgeState(db, 'me', now);
    await db.prepare('DROP TABLE screener_past_trips').run();
    assert.equal((await forgeState(db, 'me', now)).past, 0);
    assert.equal((await leavePast(db, 'me', now) as ForgeView).past, now);
    assert.equal(await leavePast(db, 'me', now + 10 * MINUTE - 1), 'pastNotReady');
    assert.equal((await leavePast(db, 'me', now + 10 * MINUTE) as ForgeView).past, now + 10 * MINUTE);
});

test('기존 검을 보존하고 출석 레벨이 올라가도 같은 검으로 과거 여행 대기 시간을 계산한다', async t => {
    const db = forgeDb(t, ['mktcap.1']), now = Date.UTC(2026, 11, 26);
    await db.prepare("INSERT INTO user_attendance (user_id, xp) VALUES ('me', 240)").run();
    assert.equal((await forgeState(db, 'me', now)).sword, 5);
    await db.prepare("UPDATE user_attendance SET xp = 9999 WHERE user_id = 'me'").run();
    assert.equal((await leavePast(db, 'me', now) as ForgeView).sword, 5);
    assert.equal(await leavePast(db, 'me', now + 10 * MINUTE - 40_001), 'pastNotReady');
    assert.equal((await leavePast(db, 'me', now + 10 * MINUTE - 40_000) as ForgeView).past, now + 10 * MINUTE - 40_000);
});

test('유물은 줍는 개수와 기다리는 시간을 바꾸고 못 찾으면 아무것도 바꾸지 않는다', () => {
    const roe: StarNodeId[] = ['roe.1', 'roe.2'], plain = gearMain({}, roe, 'roe');
    assert.equal(gearMain({}, roe, 'roe', []), plain);
    assert.equal(gearMain({}, roe, 'roe', ['near_ncav', 'ncav']), plain + 3);
    assert.equal(gearMain({}, roe, 'roe', ['quality_value']), plain);
    assert.equal(gearMain({}, [...roe, 'roe.3'], 'roe', ['quality_value']), gearMain({}, [...roe, 'roe.3'], 'roe') + 2);
    assert.equal(gearMain({}, [...roe, 'roe.3'], 'roe', ['profitable_bottom']), 9);
    assert.equal(gearMain({}, [], 'roe', ['ncav', 'quality_value']), 0);
    assert.equal(gearCooldown({ gear: { roe: 9 }, relics: ['low_per', 'cash_quality'] }, 'roe'), 5 * HOUR);
    assert.equal(gearCooldown({ gear: { liquid: 9 }, relics: ['low_per', 'cash_quality'] }, 'liquid'), 3 * HOUR);
    assert.equal(pastCooldown({ gear: {}, sword: 1, relics: ['high_return_value'] }), 9 * MINUTE);
    assert.equal(swordSaving(5, ['balanced_value']), 60_000);
    assert.deepEqual([moreJournalXp([]), moreJournalXp(['graham_number']), moreAttendanceXp([]), moreAttendanceXp(['profitable_value'])], [0, 5, 0, 1]);
});

test('강화 유물은 확률·재료·하락을 도와도 100%를 넘거나 공짜가 되지 않는다', () => {
    assert.deepEqual([successRate(1, ['s_rim']), successRate(5, ['s_rim', 'magic_formula']), successRate(9, ['s_rim', 'magic_formula'])], [100, 83, 38]);
    assert.deepEqual([enhanceCost(1, ['asset_quality']), enhanceCost(9, ['asset_quality'])], [1, 8]);
    assert.deepEqual([failRefund(9), failRefund(9, ['defensive_value']), failRefund(2, ['defensive_value', 'asset_quality'])], [0, 4, 0]);
    assert.deepEqual([5, 6, 7, 8].map(target => losesLevel(target, ['margin_of_safety'])), [false, false, false, true]);
    assert.deepEqual(enhanceResult(6, .99, ['margin_of_safety']), { kind: 'kept', plus: 6 });
});

test('서버는 저장한 빌드에서 유물을 읽고 화면에서 바로 더한 개수와 똑같이 준다', async t => {
    const lands: StarNodeId[] = ['pbr.1', 'per.1', 'profit.1', 'clean.1', 'per.2', 'per.3', 'per.4', 'outlier.1', 'pbr.2', 'pbr.3', 'pbr.4', 'pbr.5', 'pbr.6'];
    const db = forgeDb(t, lands), now = Date.UTC(2027, 0, 1), before = await forgeState(db, 'me', now);
    for (const id of ['low_pbr', 'defensive_value', 'balanced_value'] as const) assert.ok(before.relics.includes(id), id);
    assert.ok(!before.relics.includes('ncav'));
    const picked = await pickMaterials(db, 'me', ['per', 'pbr'], now) as ForgeView;
    assert.deepEqual(picked, pickGears(before, ['per', 'pbr'], now));
    assert.equal(picked.materials.ingot, gearMain({}, before.lands, 'per') + 1);
    await craftGear(db, 'me', 'pbr', now);
    await db.prepare("UPDATE screener_forge_gear SET plus = 3 WHERE gear = 'pbr'").run();
    const { state, result } = await enhanceGear(db, 'me', 'pbr', always(.99), now) as { state: ForgeView; result: unknown };
    assert.deepEqual(result, { kind: 'kept', plus: 3 });
    assert.equal(state.materials.yarn, picked.materials.yarn - RECIPE.main - 2);
});

test('검 강화 재료의 이름은 땅에서 줍는 재료와 겹치지 않는다', async () => {
  const { readFileSync } = await import('node:fs');
  for (const locale of ['ko', 'en', 'ja']) {
    const { forge } = JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), 'utf8')).discovery;
    assert.ok(forge.whetstone);
    assert.ok(!Object.values(forge.materials).includes(forge.whetstone), locale);
  }
});
