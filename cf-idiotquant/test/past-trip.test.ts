import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { discoveryCode, PROGRESSION_RECIPE, takeKeystone, takeStar } from '../app/(screener)/screener/discovery.ts';
import { againstIndex, aheadOf, beatEveryone, fullBar, holding, pastChange, pastCurve, pastOutcome, pastPrices, type ComparedStop, type PastStop, type PickSize, type RecordedStop } from '../lib/pastTrip.ts';
import { indexRanges } from '../lib/server/pastIndex.ts';
import { pastMonths, pastStop, visitMonth } from '../lib/server/pastTrip.ts';

const stock = (day: string, price: number, count: number | null, extra: object = {}) =>
    ({ ticker: 'A', name: 'A전자', period_end_date: day, last_price: price, market_cap: price * (count ?? 1e7) / 1e8, lstn_stcn: count, ...extra });
const stop = (month: string, from: string, to: string, average: number | null, everyone = 0): PastStop =>
    ({ month, from, to, kind: 'visited', found: 5, picks: [], average, everyone });
const near = (actual: number | null | undefined, expected: number) => assert.ok(actual !== null && actual !== undefined && Math.abs(actual - expected) < 1e-9, `${actual} ≠ ${expected}`);
const held = (visited: RecordedStop, size: PickSize) => {
    const result = holding(visited, size);
    assert.ok(result.kind === 'visited');
    return result;
};
const CHEAP = takeStar(PROGRESSION_RECIPE, 'pbr.1', 60, 'KR');

test('주식 수가 그대로면 주가로 비교하고, 나뉘거나 합쳐지면 시가총액으로 비교한다', () => {
    const before = stock('20260831', 10000, 1e7);
    near((pastChange(before, stock('20260930', 11000, 1e7)) as { change: number }).change, .1);
    const split = pastChange(before, stock('20260930', 2200, 5e7));
    assert.equal(split.kind, 'restated');
    near((split as { change: number }).change, .1);
    const merged = pastChange(before, stock('20260930', 90000, 1e6));
    assert.equal(merged.kind, 'restated');
    near((merged as { change: number }).change, -.1);
});

test('주식을 새로 팔아 늘어난 것은 주가로 비교하고, 나뉜 것인지 알 수 없으면 비교하지 않는다', () => {
    const before = stock('20260831', 10000, 1e7);
    near((pastChange(before, stock('20260930', 9800, 2e7)) as { change: number }).change, -.02);
    assert.equal(pastChange(before, stock('20260930', 7000, 2e7)).kind, 'unclear');
    assert.equal(pastChange(before, stock('20260930', 8000, 1.3e7)).kind, 'price');
});

test('주식 수가 없던 달은 시가총액에서 구하고, 다음 기록이 없거나 새롭지 않으면 비교하지 않는다', () => {
    const before = stock('20260628', 10900, null);
    assert.equal(pastChange(before, stock('20260731', 12000, null)).kind, 'price');
    assert.equal(pastChange(before, { ...stock('20260731', 2000, 5e7) }).kind, 'restated');
    assert.equal(pastChange(before, undefined).kind, 'gone');
    assert.equal(pastChange(before, stock('20260628', 10900, 1e7)).kind, 'gone');
});

test('자사주를 없애 주식 수가 줄면 주가로 비교하고, 병합에 다른 변화가 섞이면 비교하지 않는다', () => {
    const cancelled = pastChange(stock('20260831', 50500, 1.107e7), stock('20260930', 51200, 8.62e6));
    assert.equal(cancelled.kind, 'price');
    near((cancelled as { change: number }).change, 51200 / 50500 - 1);
    assert.equal(pastChange(stock('20260831', 1584, 1.94e7), stock('20260930', 2010, 9.7e6)).kind, 'restated');
    assert.equal(pastChange(stock('20260831', 1201, 1.844e7), stock('20260930', 5460, 1.106e7)).kind, 'unclear');
    assert.equal(pastChange(stock('20260831', 347, 2.2968e8), stock('20260930', 5820, 3.914e7)).kind, 'unclear');
});

