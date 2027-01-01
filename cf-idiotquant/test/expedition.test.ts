import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test, { type TestContext } from 'node:test';
import { ATTENDANCE_XP } from '../lib/attendance.ts';
import { checkIn } from '../lib/server/attendance.ts';
import { discoveryCode, PROGRESSION_RECIPE, takeStar } from '../app/(screener)/screener/discovery.ts';
import type { StarNodeId } from '../app/(screener)/screener/starBuild.ts';
import { closeRange, completedThrough, EXPEDITION_XP, expeditionEvents, followExpedition, type ExpeditionPick, type ExpeditionTrip } from '../lib/expedition.ts';
import { departExpedition, expeditionMail, expeditionState, receiveJournal, type ExpeditionDatabase } from '../lib/server/expedition.ts';

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite');
const at = (kst: string) => Date.parse(`${kst}+09:00`);
const pick = (market: 'KR' | 'US', ticker: string): ExpeditionPick => ({ market, ticker, name: ticker, row: {} });
const trip = (departedAt: number, picks: ExpeditionPick[]): ExpeditionTrip =>
    ({ departedAt, build: { code: 'v0:gone', view: 'KR' }, name: '옛 빌드', form: 'warrior', conditions: ['조건 A 와 조건 B 를 함께'], picks });
const closes = (prices: Record<string, number>) => Object.entries(prices).map(([date, price]) => ({ date, price }));

test('종가는 장이 끝난 날만 쓴다', () => {
    assert.equal(completedThrough('KR', at('2026-12-21T15:59')), '2026-12-20');
    assert.equal(completedThrough('KR', at('2026-12-21T16:00')), '2026-12-21');
    assert.equal(completedThrough('US', at('2026-12-22T06:59')), '2026-12-20');
    assert.equal(completedThrough('US', at('2026-12-22T07:00')), '2026-12-21');
    assert.deepEqual(closeRange('KR', at('2026-12-21T09:00'), at('2027-06-01T09:00')), { from: '2026-12-06', through: '2027-01-19' });
});

test('쉬는 날은 세지 않고 다섯 번째 거래일에 돌아온다', () => {
    const away = trip(at('2026-12-23T10:00'), [pick('KR', 'A')]);
    const prices = new Map([['KR:A', closes({ '2026-12-22': 100, '2026-12-23': 102, '2026-12-24': 101, '2026-12-28': 103, '2026-12-29': 104, '2026-12-30': 110, '2027-01-04': 90 })]]);
    assert.equal(followExpedition(away, prices, at('2026-12-23T10:00')).day, 0);
    assert.equal(followExpedition(away, prices, at('2026-12-27T09:00')).day, 2);
    const home = followExpedition(away, prices, at('2026-12-31T09:00'));
    assert.deepEqual([home.home, home.arrivedToday, home.picks[0].base, home.picks[0].closes.at(-1)], [true, true, 100, 110]);
    const later = followExpedition(away, prices, at('2027-01-05T09:00'));
    assert.deepEqual([later.home, later.arrivedToday, later.picks[0].closes.at(-1)], [true, false, 110]);
});

test('두 시장을 함께 보내면 국내 거래일로 세고 미국은 그 전날 밤까지의 종가를 쓴다', () => {
    const away = trip(at('2026-12-21T20:00'), [pick('KR', 'A'), pick('US', 'B')]);
    const path = followExpedition(away, new Map([
        ['KR:A', closes({ '2026-12-21': 100, '2026-12-22': 101 })], ['US:B', closes({ '2026-12-20': 50, '2026-12-21': 55, '2026-12-22': 99 })],
    ]), at('2026-12-22T17:00'));
    assert.deepEqual(path.picks.map(item => [item.base, item.closes]), [[100, [101]], [50, [55]]]);
});

