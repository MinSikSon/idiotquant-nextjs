import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { defaultPortfolioKey } from '../lib/features/algorithmTrade/representativePortfolio.ts';
import { koreanIntl } from './intl-mock.ts';

type Element = { type: string; props: any; children: any[] };
function elements(node: any, type: string): Element[] {
    if (Array.isArray(node)) return node.flatMap(child => elements(child, type));
    if (!node || typeof node !== 'object') return [];
    return [...(node.type === type ? [node] : []), ...elements(node.children, type)];
}
function setup() {
    let savedKey: string | null = null;
    let saveFailed = false;
    const navigationTarget = {};
    const effects: (() => (() => void) | undefined)[] = [];
    const requests: { country: string; resolve: (accounts: any[]) => void }[] = [];
    const output = { exports: {} as any };
    const compile = (file: string) => ts.transpileModule(readFileSync(new URL(file, import.meta.url), 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React },
    }).outputText;
    let queryState: any;
    let callback: any;
    let callbackKey: string;
    let previousSubscription: any;
    const react = {
        useState: (initial: any) => typeof initial === 'function'
            ? [queryState ??= initial(), (value: any) => { queryState = value; }]
            : [saveFailed, (value: boolean) => { saveFailed = value; }],
        useRef: (current: unknown) => ({ current }),
        useCallback: (fn: unknown, [key]: [string]) => {
            if (callbackKey !== key) { callbackKey = key; callback = fn; }
            return callback;
        },
        useSyncExternalStore: (subscribe: (listener: () => void) => () => void, getSnapshot: () => unknown) => {
            if (subscribe !== previousSubscription) {
                previousSubscription = subscribe;
                effects.push(() => subscribe(() => {}));
            }
            return getSnapshot();
        },
    };
    const query = { exports: {} };
    runInNewContext(compile('../lib/utils/clientQuery.ts'), {
        exports: query.exports, AbortController, queueMicrotask, require: () => react,
    });
    runInNewContext(compile('../components/balance/shared.tsx'), {
        exports: output.exports, module: output,
        React: { createElement: (type: string, props: any, ...children: any[]) => ({ type, props, children }) },
        require(name: string) {
            if (name === 'react') return react;
            if (name === 'react-dom') return { createPortal: (child: any, target: unknown) => ({ type: 'portal', props: { target }, children: [child] }) };
            if (name === '@/components/mobile-page-header') return { useMobilePageHeader: () => ({ actionsTarget: navigationTarget }) };
            if (name === 'next-intl') return koreanIntl;
            if (name.endsWith('/clientQuery')) return query.exports;
            if (name.endsWith('/tradingAccountAPI')) return { listTradingAccounts: (country: string) => new Promise(resolve => requests.push({ country, resolve })) };
            if (name.endsWith('/representativePortfolio')) return {
                defaultPortfolioKey,
                useRepresentativePortfolio: () => savedKey,
                saveRepresentativePortfolio: (_userId: string, key: string) => { savedKey = key; return true; },
            };
            if (name === '@/lib/utils') return { cn: (...classes: string[]) => classes.join(' ') };
            if (name.endsWith('.module.css')) return { default: {} };
            return {};
        },
    });
    const props = {
        country: 'US', balanceKey: 'inactive', isMaster: true, setBalanceKey: () => {},
        kakaoMemberList: { list: [
            { key: 'active', value: { nickname: '운용 회원' } },
            { key: 'inactive', value: { nickname: '중단 회원' } },
            { key: 'unregistered', value: { nickname: '미등록 회원' } },
        ] },
    };
    return { render: (overrides = {}) => output.exports.AccountSelector({ ...props, ...overrides }), effects, requests, navigationTarget };
}

const flush = () => new Promise(resolve => setImmediate(resolve));