test('사라진 종목은 다시 나온 주가, 전부 잃음, 마지막 주가 순서로 셈하고 알 수 없으면 비교하지 않는다', () => {
    const before = stock('20260930', 40, 1e7), calm = stock('20260831', 42, 1e7), high = stock('20260831', 3660, 1e7), back = stock('20261130', 50, 1e7);
    const outcome = (previous: object | undefined, laters: (object | undefined)[], now = before) => pastOutcome(now, undefined, previous as typeof before, laters as typeof before[]);
    assert.equal(outcome(high, [undefined, back]).after, back);
    near((outcome(high, [undefined, back]).result as { change: number }).change, .25);
    assert.deepEqual(outcome(high, [undefined]).result, { kind: 'delisted', change: -1 });
    assert.deepEqual(outcome(high, []).result, { kind: 'delisted', change: -1 });
    assert.deepEqual(outcome(calm, [undefined]).result, { kind: 'left', change: 0 });
    assert.equal(outcome(calm, []).result.kind, 'gone');
    assert.equal(outcome(calm, [undefined], stock('20260930', 40, 1e7, { stat_cls_code: '58' })).result.kind, 'gone');
});

test('나뉘거나 합쳐진 종목의 옛 주가만 가장 최근 상장주식수로 고친다', () => {
    const june = stock('20260628', 1000, 1e7), july = stock('20260731', 1100, 1e7), merged = stock('20261211', 6000, 2e6);
    assert.deepEqual(pastPrices(june, july, merged), { was: 5000, now: 5500, converted: true });
    assert.deepEqual(pastPrices(june, merged, merged), { was: 5000, now: 6000, converted: true });
    assert.deepEqual(pastPrices(june, july, stock('20261211', 1050, 4e7)), { was: 1000, now: 1100, converted: false });
    assert.deepEqual(pastPrices(june, undefined, undefined), { was: 1000, now: null, converted: false });
    const issued = stock('20260731', 1000, 1.5e7), afterwards = stock('20261211', 5000, 3e6);
    const mixed = pastPrices(june, issued, afterwards);
    assert.deepEqual([mixed.was, mixed.now], [5000, 5000]);
});

test('이어서 볼 때 비교하지 못한 달에서 선을 끊고 그 뒤는 앞의 수익에서 잇는다', () => {
    const runs = pastCurve([stop('2026-06', 'a', 'b', .1), stop('2026-07', 'b', 'c', .1), { month: '2026-08', from: 'c', to: 'd', kind: 'skipped', missing: ['세금'] }, stop('2026-09', 'd', 'e', -.5, .2)]);
    assert.deepEqual(runs.map(run => run.map(point => point.date)), [['a', 'b', 'c'], ['d', 'e']]);
    near(runs[1][0].picks, .21);
    near(runs[1][1].picks, -.395);
    near(runs[1][1].everyone, .2);
    assert.deepEqual(pastCurve([stop('2026-06', 'a', 'b', null)]), []);
});

const rows = (day: string, prices: number[], extra: object = {}) => prices.map((price, index) =>
    stock(day, price, 1e7, { ticker: `00000${index}`, name: `${index}전자`, pbr: .3 + index, per: 5, eps: 10, bps: 100, ncav_ratio: .5, net_income: 1, strategies: [], ...extra }));

test('그 달의 기록으로 고른 종목과 전체 종목을 다음 기록까지 비교한다', () => {
    const visited = visitMonth('2026-08', rows('20260831', [100, 200, 400]), rows('20260930', [110, 200, 380]), [], CHEAP, 'ko');
    assert.ok(visited?.kind === 'visited');
    assert.deepEqual([visited.from, visited.to, visited.found, visited.picks.map(pick => pick.name)], ['20260831', '20260930', 1, ['0전자']]);
    near(held(visited, 5).average, .1);
    near(visited.everyone, (.1 + 0 - .05) / 3);
    assert.equal(visitMonth('2026-08', rows('20260831', [100]), rows('20260831', [110]), [], CHEAP, 'ko'), null);
});