test('편지는 조건을 벗어난 종목을 먼저, 한 번만 알리고 아니면 가장 크게 움직인 종목을 알린다', () => {
    const away = trip(at('2026-12-21T09:00'), [pick('KR', 'A'), pick('KR', 'B')]);
    const path = followExpedition(away, new Map([
        ['KR:A', closes({ '2026-12-18': 100, '2026-12-21': 105, '2026-12-22': 106, '2026-12-23': 106 })],
        ['KR:B', closes({ '2026-12-18': 100, '2026-12-21': 90, '2026-12-22': 95, '2026-12-23': 95 })],
    ]), at('2026-12-23T17:00'));
    const events = expeditionEvents(path, (_, price) => price > 100 ? ['상한'] : null);
    assert.deepEqual(events.map(event => event.kind === 'quiet' ? 'quiet' : `${event.kind}:${event.name}`), ['out:A', 'move:B', 'quiet']);
    assert.deepEqual(expeditionEvents(path, () => null).map(event => event.kind), ['move', 'move', 'quiet']);
});

const CHEAP = discoveryCode('KR', takeStar(PROGRESSION_RECIPE, 'pbr.1', 60, 'KR'));
const DAYS = ['2026-12-18', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-28'];
const PRICES: Record<string, number[]> = { A: [1000, 1010, 1050, 1000, 990, 1100], B: [1000, 990, 9000, 9000, 9000, 9000], '069500': [100, 100, 101, 101, 102, 102] };

function setup(t: TestContext) {
    const sqlite = new DatabaseSync(':memory:');
    sqlite.exec("CREATE TABLE users (id TEXT PRIMARY KEY); INSERT INTO users VALUES ('me'), ('you')");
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
        const results = [];
        for (const statement of statements) results.push(await statement.all());
        return results;
    } } as unknown as ExpeditionDatabase;
    const previous = process.env.NEXT_PUBLIC_API_URL;
    process.env.NEXT_PUBLIC_API_URL = 'https://market.example';
    const real = process.env;
    process.env = { ...real, DB: db } as unknown as NodeJS.ProcessEnv;
    t.after(() => {
        process.env = real;
        if (previous === undefined) delete process.env.NEXT_PUBLIC_API_URL; else process.env.NEXT_PUBLIC_API_URL = previous;
        sqlite.close();
    });
    let failing = false;
    t.mock.method(globalThis, 'fetch', async (input: string | URL) => {
        const url = new URL(String(input));
        if (url.pathname === '/scan/daily') return Response.json({ data: ['A', 'B'].map((ticker, index) => ({
            ticker, name: `${ticker}전자`, scan_date: '20261212', last_price: 1000, pbr: .3 + index / 100, per: 5, ncav_ratio: 1.2, market_cap: 1e11, net_income: 1e9, acml_tr_pbmn: 1e10, strategies: [],
        })) });
        if (failing) return new Response(null, { status: 502 });
        const ticker = url.searchParams.get('PDNO')!, through = url.searchParams.get('FID_INPUT_DATE_2')!;
        return Response.json({ rt_cd: '0', output2: DAYS.flatMap((date, index) => date.replaceAll('-', '') <= through ? [{ stck_bsop_date: date.replaceAll('-', ''), stck_clpr: String(PRICES[ticker][index]) }] : []) });
    });
    return { db, sqlite, fail: () => { failing = true; } };
}

test('원정을 보내고 편지를 받고 일지를 읽으면 결과와 상관없이 한 번만 자란다', async t => {
    const { db, sqlite } = setup(t), left = at('2026-12-21T10:00'), build = { code: CHEAP, view: 'KR' as const };
    assert.equal((await expeditionMail(db, 'me', 'ko', left)), null);
    assert.equal(await departExpedition(db, 'me', build, 'ko', left), 'departed');
    assert.equal(await departExpedition(db, 'me', build, 'ko', left), 'away');
    assert.equal((sqlite.prepare("SELECT code FROM user_screener_builds WHERE user_id = 'me'").get() as { code: string }).code, `v4:${CHEAP}`);

    const started = await expeditionMail(db, 'me', 'ko', left);
    assert.deepEqual([started?.subject, started?.action, started?.preference], ['원정을 떠났어요', null, `KR:${CHEAP}`]);
    const second = await expeditionMail(db, 'me', 'ko', at('2026-12-23T09:00'));
    assert.match(second!.subject!, /^원정 2일째 · B전자, 조건 밖으로 나갔어요$/);
    assert.match(second!.text, /벗어난 조건 .*PBR/);
    assert.equal(second!.action, null);
    assert.deepEqual(second!.since!.changes, { 'KR:A': '+5.0%', 'KR:B': '+800.0%' });
    assert.equal(await receiveJournal(db, 'me', 'ko', at('2026-12-23T09:00')), null);

    const arrived = at('2026-12-29T09:00');
    assert.equal((await expeditionMail(db, 'me', 'ko', arrived))?.subject, '다녀왔어요! 일지를 가져왔어요');
    assert.deepEqual(await receiveJournal(db, 'me', 'ko', arrived), { xp: EXPEDITION_XP, gained: EXPEDITION_XP });
    assert.equal(await receiveJournal(db, 'me', 'ko', arrived), null);
    const { trip: active, journals: [journal] } = await expeditionState(db, 'me', 'ko', arrived);
    assert.equal(active, null);
    assert.deepEqual(journal.rows.map(row => [row.ticker, row.out]), [['A', false], ['B', true]]);
    assert.equal(journal.index?.name, 'KODEX 200');
    assert.equal(journal.build?.code, CHEAP);
    assert.deepEqual((await expeditionState(db, 'you', 'ko', arrived)).journals, []);
    assert.equal((await expeditionMail(db, 'me', 'en', arrived))?.title, 'Resting at the castle.');
});

