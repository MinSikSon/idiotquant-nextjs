import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { asyncThunkCreator, buildCreateSlice, configureStore } from '@reduxjs/toolkit';
import ts from 'typescript';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';

function load(path: string, dependencies: Record<string, unknown> = {}) {
    const output = { exports: {} as any };
    const script = ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
    }).outputText;
    runInNewContext(script, {
        exports: output.exports, module: output, URL,
        ...dependencies,
        require(name: string) {
            if (name in dependencies) return dependencies[name];
            if (name === '@/lib/createAppSlice') return { createAppSlice: buildCreateSlice({ creators: { asyncThunk: asyncThunkCreator } }) };
            return {};
        },
    });
    return output.exports;
}

const configs = [
    ['koreaInvestment', 'koreaInvestmentSlice', [
        ['reqGetInquireBalance', 'koreaInvestmentBalance', { output1: [], output2: [] }],
        ['reqGetInquireCcnl', 'koreaInvestmentInquireKrCcnl', { output: [] }],
        ['reqGetInquireNccs', 'koreaInvestmentInquireKrNccs', { output: [] }],
    ]],
    ['koreaInvestmentUsMarket', 'koreaInvestmentUsMarketSlice', [
        ['reqGetOverseasStockTradingInquirePresentBalance', 'presentBalance', { output1: [] }],
        ['reqGetOverseasStockTradingInquireBalance', 'balance', { output1: [] }],
        ['reqGetOverseasStockTradingInquireCcnl', 'ccnl', { output: [] }],
        ['reqGetOverseasStockTradingInquireNccs', 'nccs', { output: [] }],
    ]],
    ['capital', 'capitalSlice', [
        ['reqGetKrCapital', 'krCapital', { stock_list: [] }],
        ['reqGetUsCapital', 'usCapital', { stock_list: [] }],
        ['reqGetKrTradingActivity', 'krActivity', { logs: [] }],
        ['reqGetUsTradingActivity', 'usActivity', { logs: [] }],
        ['reqGetKrQuantRule', 'krQuantRule', { rule: {} }],
        ['reqGetUsQuantRule', 'usQuantRule', { rule: {} }],
        ['reqGetKrCapitalBudget', 'krBudget', { monthly_budget_krw: 100 }],
    ]],
] as const;

for (const [folder, exported, requests] of configs) {
    const slice = load(`../lib/features/${folder}/${exported}.tsx`)[exported];
    for (const [name, field, payload] of requests) {
        test(`${name}: A→B→A 전환 후 늦은 성공과 실패를 무시한다`, () => {
            const thunk = slice.actions[name];
            let state = slice.reducer(undefined, { type: 'init' });
            const arg = (key: string) => folder === 'koreaInvestment' && name !== 'reqGetInquireBalance' ? { kakaoId: key } : key;
            state = slice.reducer(state, thunk.pending('A-old', arg('A')));
            state = slice.reducer(state, thunk.pending('B', arg('B')));
            state = slice.reducer(state, thunk.pending('A-new', arg('A')));
            const pending = state;
            state = slice.reducer(state, thunk.fulfilled(payload, 'B', arg('B')));
            state = slice.reducer(state, thunk.rejected(new Error('late'), 'A-old', arg('A')));
            assert.equal(state, pending);
            state = slice.reducer(state, thunk.fulfilled(payload, 'A-new', arg('A')));
            assert.equal(state[field].state, 'fulfilled');
            const settled = state;
            state = slice.reducer(state, thunk.fulfilled(payload, 'A-old', arg('A')));
            state = slice.reducer(state, thunk.rejected(new Error('late'), 'B', arg('B')));
            assert.equal(state, settled);
            state = slice.reducer(state, thunk.pending('retry', arg('A')));
            state = slice.reducer(state, thunk.rejected(new Error('current'), 'retry', arg('A')));
            assert.equal(state[field].state, 'rejected');
        });
    }
}