test('폭락한 뒤 사라진 종목은 고른 종목과 전체 종목 평균에 모두 전부 잃은 것으로 넣는다', () => {
    const visited = visitMonth('2026-08', rows('20260831', [100, 200]), rows('20260930', [100, 200]).slice(1), [], CHEAP, 'ko', { previous: rows('20260731', [900, 200]), laters: [rows('20261031', [100, 200]).slice(1)] });
    assert.ok(visited?.kind === 'visited');
    near(held(visited, 5).average, -1);
    near(visited.everyone, -.5);
    assert.deepEqual([visited.picks[0].was, visited.picks[0].now], [100, null]);
});

test('담을 종목 수를 바꾸면 순위 앞에서부터 그만큼만 평균을 내고, 모자라면 있는 만큼 담는다', () => {
    const many = (day: string, change: (index: number) => number) => rows(day, Array.from({ length: 40 }, (_, index) => 100 * (1 + change(index))), { pbr: .3 });
    const visited = visitMonth('2026-08', many('20260831', () => 0), many('20260930', index => index / 100), [], CHEAP, 'ko');
    assert.ok(visited?.kind === 'visited');
    assert.deepEqual([visited.found, visited.picks.length], [40, 30]);
    const changes = visited.picks.map(pick => 'change' in pick ? pick.change : NaN), mean = (count: number) => changes.slice(0, count).reduce((sum, change) => sum + change, 0) / count;
    for (const size of [3, 5, 10, 20, 30] as const) {
        assert.equal(held(visited, size).picks.length, size);
        near(held(visited, size).average, mean(size));
    }
    const few = { ...visited, picks: visited.picks.slice(0, 4) };
    near(held(few, 30).average, mean(4));
});

test('적힌 수익률이 같으면 전체보다 나은 달로 세지 않는다', () => {
    const compared = (average: number, everyone: number) => beatEveryone(stop('2026-06', 'a', 'b', average, everyone) as ComparedStop);
    assert.deepEqual([compared(.0124, .0121), compared(.013, .012), compared(.011, .012)], [false, true, false]);
    assert.deepEqual([aheadOf(.0124, .0121), aheadOf(.01, -.016), aheadOf(-.02, .03)], [0, .026, -.05]);
});

test('기록하지 않던 조건을 쓰는 빌드는 그 달을 지나치고 어떤 조건인지 알린다', () => {
    const clean = takeStar(PROGRESSION_RECIPE, 'clean.1', 60, 'KR');
    const old = visitMonth('2026-06', rows('20260628', [100]), rows('20260731', [110]), [], clean, 'ko');
    assert.ok(old?.kind === 'skipped' && old.missing.length === 1);
    assert.equal(visitMonth('2026-08', rows('20260831', [100], { stat_cls_code: '55' }), rows('20260930', [110]), [], clean, 'ko')?.kind, 'visited');
    const contrarian = takeKeystone(PROGRESSION_RECIPE, 'contrarian', 99, 'KR');
    const byLow = visitMonth('2026-06', rows('20260628', [100]), rows('20260731', [110]), [], contrarian, 'en');
    assert.ok(contrarian.keystone && byLow?.kind === 'skipped' && !/[가-힣]/.test(byLow.missing.join()));
});

