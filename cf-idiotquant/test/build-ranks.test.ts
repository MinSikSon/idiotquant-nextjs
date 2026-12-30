import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { EMPTY_BUILD } from '../app/(screener)/screener/build.ts';
import { PROGRESSION_RECIPE, PROGRESSION_SKILLS, topDiscovery } from '../app/(screener)/screener/discovery.ts';
import { FEWEST_FOUND, MARK_SCALE } from '../lib/buildRank.ts';
import { buildRanks, RANKED_CONDITIONS } from '../lib/buildRanks.ts';
import { CREATE_BUILD_RANKS, lastStoredDay, storeBuildRanks, type Statement } from '../lib/buildRankStore.ts';
import { changeIn, meanChange, pastOutcome, PICK_SIZES, type ScanStock } from '../lib/pastTrip.ts';

type Database = { prepare: (sql: string) => { all: (...params: string[]) => Record<string, unknown>[] } };
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as { DatabaseSync: new (path: string) => Database };
const NAMES = ['2026-08', '2026-09', '2026-10'], DAYS = ['20260831', '20260930', '20261030'];
let seed = 11;
const random = (from: number, to: number) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return from + (to - from) * seed / 2147483648;
};
const PRICES = Array.from({ length: 36 }, () => DAYS.map(() => Math.round(random(700, 1400))));
const scans: ScanStock[][] = DAYS.map((day, month) => PRICES.flatMap((prices, index) => month === 2 && index === 4 ? [] : [{
    ticker: String(100000 + index * 10), name: index % 9 ? `${index}전자` : `${index}홀딩스`, period_end_date: day,
    last_price: prices[month], lstn_stcn: 1e7, market_cap: random(300, 950), pbr: random(.75, 1.3), per: random(13.2, 18),
    eps: index % 4 ? 100 : -100, bps: 1000, net_income: index % 4 ? 1 : -1, ncav_ratio: random(.3, .85), strategies: [],
}]));

function everyBuild() {
    let builds = [{ ...EMPTY_BUILD }];
    for (const id of RANKED_CONDITIONS) {
        const most = PROGRESSION_SKILLS.find(skill => skill.id === id)!.levels('KR').length;
        builds = builds.flatMap(build => Array.from({ length: most + 1 }, (_, level) => ({ ...build, [id]: level })).filter(candidate =>
            scans.slice(0, 2).every(rows => topDiscovery(rows, 'KR', { ...PROGRESSION_RECIPE, build: candidate }).total >= FEWEST_FOUND)));
    }
    return builds;
}

test('모든 조합의 순위 눈금이 앱이 고른 종목을 하나씩 계산한 결과와 같다', () => {
    const maps = scans.map(rows => new Map(rows.map(row => [String(row.ticker), row])));
    const outcome = (month: number, row: ScanStock) => {
        const ticker = String(row.ticker);
        return pastOutcome(row, maps[month + 1].get(ticker), maps[month - 1]?.get(ticker), month === 0 ? [maps[2].get(ticker)] : []).result;
    };
    const builds = everyBuild(), ranks = buildRanks(NAMES, scans);
    assert.ok(builds.length > 200, `${builds.length}`);
    const chosen = builds.map(build => [0, 1].map(month => topDiscovery(scans[month], 'KR', { ...PROGRESSION_RECIPE, build }).ranked.map(({ row }) => outcome(month, row))));
    for (const { size, builds: distinct, periods } of ranks) {
        const runs = new Map(chosen.flatMap(months => {
            const run = months.map(results => meanChange(results.slice(0, size)));
            return run.every(change => change !== null) ? [[run.map(change => Math.round(change * 1e6)).join(), run] as const] : [];
        }));
        assert.equal(distinct, runs.size);
        assert.deepEqual(periods.map(({ from, to }) => [from, to]), [['2026-08', '2026-09'], ['2026-08', '2026-10'], ['2026-09', '2026-10']]);
        const totals = [...runs.values()].map(([first, second]) => [first, (1 + first) * (1 + second) - 1, second]);
        periods.forEach(({ marks, everyone }, index) => {
            const sorted = totals.map(total => total[index]).sort((a, b) => a - b);
            assert.equal(marks.length, 1001);
            assert.ok(Math.abs(marks[0] - sorted[0] * MARK_SCALE) <= 1 && Math.abs(marks[1000] - sorted.at(-1)! * MARK_SCALE) <= 1);
            const middle = (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.ceil((sorted.length - 1) / 2)]) / 2;
            assert.ok(Math.abs(marks[500] - middle * MARK_SCALE) <= 1);
            const all = [0, 1].map(month => meanChange(scans[month].map(row => outcome(month, row)))!);
            assert.ok(Math.abs(everyone - [all[0], (1 + all[0]) * (1 + all[1]) - 1, all[1]][index]) < 1e-12);
        });
    }
    assert.ok(scans[1].some(row => changeIn(outcome(1, row)) === null));
});

test('한 달 기록만으로는 순위를 만들지 않는다', () => {
    assert.throws(() => buildRanks(['2026-08'], scans.slice(0, 1)));
});

test('새 기록의 순위를 저장하면 예전 순위를 지우고, 같은 날을 다시 저장해도 줄이 늘지 않는다', () => {
    const db = new DatabaseSync(':memory:');
    const run = ({ sql, params }: Statement) => db.prepare(sql).all(...params);
    run({ sql: CREATE_BUILD_RANKS, params: [] });
    assert.deepEqual({ ...run(lastStoredDay('KR'))[0] }, { as_of: null });
    const ranks = PICK_SIZES.map(size => ({ size, builds: 7, periods: [{ from: '2026-08', to: '2026-09', everyone: -.0125, marks: [-500, 0, 700] }] }));
    for (const asOf of ['20260930', '20261030', '20261030']) storeBuildRanks('KR', asOf, ranks).forEach(run);
    storeBuildRanks('US', '20260930', ranks).forEach(run);
    assert.deepEqual({ ...run(lastStoredDay('KR'))[0] }, { as_of: '20261030' });
    const rows = run({ sql: "SELECT * FROM build_ranks WHERE country = 'KR' ORDER BY size", params: [] });
    assert.equal(rows.length, PICK_SIZES.length);
    assert.deepEqual({ ...rows[1] }, { country: 'KR', as_of: '20261030', size: 5, from_month: '2026-08', to_month: '2026-09', builds: 7, everyone: -.0125, marks: '[-500,0,700]' });
    assert.equal(run({ sql: "SELECT * FROM build_ranks WHERE country = 'US'", params: [] }).length, PICK_SIZES.length);
});
