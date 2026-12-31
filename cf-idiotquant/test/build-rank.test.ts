import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test, { type TestContext } from 'node:test';
import { discoveryCode, PROGRESSION_RECIPE, takeStar } from '../app/(screener)/screener/discovery.ts';
import { storedScreenerBuildCode } from '../app/(screener)/screener/savedBuild.ts';
import { rankBuild, spreadOf, topPercent, type RankAnswer } from '../lib/buildRank.ts';
import { CREATE_BUILD_RANKS, storeBuildRanks } from '../lib/buildRankStore.ts';
import type { RecordedStop } from '../lib/pastTrip.ts';
import { buildRankAnswer, readPickSize } from '../lib/server/buildRank.ts';

const MONTHS = ['2026-08', '2026-09', '2026-10'];
const marks = Array.from({ length: 1001 }, (_, step) => step * 4 - 2000);
const period = (from: string, to: string, everyone = .01) => ({ from, to, everyone, marks });
const answer = (savedDay: string | null = null): RankAnswer => ({ savedDay, periods: [
    period('2026-08', '2026-09'), period('2026-08', '2026-11', .05), period('2026-09', '2026-10'), period('2026-09', '2026-11', .03), period('2026-10', '2026-11'),
] });
const visit = (month: string, change: number, found = 5): RecordedStop => ({
    month, from: `${month.replace('-', '')}30`, to: 'next', kind: 'visited', found, everyone: 0,
    picks: Array.from({ length: found }, (_, index) => ({ ticker: `${index}`, name: `${index}`, was: 1, now: 1, converted: false, kind: 'price' as const, change })),
});
const stops = [visit('2026-08', .1), visit('2026-09', -.1), visit('2026-10', 0), visit('2026-11', .5)];
const ranked = (saved: string | null = null) => {
    const rank = rankBuild(stops, 5, answer(saved));
    assert.ok(rank.kind === 'ranked');
    return rank;
};

test('달마다의 순위와 이어 본 순위를 수익이 더 높은 빌드의 비율로 매기고 오늘까지의 달은 넣지 않는다', () => {
    const { year, months } = ranked();
    assert.deepEqual(months.map(({ month }) => month), MONTHS);
    assert.deepEqual(months.map(({ higher }) => topPercent(higher)), [25, 75, 50]);
    assert.ok(Math.abs(year.mine - (1.1 * .9 - 1)) < 1e-12);
    assert.deepEqual([year.everyone, year.middle, topPercent(year.higher)], [.05, 0, 53]);
    assert.deepEqual([topPercent(0), topPercent(1), topPercent(.2001)], [1, 100, 21]);
});

test('저장한 날 뒤에 시작한 달부터만 저장한 뒤의 순위로 친다', () => {
    assert.equal(ranked().since, null);
    assert.equal(ranked('20261031').since, null);
    const since = ranked('20260901').since;
    assert.ok(since && since.month === '2026-09' && since.everyone === .03 && Math.abs(since.mine + .1) < 1e-12);
    assert.equal(ranked('20260930').since?.month, '2026-09');
});

test('종목이 모자라거나 지나친 달이 있으면 순위를 매기지 않고, 기록과 순위의 달이 다르면 준비 중으로 둔다', () => {
    const few = rankBuild([visit('2026-08', .1, 4), ...stops.slice(1)], 3, answer());
    assert.ok(few.kind === 'unranked');
    assert.deepEqual([few.short, few.skipped, few.months.map(({ found }) => found)], [1, 0, [4, 5, 5]]);
    const skipped = rankBuild([{ month: '2026-08', from: '20260830', to: '20260930', kind: 'skipped', missing: ['세금'] }, ...stops.slice(1)], 5, answer());
    assert.ok(skipped.kind === 'unranked' && skipped.skipped === 1);
    assert.equal(rankBuild(stops, 5, { periods: [], savedDay: null }).kind, 'preparing');
    assert.equal(rankBuild(stops.slice(1), 5, answer()).kind, 'preparing');
});

test('분포 막대를 모두 더하면 전체 빌드이고 범위 밖은 양끝 막대에 넣는다', () => {
    const bars = spreadOf(marks, -.1, .1, .05);
    assert.deepEqual(bars.map(bar => Math.round(bar * 1000) / 1000), [.375, .125, .125, .375]);
    assert.ok(spreadOf(Array(1001).fill(0), -.1, .1, .05).every(Number.isFinite));
});

function database(t: TestContext) {
    type Row = Record<string, unknown>;
    const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as { DatabaseSync: new (path: string) => { exec: (sql: string) => void; prepare: (sql: string) => { all: (...values: unknown[]) => Row[] } } };
    const sqlite = new DatabaseSync(':memory:');
    const prepare = (sql: string, values: unknown[] = []) => ({
        bind: (...next: unknown[]) => prepare(sql, next),
        first: async () => sqlite.prepare(sql).all(...values)[0] ?? null,
        all: async () => ({ results: sqlite.prepare(sql).all(...values) }),
    });
    const env = process.env as Record<string, unknown>;
    Object.defineProperty(process, 'env', { configurable: true, writable: true, value: { ...env, DB: { prepare } } });
    t.after(() => Object.defineProperty(process, 'env', { configurable: true, writable: true, value: env }));
    sqlite.exec('CREATE TABLE user_screener_builds (user_id TEXT PRIMARY KEY, code TEXT NOT NULL, view TEXT NOT NULL, updated_at INTEGER NOT NULL)');
    return sqlite;
}

test('저장된 순위를 종목 수에 맞게 읽고, 지금 빌드를 저장했을 때만 한국 날짜로 저장한 날을 알린다', async t => {
    const sqlite = database(t), code = discoveryCode('KR', takeStar(PROGRESSION_RECIPE, 'pbr.1', 60, 'KR')), other = discoveryCode('KR', takeStar(PROGRESSION_RECIPE, 'roe.1', 60, 'KR'));
    assert.deepEqual(await buildRankAnswer('me', 5, code), { periods: [], savedDay: null });
    sqlite.exec(CREATE_BUILD_RANKS);
    const [store] = storeBuildRanks('KR', '20261111', [{ size: 3, builds: 9, periods: [period('2026-08', '2026-09', .5)] }, { size: 5, builds: 9, periods: [period('2026-08', '2026-09')] }]);
    sqlite.prepare(store.sql).all(...store.params);
    sqlite.prepare('INSERT INTO user_screener_builds VALUES (?, ?, ?, ?)').all('me', storedScreenerBuildCode({ code, view: 'KR' }), 'KR', Date.UTC(2026, 8, 1, 16) / 1000);
    assert.deepEqual(await buildRankAnswer('me', 5, code), { periods: [period('2026-08', '2026-09')], savedDay: '20260902' });
    assert.equal((await buildRankAnswer('me', 5, other)).savedDay, null);
    assert.equal((await buildRankAnswer('you', 5, code)).savedDay, null);
    assert.deepEqual([readPickSize('5'), readPickSize('4'), readPickSize(null)], [5, undefined, undefined]);
});