function serve(t: TestContext) {
    const previous = process.env.NEXT_PUBLIC_API_URL, asked: string[] = [];
    process.env.NEXT_PUBLIC_API_URL = 'https://market.example';
    t.after(() => { if (previous === undefined) delete process.env.NEXT_PUBLIC_API_URL; else process.env.NEXT_PUBLIC_API_URL = previous; });
    t.mock.method(globalThis, 'fetch', async (input: string | URL) => {
        const { pathname } = new URL(String(input));
        asked.push(pathname);
        if (pathname === '/scan/months') return Response.json({ data: ['2026-11', '2026-10', '2026-09', '2026-08', '2026-07', '2026-06', '2026-05', '2026-04', '2026-03', '2026-02', '2026-01', '2025-12', '2025-11'] });
        if (pathname === '/scan/daily') return Response.json({ data: rows('', [130]).map(({ period_end_date: _, ...row }) => ({ ...row, scan_date: '20261211' })) });
        return Response.json({ data: rows(`${pathname.slice(-7).replace('-', '')}28`, [100]) });
    });
    return asked;
}

test('최근 열두 달만 들르고 마지막 달은 오늘 기록과 비교한다', async t => {
    const asked = serve(t), code = discoveryCode('KR', CHEAP);
    assert.deepEqual(await pastMonths(), ['2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11']);
    asked.length = 0;
    const last = await pastStop('2026-11', code, 'ko');
    assert.ok(last?.kind === 'visited' && last.to === '20261211');
    near(held(last, 5).average, .3);
    assert.deepEqual(asked.toSorted(), ['/scan/daily', '/scan/months', '/scan/months/2026-11']);
    asked.length = 0;
    await pastStop('2026-10', code, 'ko');
    assert.deepEqual(asked.toSorted(), ['/scan/daily', '/scan/months', '/scan/months/2026-10', '/scan/months/2026-11']);
    assert.equal(await pastStop('2025-11', code, 'ko'), undefined);
    assert.equal(await pastStop('2026-11', 'nope', 'ko'), undefined);
});

test('같은 기록은 백엔드에 다시 묻지 않는다', async t => {
    const kept = new Map<string, Response>(), previous = Object.getOwnPropertyDescriptor(globalThis, 'caches');
    Object.defineProperty(globalThis, 'caches', { configurable: true, value: { default: {
        match: async (key: string) => kept.get(key)?.clone(),
        put: async (key: string, response: Response) => { kept.set(key, response); },
    } } });
    t.after(() => { if (previous) Object.defineProperty(globalThis, 'caches', previous); else Reflect.deleteProperty(globalThis, 'caches'); });
    const asked = serve(t), code = discoveryCode('KR', CHEAP);
    const first = await pastStop('2026-10', code, 'ko');
    assert.equal(asked.length, 4);
    assert.deepEqual(await pastStop('2026-10', code, 'ko'), first);
    await pastStop('2026-11', code, 'ko');
    assert.equal(asked.length, 4);
    assert.equal(kept.get('https://shared-rows.internal/scan-months/2026-10')?.headers.get('cache-control'), 'max-age=3600');
});

test('최신 스캔에서 빠진 종목도 마지막 월별 기록의 주식수로 옛 주가를 고친다', async t => {
    const previous = process.env.NEXT_PUBLIC_API_URL;
    process.env.NEXT_PUBLIC_API_URL = 'https://market.example';
    t.after(() => { if (previous === undefined) delete process.env.NEXT_PUBLIC_API_URL; else process.env.NEXT_PUBLIC_API_URL = previous; });
    const row = (day: string, price: number, count: number) => ({ ...rows(day, [100])[0], last_price: price, lstn_stcn: count, market_cap: price * count / 1e8 });
    const scans: Record<string, object[]> = {
        '/scan/months/2026-08': [row('20260831', 100, 3e7)], '/scan/months/2026-09': [row('20260930', 100, 3e7)], '/scan/months/2026-11': [row('20261111', 300, 1e7)],
        '/scan/daily': rows('', [1, 1]).slice(1).map(item => ({ ...item, scan_date: '20261211' })),
    };
    t.mock.method(globalThis, 'fetch', async (input: string | URL) => {
        const { pathname } = new URL(String(input));
        return Response.json({ data: pathname === '/scan/months' ? ['2026-08', '2026-09', '2026-11'] : scans[pathname] });
    });
    const stop = await pastStop('2026-08', discoveryCode('KR', CHEAP), 'ko');
    assert.ok(stop?.kind === 'visited');
    assert.deepEqual(stop.picks.map(({ was, now, converted }) => ({ was, now, converted })), [{ was: 300, now: 300, converted: true }]);
});

