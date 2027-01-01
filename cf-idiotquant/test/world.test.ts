import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test, { type TestContext } from 'node:test';
import { discoveryCode, PROGRESSION_RECIPE, recipeNodes, takeStar } from '../app/(screener)/screener/discovery.ts';
import { conditionOf, GROWING, isSea } from '../app/(screener)/screener/land/realm.ts';
import type { LandId } from '../app/(screener)/screener/land/grid.ts';
import { isMapEnd, landsOf, reachesMapEnd, standsOn, VILLAGES, villageStage, type WorldView } from '../app/(screener)/screener/land/worldRules.ts';
import { STAR_NODES, starPath, type StarNodeId } from '../app/(screener)/screener/starBuild.ts';
import type { ExpeditionDatabase } from '../lib/server/expedition.ts';
import { changeLook, enterWorld, HEROES_SHOWN, isWorldOpen, SNAPSHOT_MS } from '../lib/server/world.ts';

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite');
const NOW = Date.UTC(2027, 0, 1);

function worldDb(t: TestContext) {
    const sqlite = new DatabaseSync(':memory:'), queries: string[] = [];
    sqlite.exec('CREATE TABLE users (id TEXT PRIMARY KEY); CREATE TABLE user_screener_builds (user_id TEXT PRIMARY KEY, code TEXT NOT NULL, view TEXT NOT NULL)');
    const prepare = (query: string) => {
        let values: (string | number)[] = [];
        const ready = () => { queries.push(query); return sqlite.prepare(query); };
        const self = {
            bind(...next: unknown[]) { values = next as (string | number)[]; return self; },
            async run() { return ready().run(...values); },
            async first() { return ready().get(...values) ?? null; },
            async all() { return { results: ready().all(...values) }; },
        };
        return self;
    };
    const db = { prepare, async batch(statements: ReturnType<typeof prepare>[]) { const results = []; for (const statement of statements) results.push(await statement.all()); return results; } } as unknown as ExpeditionDatabase;
    const save = (userId: string, lands: StarNodeId[]) => {
        const recipe = lands.reduce((recipe, land) => takeStar(recipe, land, 99, 'KR'), PROGRESSION_RECIPE);
        sqlite.prepare('INSERT OR IGNORE INTO users VALUES (?)').run(userId);
        sqlite.prepare("INSERT OR REPLACE INTO user_screener_builds VALUES (?, ?, 'KR')").run(userId, `v4:${discoveryCode('KR', recipe)}`);
        return [...recipeNodes(recipe)];
    };
    const nickname = (userId: string, name: string) => {
        sqlite.exec('CREATE TABLE IF NOT EXISTS user_nicknames (user_id TEXT PRIMARY KEY, nickname TEXT NOT NULL)');
        sqlite.prepare('INSERT INTO user_nicknames VALUES (?, ?)').run(userId, name);
    };
    t.after(() => sqlite.close());
    return { db, sqlite, save, nickname, queries };
}
const enter = async (db: ExpeditionDatabase, userId: string, now = NOW) => await enterWorld(db, userId, now) as WorldView;

test('맵 끝은 맨 바깥 줄의 땅 17곳이고 기본 7포인트로 모두 닿는다', () => {
    const ends = STAR_NODES.filter(node => isMapEnd(node.id));
    assert.equal(ends.length, 17);
    for (const { id } of ends) assert.ok(starPath(new Set(), id)!.length <= 7, id);
    assert.equal(reachesMapEnd(['pbr.1', 'pbr.2']), false);
    assert.equal(reachesMapEnd(['pbr.1', 'pbr.9']), true);
});

test('마을은 건물이 자라는 조건마다 하나이고 캐릭터는 바다에 서지 않는다', () => {
    assert.deepEqual(new Set(VILLAGES.map(village => village.condition)), new Set((Object.keys(GROWING) as LandId[]).map(conditionOf)));
    assert.deepEqual([19, 20, 99, 100].map(villageStage), [0, 1, 1, 2]);
    assert.equal(isSea(standsOn(['pbr.1', 'liquid.1'])), false);
    assert.equal(standsOn(['liquid.1']), 'root');
});