test('지도가 바뀌어 빌드 코드를 못 읽어도 떠난 원정은 편지와 일지까지 끝난다', async t => {
    const { db, sqlite } = setup(t), left = at('2026-12-21T10:00'), arrived = at('2026-12-29T09:00');
    await departExpedition(db, 'me', { code: CHEAP, view: 'KR' }, 'ko', left);
    const stored = JSON.parse((sqlite.prepare('SELECT trip FROM screener_expeditions').get() as { trip: string }).trip) as ExpeditionTrip;
    sqlite.prepare('UPDATE screener_expeditions SET trip = ?').run(JSON.stringify({ ...stored, build: { code: 'v3:unknown-map', view: 'KR' }, conditions: ['NCAV 1배 이상이면서 시총 500억 이하'] }));

    const letter = await expeditionMail(db, 'me', 'ko', at('2026-12-23T09:00'));
    assert.match(letter!.subject!, /^원정 2일째 · B전자, 809\.1% 올랐어요$/);
    assert.equal(letter!.preference, null);
    assert.ok(await receiveJournal(db, 'me', 'ko', arrived));
    const { journals: [journal] } = await expeditionState(db, 'me', 'ko', arrived);
    assert.deepEqual([journal.build, journal.conditions], [null, ['NCAV 1배 이상이면서 시총 500억 이하']]);
});

test('가격을 못 불러오면 하루를 세지 않고 실패로 알린다', async t => {
    const { db, fail } = setup(t), left = at('2026-12-21T10:00');
    await departExpedition(db, 'me', { code: CHEAP, view: 'KR' }, 'ko', left);
    fail();
    await assert.rejects(expeditionState(db, 'me', 'ko', left), /expedition_prices_unavailable/);
});

test('저장한 빌드에 지혜의 책과 용기의 훈장이 있으면 원정과 출석 경험이 더 오른다', async t => {
    const { db, sqlite } = setup(t), left = at('2026-12-21T10:00');
    const save = (lands: StarNodeId[]) => sqlite.prepare("UPDATE user_screener_builds SET code = ? WHERE user_id = 'me'")
        .run(`v4:${discoveryCode('KR', lands.reduce((recipe, land) => takeStar(recipe, land, 99, 'KR'), PROGRESSION_RECIPE))}`);
    assert.equal(await departExpedition(db, 'me', { code: CHEAP, view: 'KR' }, 'ko', left), 'departed');
    save(['pbr.1', 'profit.1', 'graham.1']);
    assert.deepEqual(await receiveJournal(db, 'me', 'ko', at('2026-12-29T09:00')), { xp: EXPEDITION_XP + 5, gained: EXPEDITION_XP + 5 });
    assert.equal((await checkIn('me', '2026-12-29'))?.gained, ATTENDANCE_XP);
    save(['per.1', 'per.2', 'per.3', 'per.4', 'per.5', 'per.6', 'profit.1', 'roe.1', 'roe.2', 'roe.3', 'roe.4', 'roe.5', 'roe.6']);
    assert.equal((await checkIn('me', '2026-12-30'))?.gained, ATTENDANCE_XP + 1);
    assert.equal((await checkIn('me', '2026-12-30'))?.gained, 0);
});