test('사라진 종목이 있는 달만 앞뒤 달 기록을 더 읽는다', async t => {
    const previous = process.env.NEXT_PUBLIC_API_URL, asked: string[] = [];
    process.env.NEXT_PUBLIC_API_URL = 'https://market.example';
    t.after(() => { if (previous === undefined) delete process.env.NEXT_PUBLIC_API_URL; else process.env.NEXT_PUBLIC_API_URL = previous; });
    const months = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'];
    t.mock.method(globalThis, 'fetch', async (input: string | URL) => {
        const { pathname } = new URL(String(input)), month = pathname.slice(-7);
        asked.push(pathname);
        if (pathname === '/scan/months') return Response.json({ data: months });
        if (pathname === '/scan/daily') return Response.json({ data: rows('20261211', [100, 200]).slice(1) });
        const listed = rows(`${month.replace('-', '')}28`, [month < '2026-07' ? 900 : 100, 200]);
        return Response.json({ data: month > '2026-07' ? listed.slice(1) : listed });
    });
    const code = discoveryCode('KR', CHEAP), stop = await pastStop('2026-07', code, 'ko');
    assert.ok(stop?.kind === 'visited' && stop.picks[0].kind === 'delisted');
    assert.deepEqual([...new Set(asked)].toSorted(), ['/scan/daily', '/scan/months', ...months.map(month => `/scan/months/${month}`)]);
    asked.length = 0;
    await pastStop('2026-08', code, 'ko');
    assert.deepEqual([...new Set(asked)].toSorted(), ['/scan/daily', '/scan/months', '/scan/months/2026-08', '/scan/months/2026-09', '/scan/months/2026-11']);
});

test('막대는 가장 큰 변화에 맞추고, 혼자 세 배 넘게 튄 종목은 빼고 잰다', () => {
    assert.equal(fullBar([.06, .02, -.023]), .06);
    assert.equal(Math.round(fullBar([.082, 1.633, .08, .294, -.085]) * 1000), 470);
    assert.deepEqual([fullBar([.05]), fullBar([null, 0]), fullBar([])], [.05, .01, .01]);
});

test('지수와 견줄 때 달마다 그날이나 그 앞 마지막 지수 가격을 쓴다', () => {
    const closes = [{ date: '2026-01-30', price: 100 }, { date: '2026-02-27', price: 110 }, { date: '2026-03-31', price: 99 }];
    const stop = (from: string, to: string): RecordedStop => ({ month: '2026-01', from, to, kind: 'visited', found: 0, picks: [], everyone: .5 });
    const changes = againstIndex([stop('20260131', '20260228'), stop('20260228', '20260331'), stop('20260101', '20260131')], closes)
        .map(found => found.kind === 'visited' && found.everyone !== null ? Math.round(found.everyone * 1000) / 1000 : null);
    assert.deepEqual(changes, [.1, -.1, null]);
});

test('지수 가격은 한 번에 받을 수 있는 길이로 나눠 지난 기록 전부를 빈틈없이 덮는다', () => {
    const ranges = indexRanges(Date.UTC(2027, 0, 1)), day = (date: string) => Date.parse(date) / 86_400_000;
    assert.equal(ranges.at(-1)!.through, '2027-01-01');
    assert.ok(day(ranges.at(-1)!.through) - day(ranges[0].from) > 400);
    for (const [index, { from, through }] of ranges.entries()) {
        assert.ok(day(through) - day(from) < 100);
        if (index) assert.equal(day(from) - day(ranges[index - 1].through), 1);
    }
});