for (const [market, field] of [['Kr', 'krCapital'], ['Us', 'usCapital']] as const) {
    test(`${market}: 자동매매 데이터가 없거나 그룹만 있는 계좌에서 전환해도 종목 목록이 유지된다`, () => {
        const { capitalSlice: slice } = load('../lib/features/capital/capitalSlice.tsx');
        const fetch = slice.actions[`reqGet${market}Capital`];
        let state = slice.reducer(undefined, fetch.pending('first', 'A'));
        state = slice.reducer(state, fetch.fulfilled(null, 'first', 'A'));
        assert.equal(state[field].stock_list.length, 0);

        state = slice.reducer(state, fetch.pending('second', 'B'));
        state = slice.reducer(state, fetch.fulfilled({ groups: [{ id: 'group' }] }, 'second', 'B'));
        assert.equal(state[field].stock_list.length, 0);
        assert.equal(state[field].groups[0].id, 'group');

        state = slice.reducer(state, fetch.pending('third', 'A'));
        assert.equal(state[field].stock_list.length, 0);
        assert.equal(state[field].groups, undefined);
        state = slice.reducer(state, fetch.fulfilled({ stock_list: [{ symbol: '005930' }] }, 'third', 'A'));
        state = slice.reducer(state, fetch.pending('refresh', 'A'));
        assert.equal(state[field].stock_list[0].symbol, '005930');
    });
}

test('국내 잔고는 계좌 전환 후 오류 응답을 실패 처리하고 새로고침으로 복구한다', async () => {
    const valid = { rt_cd: '0', output1: [{ pdno: '005930' }], output2: [{ tot_evlu_amt: '1000' }] };
    let response: unknown = valid;
    const { koreaInvestmentSlice: slice } = load('../lib/features/koreaInvestment/koreaInvestmentSlice.tsx', {
        './koreaInvestmentAPI': { getInquireBalanceApi: async () => response },
    });
    const store = configureStore({ reducer: slice.reducer });
    const fetch = slice.actions.reqGetInquireBalance;
    const balance = () => store.getState().koreaInvestmentBalance;
    await store.dispatch(fetch('A'));
    assert.equal(balance().output1.length, 1);

    const refresh = store.dispatch(fetch('A'));
    assert.equal(balance().output1.length, 1);
    await refresh;

    response = { rt_cd: '1', msg1: '잔고 조회 실패' };
    const switchAccount = store.dispatch(fetch('B'));
    assert.equal(balance().output1.length, 0);
    assert.equal(balance().output2.length, 0);
    await switchAccount;
    assert.equal(balance().state, 'rejected');
    assert.equal(balance().msg1, '잔고 조회 실패');

    response = valid;
    await store.dispatch(fetch('B'));
    assert.equal(balance().state, 'fulfilled');
    assert.equal(balance().output1.length, 1);
});

test('미국 잔고 조회 실패는 요청한 계좌에만 표시되고 HTTP 403과 다른 실패를 구분한다', async () => {
    const valid = { rt_cd: '0', output1: [{ pdno: 'AAPL' }], output2: [], output3: { tot_asst_amt: '0' } };
    let response = () => Response.json(valid);
    const sharedApi = load('../lib/features/koreaInvestment/koreaInvestmentAPI.tsx', {
        fetch: async () => response(),
    });
    const usApi = load('../lib/features/koreaInvestmentUsMarket/koreaInvestmentUsMarketAPI.tsx', {
        '../koreaInvestment/koreaInvestmentAPI': sharedApi,
    });
    const { koreaInvestmentUsMarketSlice: slice } = load('../lib/features/koreaInvestmentUsMarket/koreaInvestmentUsMarketSlice.tsx', {
        './koreaInvestmentUsMarketAPI': usApi,
    });
    const store = configureStore({ reducer: slice.reducer });
    const fetch = slice.actions.reqGetOverseasStockTradingInquirePresentBalance;
    const select = slice.getSelectors().getKoreaInvestmentUsMaretPresentBalance;
    const balance = (key: string) => select(store.getState(), key);

    await store.dispatch(fetch('A'));
    assert.equal(balance('A').output1[0].pdno, 'AAPL');
    assert.equal(balance('B').state, 'init');
    assert.equal(balance('B').output1.length, 0);

    response = () => Response.json({ message: 'Broker unavailable' }, { status: 503 });
    const refresh = store.dispatch(fetch('A'));
    assert.equal(balance('A').output1.length, 1);
    await refresh;
    assert.equal(balance('A').failure, 'unavailable');
    assert.equal(balance('B').failure, undefined);

    response = () => Response.json({ message: 'Forbidden' }, { status: 403 });
    const change = store.dispatch(fetch('B'));
    assert.equal(balance('B').state, 'pending');
    assert.equal(balance('B').failure, undefined);
    await change;
    assert.equal(balance('B').failure, 'forbidden');
    assert.equal(balance('A').failure, undefined);

    response = () => Response.json({ ...valid, rt_cd: '1' });
    await store.dispatch(fetch('B'));
    assert.equal(balance('B').state, 'rejected');
    assert.equal(balance('B').failure, 'unavailable');

    response = () => Response.json({ ...valid, output1: [] });
    await store.dispatch(fetch('B'));
    assert.equal(balance('B').state, 'fulfilled');
    assert.equal(balance('B').output3.tot_asst_amt, '0');
    assert.equal(balance('B').failure, undefined);
});

