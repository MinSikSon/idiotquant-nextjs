import assert from 'node:assert/strict';
import { koreanIntl } from './intl-mock.ts';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import ts from 'typescript';

const pollingSource = ts.transpileModule(readFileSync(new URL('../lib/utils/usePolling.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

// 공통 Provider를 실행하고 React 렌더링·라우터 경계만 대체한다.
function harness(initialUser: string | null = 'paid', granted = true, initialPath = '/compare', role: 'user' | 'admin' = 'user') {
  const slots: any[] = [];
  let cursor = 0;
  let pathname = initialPath;
  let userId = initialUser;
  let reads = 0;
  const accessReplies: (() => void)[] = [];
  const subscriptions: { subscribe: (notify: () => void) => () => void; cleanup: () => void }[] = [];
  let nextSubscriptions: (() => void)[] = [];
  let tree: any;
  const routes: string[] = [];
  const jsx = (type: unknown, props: unknown) => ({ type, props });
  const react = {
    createContext: () => ({ Provider: 'Provider' }),
    useContext: () => tree.props.value,
    useState(initial: unknown) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = initial;
      return [slots[index], (value: any) => { slots[index] = typeof value === 'function' ? value(slots[index]) : value; }];
    },
    useSyncExternalStore(subscribe: (notify: () => void) => () => void, getSnapshot: () => unknown) {
      const index = cursor++;
      const previous = subscriptions[index];
      if (previous?.subscribe !== subscribe) {
        nextSubscriptions.push(() => {
          previous?.cleanup();
          subscriptions[index] = { subscribe, cleanup: subscribe(() => {}) };
        });
      }
      return getSnapshot();
    },
    useRef(initial: unknown) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = { current: initial };
      return slots[index];
    },
    useCallback(callback: unknown, deps: unknown[]) {
      const index = cursor++;
      const previous = slots[index];
      if (previous && deps.every((dep, i) => dep === previous.deps[i])) return previous.callback;
      slots[index] = { deps, callback };
      return callback;
    },
    useMemo: (callback: () => unknown) => callback(),
  };
  const source = readFileSync(new URL('../components/stock-search-provider.tsx', import.meta.url), 'utf8');
  const script = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const output = { exports: {} as any };
  class HTMLElement {}
  const window = { addEventListener() {}, removeEventListener() {} };
  const polling = {};
  runInNewContext(pollingSource, { exports: polling, window, AbortController, queueMicrotask, require: () => react });
  runInNewContext(script, {
    module: output, exports: output.exports, HTMLElement, document: { activeElement: new HTMLElement() },
    window, AbortController,
    fetch: () => {
      reads++;
      return new Promise(resolve => accessReplies.push(() => resolve({
        ok: true, json: async () => ({ access: granted ? 'granted' : 'subscription-required' }),
      })));
    },
    require(name: string) {
      if (name === '@/lib/utils/usePolling') return polling;
      if (name === 'next-intl') return koreanIntl;
      if (name === 'next-auth/react') return { useSession: () => ({ status: userId ? 'authenticated' : 'unauthenticated', data: userId ? { user: { id: userId, role } } : null }) };
      if (name === 'next/link') return 'Link';
      if (name === 'react') return react;
      if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx };
      if (name === 'react-dom') return { flushSync: (callback: () => void) => { callback(); render(); } };
      if (name === 'next/navigation') return { usePathname: () => pathname, useRouter: () => ({ push: (url: string) => routes.push(url) }) };
      if (name === 'lucide-react') return { Search: 'Search', LockKeyhole: 'Lock' };
      if (name.endsWith('stock-search-modal')) return { StockSearchModal: 'Modal' };
      throw new Error(`예상하지 못한 import: ${name}`);
    },
  });
  function render() {
    cursor = 0;
    nextSubscriptions = [];
    tree = output.exports.StockSearchProvider({ children: 'page' });
    for (const subscribe of nextSubscriptions) subscribe();
  }
  render();
  return {
    render, routes,
    accessReady: async () => {
      await Promise.resolve();
      for (const reply of accessReplies.splice(0)) reply();
      await new Promise(resolve => setImmediate(resolve));
      render();
    },
    reads: () => reads,
    signIn: (value: string | null) => { userId = value; render(); },
    context: () => tree.props.value,
    modal: () => tree.props.children[1].props,
    trigger: () => output.exports.StockSearchTrigger({}),
    route: (value: string) => { pathname = value; render(); },
  };
}

test('구독 회원의 공통 검색은 본문 검색으로 이동하고 페이지별 검색은 현재 위치에서 열린다', async () => {
  const app = harness();
  await app.accessReady();
  assert.equal(app.trigger().props.href, '/analyze?search=1');
  assert.equal(app.trigger().props['aria-haspopup'], undefined);
  app.context().register({ label: '비교할 종목 검색', onSelect() {} });
  app.render();
  const trigger = app.trigger();
  assert.equal(trigger.props['aria-haspopup'], 'dialog');
  trigger.props.onClick();
  assert.equal(app.modal().open, true);
});

for (const label of ['종목 검색', '비교할 종목 검색', '발굴 종목 검색', '잔고 종목 검색', '티커 매핑 검색']) {
  test(`${label}: 선택은 모달을 닫은 뒤 현재 페이지 콜백으로 전달한다`, async () => {
    const app = harness();
    await app.accessReady();
    const selected: string[] = [];
    app.context().register({ label, onSelect(value: string) { assert.equal(app.modal().open, false); selected.push(value); } });
    app.render();
    app.context().openSearch();
    assert.equal(app.modal().open, true);
    assert.equal(app.modal().label, label);
    app.modal().onSelect('SK하이닉스');
    assert.deepEqual(selected, ['SK하이닉스']);
    assert.deepEqual(app.routes, []);
  });
}