test('맵 끝에 닿은 빌드를 저장해야 열리고 한 번 열리면 빌드를 비워도 닫히지 않는다', async t => {
    const { db, save } = worldDb(t);
    assert.equal(await isWorldOpen(db, 'me'), false);
    assert.equal(await enterWorld(db, 'me', NOW), 'closed');
    save('me', ['pbr.2']);
    assert.equal(await enterWorld(db, 'me', NOW), 'closed');
    const lands = save('me', ['pbr.9']);
    const world = await enter(db, 'me');
    assert.deepEqual([world.members, world.me.lands, new Set(world.me.owned)], [1, lands.length, new Set(lands)]);
    assert.equal(await isWorldOpen(db, 'me'), true);
    save('me', []);
    assert.equal((await enter(db, 'me', NOW + 1)).me.lands, 0);
});

test('같은 땅은 사람마다 한 번만 세고 모두의 땅을 더한다', async t => {
    const { db, save } = worldDb(t);
    save('me', ['pbr.9']);
    save('you', ['pbr.9', 'per.1']);
    await enter(db, 'me');
    await enter(db, 'you', NOW + 1);
    for (let again = 0; again < 3; again++) await enter(db, 'me', NOW + 2);
    const world = await enter(db, 'me', NOW + SNAPSHOT_MS);
    assert.deepEqual([world.members, world.lands['pbr.9'], world.lands['per.1']], [2, 2, 1]);
    assert.equal(landsOf(world.lands, 'per'), 1);
});

test('5분 안에는 모두의 빌드를 다시 읽지 않고 한 줄만 나눠 쓴다', async t => {
    const { db, save, queries } = worldDb(t);
    save('me', ['pbr.9']);
    await enter(db, 'me');
    queries.length = 0;
    for (let visit = 1; visit <= 20; visit++) await enter(db, 'me', NOW + visit);
    assert.equal(queries.filter(query => query === 'SELECT lands FROM world_members').length, 0);
    assert.equal(queries.filter(query => /^INSERT/.test(query)).length, 0);
    await Promise.all([enter(db, 'me', NOW + SNAPSHOT_MS), enter(db, 'me', NOW + SNAPSHOT_MS)]);
    assert.equal(queries.filter(query => query === 'SELECT lands FROM world_members').length, 1);
});

test('캐릭터는 30명까지 보이고 내 캐릭터와 계정 번호는 섞이지 않는다', async t => {
    const { db, save } = worldDb(t);
    for (let index = 0; index < HEROES_SHOWN + 5; index++) { save(`user-${index}`, ['pbr.9']); await enter(db, `user-${index}`, NOW + index); }
    const world = await enter(db, 'user-34', NOW + SNAPSHOT_MS + 100);
    assert.equal(world.members, HEROES_SHOWN + 5);
    assert.equal(world.heroes.length, HEROES_SHOWN - 1);
    assert.doesNotMatch(JSON.stringify(world), /user-\d/);
});

test('별명은 켠 사람만 보이고 끄면 바로 사라진다', async t => {
    const { db, save, nickname } = worldDb(t);
    save('me', ['pbr.9']);
    save('you', ['per.11']);
    assert.equal(await changeLook(db, 'you', { isNamed: true }, NOW), 'closed');
    await enter(db, 'you');
    assert.equal(await changeLook(db, 'you', { isNamed: true }, NOW), 'nameless');
    nickname('you', '도토리');
    assert.equal((await enter(db, 'me', NOW + SNAPSHOT_MS)).heroes[0].name, null);
    assert.deepEqual(await changeLook(db, 'you', { isNamed: true, greeting: 'hello' }, NOW), { isNamed: true, greeting: 'hello' });
    const shown = await enter(db, 'me', NOW + SNAPSHOT_MS * 2);
    assert.deepEqual([shown.heroes[0].name, shown.heroes[0].greeting], ['도토리', 'hello']);
    await changeLook(db, 'you', { isNamed: false }, NOW);
    assert.equal((await enter(db, 'me', NOW + SNAPSHOT_MS * 2 + 1)).heroes[0].name, null);
});