for (const [market, sliceName, apiNames, orderFields] of [
    ['KR', 'koreaInvestment', ['getInquireCcnlApi', 'getInquireNccsApi'], ['koreaInvestmentInquireKrCcnl', 'koreaInvestmentInquireKrNccs']],
    ['US', 'koreaInvestmentUsMarket', ['getOverseasStockTradingInquireCcnl', 'getOverseasStockTradingInquireNccs'], ['ccnl', 'nccs']],
] as const) {
    for (const [index, kind] of (['Ccnl', 'Nccs'] as const).entries()) {
        test(`${market} ${kind}: 주문 조회 응답이 누락되면 이전 계좌의 주문과 조회 시각이 새 계좌에 남지 않는다`, async () => {
            let response: unknown = { rt_cd: '0', output: [{ odno: 'A-order' }] };
            const { [`${sliceName}Slice`]: slice } = load(`../lib/features/${sliceName}/${sliceName}Slice.tsx`, {
                [`./${sliceName}API`]: { [apiNames[index]]: async () => response },
            });
            const store = configureStore({ reducer: slice.reducer });
            const fetch = slice.actions[market === 'KR' ? `reqGetInquire${kind}` : `reqGetOverseasStockTradingInquire${kind}`];
            const request = (account: string) => store.dispatch(fetch(market === 'KR' ? { kakaoId: account } : account));
            const orders = () => store.getState()[orderFields[index]];

            await request('A');
            assert.equal(orders().output[0].odno, 'A-order');
            const lastQuery = orders().orderQuery;
            assert.equal(lastQuery.accountKey, 'A');

            response = { rt_cd: '0' };
            await request('A');
            assert.equal(orders().state, 'rejected');
            assert.equal(orders().orderQuery, lastQuery);
            assert.equal(orders().output[0].odno, 'A-order');

            const switchAccount = request('B');
            assert.equal(orders().output.length, 0);
            assert.equal(orders().orderQuery, undefined);
            await switchAccount;
            assert.equal(orders().state, 'rejected');
            assert.equal(orders().output.length, 0);
            assert.equal(orders().orderQuery, undefined);

            response = { rt_cd: '0', output: [] };
            await request('B');
            assert.equal(orders().state, 'fulfilled');
            assert.equal(orders().orderQuery.accountKey, 'B');
            assert.equal(orders().output.length, 0);
        });
    }
}

function createBalanceLocationFixture(href: string) {
    const events = new EventTarget();
    const location = {
        href,
        get search() { return new URL(this.href).search; },
        get pathname() { return new URL(this.href).pathname; },
    };
    const routerSearch = new URL(href).searchParams;
    let writes = 0;
    const snapshots: string[] = [];
    const subscriptions = new Set<() => void>();
    const window = {
        location,
        history: { replaceState(_state: unknown, _title: string, url: string) { location.href = new URL(url, location.href).href; writes++; } },
        addEventListener: events.addEventListener.bind(events),
        removeEventListener: events.removeEventListener.bind(events),
        dispatchEvent: events.dispatchEvent.bind(events),
    };
    const react = {
        useCallback: (fn: unknown) => fn,
        useSyncExternalStore: (subscribe: (notify: () => void) => () => void, getSnapshot: () => string) => {
            const unsubscribe = subscribe(() => snapshots.push(getSnapshot()));
            subscriptions.add(unsubscribe);
            return getSnapshot();
        },
    };
    const locationModule = load('../components/balance/useBalanceLocation.ts', {
        react, window, URLSearchParams, Event,
        'next/navigation': { useSearchParams: () => routerSearch },
    });
    return {
        location, window, snapshots, get writes() { return writes; },
        locationModule, routerSearch,
        cleanup() { for (const unsubscribe of subscriptions) unsubscribe(); },
    };
}

