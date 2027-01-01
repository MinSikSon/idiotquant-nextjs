import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test, { type TestContext } from 'node:test';
import { discoveryCode, PROGRESSION_RECIPE, recipeNodes, takeStar } from '../app/(screener)/screener/discovery.ts';
import { holeHeight, paintHole } from '../app/(screener)/screener/land/blackHole.ts';
import { cellCenter, LAND_CELLS } from '../app/(screener)/screener/land/grid.ts';
import { isMapEnd, portalsOf, reachesMapEnd, type Ranking, type WorldMe } from '../app/(screener)/screener/land/worldRules.ts';
import { placeMiniature, worldLayout } from '../app/(screener)/screener/land/worldView.ts';
import { STAR_NODES, starPath, type StarNodeId } from '../app/(screener)/screener/starBuild.ts';
import type { ExpeditionDatabase } from '../lib/server/expedition.ts';
import { enterWorld, isWorldOpen, joinRanking, RANKS_SHOWN, showName, SNAPSHOT_MS } from '../lib/server/world.ts';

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
const enter = async (db: ExpeditionDatabase, userId: string, now = NOW) => await enterWorld(db, userId, now) as WorldMe;
const join = async (db: ExpeditionDatabase, userId: string, now = NOW) => await joinRanking(db, userId, 'lands', now) as Ranking;

test('맵 끝은 맨 바깥 줄의 땅 17곳이고 기본 7포인트로 모두 닿는다', () => {
    const ends = STAR_NODES.filter(node => isMapEnd(node.id));
    assert.equal(ends.length, 17);
    for (const { id } of ends) assert.ok(starPath(new Set(), id)!.length <= 7, id);
    assert.equal(reachesMapEnd(['pbr.1', 'pbr.2']), false);
    assert.equal(reachesMapEnd(['pbr.1', 'pbr.9']), true);
});

test('포탈은 맵 끝 땅에 맞닿은 빈 칸에 뜨고 어떤 땅과도 겹치지 않는다', () => {
    const taken = new Set(Object.values(LAND_CELLS).map(cell => JSON.stringify(cellCenter(cell))));
    for (const { id } of STAR_NODES.filter(node => isMapEnd(node.id))) {
        const portals = portalsOf(['pbr.1', id]);
        assert.equal(portals.length, 1, id);
        assert.equal(taken.has(JSON.stringify(portals[0].at)), false, id);
    }
    assert.deepEqual(portalsOf(['pbr.1']), []);
});

test('블랙홀은 가운데가 검고 둘레가 빛나며 시간이 지나면 움직인다', () => {
    const width = 120, height = holeHeight(width);
    const shot = (now: number) => { const image = { width, height, data: new Uint8ClampedArray(width * height * 4) } as ImageData; paintHole(image, 'ember', now); return image.data; };
    const first = shot(0), middle = (height / 2 - 8) * width + width / 2;
    assert.ok(first[middle * 4] < 20 && first[middle * 4 + 3] === 255);
    assert.ok(first.some((value, index) => index % 4 === 0 && value > 240));
    assert.notDeepEqual(first, shot(900));
});

test('축약 지도는 어느 포탈로 들어와도 정해진 자리 안에 들어가고 캐릭터는 들어온 칸에 선다', () => {
    const picture = { left: 0, top: -60, width: 1500, height: 1500 };
    for (const size of [{ width: 375, height: 667 }, { width: 390, height: 844 }, { width: 1440, height: 810 }]) {
        const { home } = worldLayout(size), inside = (x: number, y: number) => x >= home.left - 40 && x <= home.left + home.width + 40 && y >= home.top - 40 && y <= home.top + home.height + 40;
        for (const { id } of STAR_NODES.filter(node => isMapEnd(node.id))) {
            const { map, hero, gate } = placeMiniature({ lands: ['root', id], door: id }, picture, home);
            assert.ok(map.width <= home.width + .1 && map.height <= home.height + .1, id);
            assert.ok(gate && inside(gate.x, gate.y) && inside(hero.x, hero.y), id);
            assert.ok(Math.hypot(gate.x - hero.x, gate.y - hero.y) > 30, id);
        }
        assert.equal(placeMiniature({ lands: ['root', 'pbr.1'] }, picture, home).gate, undefined);
    }
});