test('페이지가 등록되지 않은 곳에서는 분석 주소로 이동한다', async () => {
  const app = harness();
  await app.accessReady();
  app.context().openSearch();
  app.modal().onSelect('삼성전자');
  assert.deepEqual(app.routes, [`/analyze?ticker=${encodeURIComponent('삼성전자')}`]);
});

test('이전 페이지의 늦은 해제는 새 페이지 검색 설정을 지우지 않는다', async () => {
  const app = harness();
  await app.accessReady();
  const oldCleanup = app.context().register({ label: '이전', onSelect() {} });
  const cleanup = app.context().register({ label: '현재', market: 'US', options: ['AAPL'], onSelect() {} });
  oldCleanup();
  app.render();
  assert.equal(app.modal().label, '현재');
  assert.equal(app.modal().market, 'US');
  assert.equal(app.modal().options[0], 'AAPL');
  cleanup();
  app.render();
  app.context().openSearch();
  app.modal().onSelect('AAPL');
  assert.deepEqual(app.routes, ['/analyze?ticker=AAPL']);
});

test('작업 중이거나 한도에 도달해도 가이드는 열리고 선택 실행은 막는다', async () => {
  const app = harness();
  await app.accessReady();
  let selected = false;
  app.context().register({ disabled: true, onSelect() { selected = true; } });
  app.render();
  app.context().openSearch();
  app.modal().onSelect('AAPL');
  assert.equal(app.modal().open, true);
  assert.equal(selected, false);
});

test('닫기는 선택을 실행하지 않고, 페이지 이동 시 열린 모달을 닫는다', async () => {
  const app = harness();
  await app.accessReady();
  app.context().openSearch();
  app.modal().onClose();
  app.render();
  assert.equal(app.modal().open, false);
  assert.deepEqual(app.routes, []);
  app.context().openSearch();
  app.route('/screener');
  assert.equal(app.modal().open, false);
});

test('비로그인과 무료 회원도 검색창을 열고, 고른 종목은 종목 분석 잠금 화면으로 간다', async () => {
  for (const user of [null, 'free']) {
    const app = harness(user, false);
    await app.accessReady();
    assert.match(app.trigger().props['aria-label'], /유료 구독 필요/);
    assert.equal(app.trigger().props['aria-haspopup'], 'dialog');
    app.context().openSearch();
    app.render();
    assert.equal(app.modal().open, true);
    app.modal().onSelect('005930');
    assert.deepEqual(app.routes, ['/analyze?ticker=005930']);
    assert.equal(app.reads(), user ? 1 : 0);
  }
});

test('계정을 바꾸면 이전 계정의 응답과 열린 검색창을 재사용하지 않는다', async () => {
  const app = harness('first');
  app.signIn('second');
  assert.equal(app.context().locked, true);
  await app.accessReady();
  app.context().openSearch();
  assert.equal(app.modal().open, true);
  app.signIn('third');
  assert.equal(app.modal().open, false);
  assert.equal(app.context().locked, true);
  await app.accessReady();
  assert.equal(app.modal().open, false);
});

test('관리자 종목 선택은 지정된 도구와 관리자 계정에서만 쓰고 리서치 권한은 그대로 둔다', async () => {
  for (const [pathname, purpose] of [['/balance', 'balance'], ['/admin/ticker-map', 'ticker-map']]) {
    for (const role of ['user', 'admin'] as const) {
      const app = harness('account', false, pathname, role);
      await app.accessReady();
      let picked = false;
      app.context().register({ purpose, onSelect() { picked = true; } });
      app.render();
      app.context().openSearch();
      app.render();
      assert.equal(app.modal().purpose, role === 'admin' ? purpose : 'analyze');
      app.modal().onSelect('005930');
      assert.equal(picked, role === 'admin');
      assert.equal(app.context().researchGranted, false);
    }
  }
});

test('페이지가 다시 렌더링되면 최신 선택 함수를 사용하고 해제 시 등록을 정리한다', () => {
  const effects: { deps: unknown[]; cleanup?: () => void }[] = [];
  let index = 0;
  let registered: any;
  let registrations = 0;
  const callbackRef = { current: undefined as unknown };
  const selected: string[] = [];
  const register = (value: unknown) => {
    registered = value;
    registrations++;
    return () => { registered = undefined; };
  };
  const output = { exports: {} as any };
  const jsx = (type: unknown, props: unknown) => ({ type, props });
  const script = ts.transpileModule(readFileSync(new URL('../components/page-search.tsx', import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  runInNewContext(script, {
    module: output, exports: output.exports,
    require(name: string) {
      if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx };
      if (name === 'lucide-react') return { Search: 'Search' };
      if (name.endsWith('stock-search-provider')) return { useStockSearchModal: () => ({ register, openSearch() {} }) };
      if (name === 'react') return {
        useRef: () => callbackRef,
        useLayoutEffect(callback: () => (() => void) | undefined, deps: unknown[]) {
          const effectIndex = index++;
          const previous = effects[effectIndex];
          if (previous && deps.every((dep, i) => dep === previous.deps[i])) return;
          previous?.cleanup?.();
          effects[effectIndex] = { deps, cleanup: callback() };
        },
      };
      throw new Error(`예상하지 못한 import: ${name}`);
    },
  });
  output.exports.PageSearch({ onSelect: (value: string) => selected.push(`old:${value}`) });
  index = 0;
  output.exports.PageSearch({ onSelect: (value: string) => selected.push(`new:${value}`) });
  registered.onSelect('AAPL');
  assert.deepEqual(selected, ['new:AAPL']);
  assert.equal(registrations, 1);
  for (const effect of effects) effect.cleanup?.();
  assert.equal(registered, undefined);
});