test('계좌 연속 선택은 URL만 갱신하고 이전 렌더가 선택을 되돌리지 않는다', () => {
    const fixture = createBalanceLocationFixture('https://example.com/balance?country=us&key=A#assets');
    const { location, window, locationModule } = fixture;
    const { useBalanceAccount } = load('../components/balance/useBalanceAccount.ts', {
        react: { useCallback: (fn: unknown) => fn },
        './useBalanceLocation': locationModule, window,
    });
    const [initial, select, syncDefault] = useBalanceAccount('self');
    assert.equal(initial, 'A');
    select('B');
    select('C');
    select('A');
    syncDefault();
    assert.equal(useBalanceAccount('self')[0], 'A');
    assert.equal(fixture.writes, 3);
    assert.equal(location.href, 'https://example.com/balance?country=us&key=A#assets');
    select('A');
    select('');
    assert.equal(fixture.writes, 3);
    location.href = 'https://example.com/balance?country=kr';
    const [defaultKey, choose, syncEmptyUrl] = useBalanceAccount('self');
    assert.equal(defaultKey, 'self');
    choose('B');
    syncEmptyUrl();
    assert.equal(new URL(location.href).searchParams.get('key'), 'B');
    location.href = 'https://example.com/balance?country=kr';
    useBalanceAccount('self')[2]();
    assert.equal(new URL(location.href).searchParams.get('key'), 'self');
    location.href = 'https://example.com/balance?country=kr';
    const [, , syncLeavingPage] = useBalanceAccount('self');
    location.href = 'https://example.com/screener?view=build';
    syncLeavingPage();
    assert.equal(location.href, 'https://example.com/screener?view=build');
    fixture.cleanup();
});

test('잔고 페이지는 브라우저 초기화 전 로딩 화면을 표시하고 완료 후 시장 화면을 표시한다', () => {
    const LoadingState = () => null;
    const BalanceKrView = () => null;
    const BalanceUsView = () => null;
    for (const country of ['kr', 'us']) {
        for (const mobile of [null, true, false]) {
            const { default: Page } = load('../app/(balance)/balance/page.tsx', {
                react: {
                    useCallback: (fn: unknown) => fn,
                    useSyncExternalStore: (_subscribe: unknown, _getSnapshot: unknown, getServerSnapshot: () => unknown) =>
                        mobile === null ? getServerSnapshot() : mobile,
                },
                '@/components/balance/useBalanceLocation': { useBalanceLocation: () => new URLSearchParams({ country }) },
                'react/jsx-runtime': { jsx: (type: unknown, props: unknown) => ({ type, props }) },
                '@/components/balance/shared': { LoadingState },
                '@/components/balance/balanceKrView': { BalanceKrView },
                '@/components/balance/balanceUsView': { BalanceUsView },
                '@/components/balance/balanceTabs': { useBalanceTabs: () => ({}) },
                URLSearchParams,
            });
            const view = Page().props.children.type();
            assert.equal(view.type, mobile === null ? LoadingState : country === 'kr' ? BalanceKrView : BalanceUsView);
            if (mobile !== null) assert.equal(view.props.mobile, mobile);
        }
    }
});

test('첫 화면의 시장 버튼은 자바스크립트가 실행되기 전에도 계좌와 검색 조건을 담아 전환한다', () => {
    const searchParams = new URLSearchParams('country=kr&key=A&filter=a&filter=b');
    const { default: Page } = load('../app/(balance)/balance/page.tsx', {
        react: { useCallback: (fn: unknown) => fn, useSyncExternalStore: () => false },
        'react/jsx-runtime': jsxRuntime,
        'next/navigation': { useSearchParams: () => searchParams },
        'next-intl': { useTranslations: () => (key: string) => key },
        '@/lib/utils': { cn: () => '' },
        '@/components/balance/balanceTabs': { useBalanceTabs: () => ({}) },
    });
    const view = Page().props.children.type();
    const html = renderToStaticMarkup(view.props.countryToggle);
    assert.match(html, /<form\b[^>]*>/);
    assert.doesNotMatch(html, /method="post"/i);
    assert.match(html, /<input[^>]*name="key"[^>]*value="A"/);
    assert.match(html, /<input[^>]*name="filter"[^>]*value="a"/);
    assert.match(html, /<input[^>]*name="filter"[^>]*value="b"/);
    assert.doesNotMatch(html, /<input[^>]*name="country"/);
    for (const country of ['kr', 'us']) {
        assert.match(html, new RegExp(`<button(?=[^>]*name="country")(?=[^>]*type="submit")[^>]*value="${country}"`));
    }
});