test('맵 끝에 닿은 빌드를 저장해야 열리고 한 번 열리면 빌드를 비워도 닫히지 않는다', async t => {
    const { db, save } = worldDb(t);
    assert.equal(await isWorldOpen(db, 'me'), false);
    assert.equal(await enterWorld(db, 'me', NOW), 'closed');
    save('me', ['pbr.2']);
    assert.equal(await joinRanking(db, 'me', 'lands', NOW), 'closed');
    save('me', ['pbr.9']);
    assert.equal((await enter(db, 'me')).hasName, false);
    assert.equal(await isWorldOpen(db, 'me'), true);
    save('me', []);
    assert.notEqual(await enterWorld(db, 'me', NOW), 'closed');
});

test('블랙홀을 누른 사람만 누른 랭킹에 오른다', async t => {
    const { db, save, sqlite } = worldDb(t);
    save('me', ['pbr.9']);
    save('you', ['pbr.9', 'per.1']);
    await enter(db, 'you');
    assert.deepEqual((await join(db, 'me')).top.map(row => row.isMe), [true]);
    assert.deepEqual({ ...sqlite.prepare("SELECT level, gear FROM world_heroes WHERE user_id = 'me'").get() }, { level: null, gear: null });
    const mine = (await join(db, 'you', NOW + 1)).mine;
    assert.equal(mine.rank, 1);
    const later = await join(db, 'me', NOW + SNAPSHOT_MS);
    assert.deepEqual([later.mine.rank, later.top.map(row => [row.rank, row.isMe])], [2, [[1, false], [2, true]]]);
    assert.doesNotMatch(JSON.stringify(later), /"you"|"me"/);
});

test('등록한 기록은 월드맵에 다시 들어오면 새로워진다', async t => {
    const { db, save, sqlite } = worldDb(t);
    const before = save('me', ['pbr.9']).length;
    assert.equal((await join(db, 'me')).mine.score, before);
    const after = save('me', ['pbr.9', 'per.2']).length;
    await enter(db, 'me', NOW + 1);
    assert.equal(sqlite.prepare("SELECT lands FROM world_heroes WHERE user_id = 'me'").get()?.lands, after);
});

test('5분 안에는 모두의 기록을 다시 읽지 않고, 상위 10명 밖이어도 내 순위를 안다', async t => {
    const { db, save, queries } = worldDb(t);
    for (let index = 0; index < RANKS_SHOWN + 2; index++) { save(`user-${index}`, ['pbr.9', 'per.1']); await join(db, `user-${index}`, NOW + index); }
    save('me', ['pbr.9']);
    await join(db, 'me', NOW + SNAPSHOT_MS + 50);
    const all = (query: string) => /FROM world_heroes ORDER BY/.test(query);
    queries.length = 0;
    for (let visit = 1; visit <= 20; visit++) await join(db, 'me', NOW + SNAPSHOT_MS + 50 + visit);
    assert.equal(queries.filter(all).length, 0);
    assert.equal(queries.filter(query => /^INSERT/.test(query)).length, 0);
    const { top, mine } = await join(db, 'me', NOW + SNAPSHOT_MS * 2 + 50);
    assert.equal(queries.filter(all).length, 1);
    assert.deepEqual([top.length, top.some(row => row.isMe), mine.rank], [RANKS_SHOWN, false, RANKS_SHOWN + 3]);
});

test('별명은 켠 사람만 보이고 끄면 바로 사라진다', async t => {
    const { db, save, nickname } = worldDb(t);
    save('me', ['pbr.9']);
    save('you', ['per.11']);
    assert.equal(await showName(db, 'you', true), 'closed');
    await join(db, 'you');
    assert.equal(await showName(db, 'you', true), 'nameless');
    nickname('you', '도토리');
    const nameOfYou = async (now: number) => (await join(db, 'me', now)).top.find(row => !row.isMe)?.name;
    assert.equal(await nameOfYou(NOW + SNAPSHOT_MS), null);
    assert.deepEqual(await showName(db, 'you', true), { isNamed: true });
    assert.equal(await nameOfYou(NOW + SNAPSHOT_MS * 2), '도토리');
    await showName(db, 'you', false);
    assert.equal(await nameOfYou(NOW + SNAPSHOT_MS * 2 + 1), null);
});