test('선택 목록은 자동매매 상태와 무관하게 해당 시장의 등록 계정을 표시하며 회원 이름을 연결한다', async () => {
    const h = setup();
    assert.equal(elements(h.render(), 'select')[0].props.disabled, true);
    h.effects.shift()!();
    await flush();
    assert.equal(h.requests[0].country, 'US');
    h.requests[0].resolve([{ user_id: 'active', is_active: true }, { user_id: 'inactive', is_active: false }, { user_id: 'new', is_active: true }]);
    await flush();
    const tree = h.render();
    const options = elements(tree, 'option');
    assert.deepEqual(options.map(option => option.props.value), ['active', 'inactive', 'new']);
    assert.equal(options[0].children[0], '운용 회원 (active)');
    assert.equal(options[1].children[0], '중단 회원 (inactive)');
    assert.equal(options[2].children[0], 'new');
    assert.equal(elements(tree, 'select')[0].props.value, 'inactive');
    assert.equal(elements(h.render({ balanceKey: 'active' }), 'select')[0].props.value, 'active');
});

test('모바일 조회 계좌 패널은 끝자리가 같은 계좌를 표시명과 관리 ID로 구분한다', async () => {
    const h = setup();
    let selected = '';
    const props = { mobile: true, setBalanceKey: (id: string) => { selected = id; } };
    assert.equal(elements(h.render(props), 'button')[0].props.disabled, true);
    h.effects.shift()!();
    await flush();
    h.requests[0].resolve([
        { user_id: 'active', account_number: '12344028' },
        { user_id: 'inactive', account_number: '56784028' },
        { user_id: 'new' },
        { user_id: 'number-only', account_number: '00005678' },
    ]);
    await flush();
    const tree = h.render(props);
    assert.equal(elements(tree, 'select').length, 0);
    const trigger = (node: Element) => elements(node, 'button').find(button => button.props['aria-haspopup'] === 'dialog')!;
    assert.equal(elements(trigger(tree), 'span')[0].children[0], '중단 회원');
    assert.match(trigger(tree).props['aria-label'], /중단 회원, 관리 ID inactive/);
    assert.equal(elements(trigger(h.render({ ...props, balanceKey: 'number-only' })), 'span')[0].children[0], '•••• 5678');
    assert.equal(elements(trigger(h.render({ ...props, balanceKey: 'new' })), 'span')[0].children[0], 'ID new');
    const dialog = elements(tree, 'dialog')[0];
    assert.equal(dialog.props['aria-label'], '조회 계좌 선택');
    const options = elements(dialog, 'button').slice(1);
    assert.deepEqual(options.map(option => option.props['aria-pressed']), [false, true, false, false]);
    assert.deepEqual(elements(dialog, 'strong').map(title => title.children[0]), ['운용 회원', '중단 회원', '관리 ID new', '관리 ID number-only']);
    const metadata = elements(options[0], 'span').slice(1).map(span => span.children.join(''));
    assert.deepEqual(metadata, ['•••• 4028', '관리 ID active']);
    options[0].props.onClick();
    assert.equal(selected, 'active');
});

test('같은 시장 구독이 즉시 복원되면 진행 중인 계좌 조회를 공유한다', async () => {
    const h = setup();
    h.render();
    const subscribe = h.effects.shift()!;
    const unsubscribe = subscribe()!;
    unsubscribe();
    const detach = subscribe()!;
    await flush();
    assert.equal(h.requests.length, 1);
    h.requests[0].resolve([{ user_id: 'active' }]);
    await flush();
    assert.deepEqual(elements(h.render(), 'option').map(option => option.props.value), ['', 'active']);
    detach();
});

test('시장 변경 시 이전 목록과 늦게 도착한 응답을 표시하지 않는다', async () => {
    const h = setup();
    h.render();
    const cancel = h.effects.shift()!()!;
    cancel();
    const pending = h.render({ country: 'KR' });
    assert.equal(elements(pending, 'select')[0].props.disabled, true);
    h.effects.shift()!();
    await flush();
    h.requests[1].resolve([{ user_id: 'kr', is_active: true }]);
    await flush();
    h.requests[0].resolve([{ user_id: 'us', is_active: true }]);
    await flush();
    assert.deepEqual(elements(h.render({ country: 'KR' }), 'option').map(option => option.props.value), ['', 'kr']);
});

