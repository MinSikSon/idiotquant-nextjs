import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { FIRST_LANDS, LANDS_TO_PICK, countFirstLands, firstMap, keepFirstMap, loadOwnMap, mapCode, type FirstLand } from '../app/(home)/firstLands.ts';
import { progressKey } from '../app/(screener)/screener/savedBuild.ts';
import { withinTrialPoints } from '../app/(screener)/screener/trial.ts';

const stock = (values: object) => ({ pbr: .5, per: 8, eps: 100, bps: 1000, net_income: 1e9, ...values });
const signal = new AbortController().signal;

function useStorage(t: TestContext) {
    const stored = new Map<string, string>(), before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
        getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => stored.set(key, value),
    } });
    t.after(() => before ? Object.defineProperty(globalThis, 'localStorage', before) : Reflect.deleteProperty(globalThis, 'localStorage'));
    return stored;
}

test('every order of first lands finds its company count, and counts follow the conditions', () => {
    const counts = countFirstLands([stock({}), stock({ pbr: 3 }), stock({ per: 40 }), stock({ eps: -10, per: 0, net_income: -1e9 })]);
    const countOf = (...lands: FirstLand[]) => counts[mapCode(firstMap(lands))];
    assert.equal(countOf(), 4);
    assert.equal(countOf('pbr.1'), 3);
    assert.equal(countOf('profit.1'), 3);
    assert.equal(countOf('per.1', 'pbr.1', 'profit.1'), 1);
    for (const a of FIRST_LANDS) for (const b of FIRST_LANDS) for (const c of FIRST_LANDS) if (new Set([a, b, c]).size === LANDS_TO_PICK) {
        assert.equal(typeof countOf(a, b, c), 'number');
    }
});

test('a guest finds the picked lands on the screener and on the next visit', async t => {
    const stored = useStorage(t), map = firstMap(['pbr.1', 'profit.1', 'clean.1']);
    assert.equal(await loadOwnMap(undefined)(signal), null);
    keepFirstMap(undefined, map);
    assert.equal(JSON.parse(stored.get(progressKey(undefined, true))!).code, mapCode(map));
    assert.equal(mapCode((await loadOwnMap(undefined)(signal))!), mapCode(map));
    assert.equal(withinTrialPoints(map.recipe, false), true);
});

test('picking first lands never replaces a map that already has lands', t => {
    const stored = useStorage(t), first = firstMap(['pbr.1', 'per.1', 'profit.1']);
    keepFirstMap('member', first);
    const before = new Map(stored);
    keepFirstMap('member', firstMap(['clean.1', 'per.1', 'profit.1']));
    assert.deepEqual(stored, before);
    assert.deepEqual([...stored.keys()].sort(), [progressKey('member', false), progressKey('member', true)].sort());
});

test('a member without a map on this device sees the map saved in the account', async t => {
    useStorage(t);
    const map = firstMap(['pbr.1', 'clean.1']);
    t.mock.method(globalThis, 'fetch', async () => Response.json({ build: { code: mapCode(map), view: 'KR' } }));
    assert.equal(mapCode((await loadOwnMap('member')(signal))!), mapCode(map));
});