test('같은 렌더에서 계좌와 시장을 연속 전환해도 선택한 계좌와 해시가 유지된다', () => {
    const fixture = createBalanceLocationFixture('https://example.com/balance?country=kr&key=A#assets');
    const { location, window, locationModule, routerSearch, snapshots } = fixture;
    const react = { useCallback: (fn: unknown) => fn, useSyncExternalStore: () => false };
    const dependencies = { react, window };
    const { useBalanceAccount } = load('../components/balance/useBalanceAccount.ts', {
        ...dependencies, './useBalanceLocation': locationModule,
    });
    const BalanceKrView = () => null;
    const BalanceUsView = () => null;
    const { default: Page } = load('../app/(balance)/balance/page.tsx', {
        ...dependencies,
        'react/jsx-runtime': { jsx: (type: unknown, props: unknown) => ({ type, props }) },
        '@/components/balance/balanceTabs': { useBalanceTabs: () => ({}) },
        '@/components/balance/useBalanceLocation': locationModule,
        '@/components/balance/balanceKrView': { BalanceKrView },
        '@/components/balance/balanceUsView': { BalanceUsView },
    });
    const [, select] = useBalanceAccount('self');
    const view = Page().props.children.type();
    const changeCountry = view.props.countryToggle.props.onChange;

    select('B');
    changeCountry('us');
    assert.equal(location.href, 'https://example.com/balance?country=us&key=B#assets');
    assert.equal(routerSearch.get('country'), 'kr');
    assert.equal(routerSearch.get('key'), 'A');
    assert.equal(snapshots.at(-1), 'country=us&key=B');
    assert.equal(Page().props.children.type().type, BalanceUsView);
    assert.equal(useBalanceAccount('self')[0], 'B');
    changeCountry('kr');
    assert.equal(location.href, 'https://example.com/balance?country=kr&key=B#assets');
    assert.equal(Page().props.children.type().type, BalanceKrView);
    location.href = 'https://example.com/balance?country=us&key=C#assets';
    window.dispatchEvent(new Event('popstate'));
    assert.equal(snapshots.at(-1), 'country=us&key=C');
    assert.equal(Page().props.children.type().type, BalanceUsView);
    assert.equal(useBalanceAccount('self')[0], 'C');
    location.href = 'https://example.com/screener?view=build';
    window.dispatchEvent(new Event('popstate'));
    assert.equal(snapshots.at(-1), routerSearch.toString());
    changeCountry('us');
    select('D');
    assert.equal(location.href, 'https://example.com/screener?view=build');
    fixture.cleanup();
    const count = snapshots.length;
    window.dispatchEvent(new Event('popstate'));
    assert.equal(snapshots.length, count);
});

for (const country of ['KR', 'US']) {
    for (const oldValue of [true, false]) {
        test(`${country}: 계좌 전환 조회 실패 시 이전 계좌의 ${oldValue ? 'ON' : 'OFF'}를 남기지 않는다`, () => {
            const slice = load('../lib/features/algorithmTrade/algorithmTradeSlice.tsx').algorithmTradeSlice;
            const fetch = slice.actions.reqFetchTradingStatus;
            const oldArg = { country, key: 'A' }, newArg = { country, key: 'B' };
            let state = slice.reducer(undefined, fetch.pending('old', oldArg));
            state = slice.reducer(state, fetch.fulfilled({ country, value: oldValue }, 'old', oldArg));
            assert.equal(state.tradingStatus[country], oldValue);
            state = slice.reducer(state, fetch.pending('new', newArg));
            assert.equal(state.tradingStatus[country], null);
            state = slice.reducer(state, fetch.rejected(new Error('unavailable'), 'new', newArg));
            assert.equal(state.tradingStatus[country], null);
            assert.equal(state.tradingStatus.state, 'rejected');
            state = slice.reducer(state, fetch.fulfilled({ country, value: oldValue }, 'old', oldArg));
            assert.equal(state.tradingStatus[country], null);
        });
    }
    test(`${country}: 이전 계좌의 자동매매 조회·변경 응답을 무시한다`, () => {
        const slice = load('../lib/features/algorithmTrade/algorithmTradeSlice.tsx').algorithmTradeSlice;
        const fetch = slice.actions.reqFetchTradingStatus;
        const save = slice.actions.reqSetTradingActive;
        const oldArg = { country, key: 'A' };
        const oldSave = { country, key: 'A', isActive: true };
        const newArg = { country, key: 'B' };
        let state = slice.reducer(undefined, fetch.pending('old', oldArg));
        state = slice.reducer(state, save.pending('save', oldSave));
        state = slice.reducer(state, fetch.pending('new', newArg));
        state = slice.reducer(state, fetch.fulfilled({ country, value: false }, 'new', newArg));
        const settled = state;
        state = slice.reducer(state, fetch.fulfilled({ country, value: true }, 'old', oldArg));
        state = slice.reducer(state, save.fulfilled({ country, isActive: true }, 'save', oldSave));
        state = slice.reducer(state, fetch.rejected(new Error('late'), 'old', oldArg));
        assert.equal(state, settled);
        assert.equal(state.tradingStatus[country], false);
    });
}