test('등록 계정이 없으면 빈 상태를 표시하고 선택을 비활성화한다', async () => {
    const h = setup();
    h.render();
    h.effects.shift()!();
    await flush();
    h.requests[0].resolve([]);
    await flush();
    const tree = h.render();
    assert.equal(elements(tree, 'select')[0].props.disabled, true);
    assert.equal(elements(tree, 'option')[0].children[0], '등록된 계좌가 없습니다');
});

test('국내 자동매매가 꺼진 syc 계정도 잔고 조회 대상으로 선택할 수 있다', async () => {
    const h = setup();
    let selected = '';
    const props = { country: 'KR', balanceKey: 'syc73803842', setBalanceKey: (key: string) => { selected = key; } };
    h.render(props);
    h.effects.shift()!();
    await flush();
    assert.equal(h.requests[0].country, 'KR');
    const accounts = [{ user_id: 'syc73803842', is_active: false }];
    h.requests[0].resolve(accounts);
    await flush();
    const tree = h.render(props);
    const select = elements(tree, 'select')[0];
    assert.equal(select.props.disabled, false);
    assert.equal(select.props.value, 'syc73803842');
    assert.deepEqual(elements(tree, 'option').map(option => option.props.value), ['syc73803842']);
    select.props.onChange({ target: { value: 'syc73803842' } });
    assert.equal(selected, 'syc73803842');
    assert.equal(accounts[0].is_active, false);
});

test('마스터가 아니면 목록을 조회하거나 표시하지 않는다', async () => {
    const h = setup();
    assert.equal(h.render({ isMaster: false }), null);
    h.effects.shift()!();
    await flush();
    assert.equal(h.requests.length, 0);
});

test('대표 포트폴리오는 손가을이 기본이며 조회 계좌를 바꾼 뒤 별도로 지정한다', async () => {
    const h = setup();
    const props = {
        userId: 'owner', balanceKey: 'default',
        setBalanceKey: (key: string) => { props.balanceKey = key; },
        kakaoMemberList: { list: [
            { key: 'default', value: { nickname: '손가을' } },
            { key: 'other', value: { nickname: '다른 계좌' } },
        ] },
    };
    h.render(props);
    h.effects.shift()!();
    await flush();
    h.requests[0].resolve([{ user_id: 'default' }, { user_id: 'other' }]);
    await flush();

    const representativeButton = () => {
        const child = h.render(props).children.find((node: any) => typeof node?.type === 'function');
        return child.type(child.props);
    };
    assert.equal(representativeButton().children.at(-1), '대표 포트폴리오');
    elements(h.render(props), 'select')[0].props.onChange({ target: { value: 'other' } });
    const action = representativeButton();
    assert.equal(action.children.at(-1), '대표로 지정');
    action.props.onClick();
    assert.equal(representativeButton().children.at(-1), '대표 포트폴리오');
    assert.equal(representativeButton().props.disabled, true);
});


test('데스크톱에서 계좌 조회 후 나타나는 대표 지정 버튼은 상단바에 표시한다', async () => {
    const h = setup();
    const props = { userId: 'owner', compactDesktop: true };
    assert.equal(elements(h.render(props), 'portal').length, 0);
    h.effects.shift()!();
    await flush();
    h.requests[0].resolve([{ user_id: 'inactive' }]);
    await flush();

    const desktop = h.render(props);
    const portal = elements(desktop, 'portal')[0];
    assert.equal(portal.props.target, h.navigationTarget);
    assert.equal(elements(portal, 'div')[0].props['data-balance-representative'], true);
    assert.equal(desktop.children.some((node: any) => typeof node?.type === 'function'), false);
    const mobile = h.render({ ...props, mobile: true });
    assert.equal(elements(mobile, 'portal').length, 0);
    assert.equal(mobile.children.some((node: any) => typeof node?.type === 'function'), false);
    const [dialog] = elements(mobile, 'dialog');
    const hasButton = (node: any): boolean => Array.isArray(node) ? node.some(hasButton) : typeof node?.type === 'function' || !!node?.children && hasButton(node.children);
    assert.equal(hasButton(dialog.children), true);
});
