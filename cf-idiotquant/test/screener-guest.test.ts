import assert from 'node:assert/strict';
import { koreanIntl } from './intl-mock.ts';
import { krStockDisplayName } from '../lib/utils/krStockNames.ts';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import ts from 'typescript';
import { scanRequestKey } from '../lib/utils/scanRequest.ts';
import * as filters from '@/app/(screener)/screener/filters';
import * as strategies from '@/lib/constants/strategies';
import * as discovery from '@/app/(screener)/screener/discovery';
import * as build from '@/app/(screener)/screener/build';
import * as investmentFlow from '@/lib/investmentFlow';
import * as buildWords from '@/app/(screener)/screener/buildWords';
import * as savedBuild from '@/app/(screener)/screener/savedBuild';
import * as rankRace from '@/app/(screener)/screener/rankRace';
import * as trial from '@/app/(screener)/screener/trial';

function screen(query = '', loggedIn = false, role?: string) {
  const states: any[] = [];
  let cursor = 0;
  const pushes: string[] = [];
  const requests: any[] = [];
  const effects: (() => unknown)[] = [];
  const hookValues = new Map<number, { value: any; deps: any[] }>();
  const dispatch = (request: unknown) => Promise.resolve(requests.push(request));
  const items = Array.from({ length: 45 }, (_, index) => ({
    ticker: String(index).padStart(6, '0'), name: `종목 ${index}`,
    ncav_ratio: 45 - index, pbr: index < 20 ? 2 : 0.5, per: 10,
    eps: 100, bps: 1000, market: 'KOSPI', sector: '제조', strategies: [],
  }));
  const element = (type: any, props: any) => ({ type, props });
  const stub = new Proxy({}, { get: (_, name) => name === '__esModule' ? true : String(name) });
  function memo(fn: () => unknown, deps: unknown[]) {
    const index = cursor++;
    const entry = hookValues.get(index);
    if (entry && deps.length === entry.deps.length && deps.every((dep, i) => dep === entry.deps[i])) return entry.value;
    const value = fn();
    hookValues.set(index, { value, deps });
    return value;
  }
  const modules: Record<string, any> = {
    react: {
      memo: (component: any) => component, Suspense: 'Suspense',
      useMemo: memo, useCallback: (fn: unknown, deps: unknown[]) => memo(() => fn, deps),
      useSyncExternalStore: (subscribe: (listener: () => void) => () => void, snapshot: () => unknown) => {
        memo(() => { effects.push(() => subscribe(() => {})); }, [subscribe]);
        return snapshot();
      },
      useEffect: (fn: () => unknown) => effects.push(fn),
      useRef: (initial: unknown) => ({ current: initial }),
      useState: (initial: any) => {
        const index = cursor++;
        if (!(index in states)) states[index] = typeof initial === 'function' ? initial() : initial;
        return [states[index], (value: any) => { states[index] = typeof value === 'function' ? value(states[index]) : value; }];
      },
    },
    'next-intl': koreanIntl,
    '@/components/ui/toast': {
      ToastContainer: 'ToastContainer',
      useToast: () => ({ toasts: [], addToast: () => {}, removeToast: () => {} }),
    },
    '@/i18n/strategy-labels': { useStrategyText: () => (id: string) => id },
    '@/lib/utils/krStockNames': { krStockDisplayName },
    '@/lib/utils/usStockNames': { useUsStockDirectory: () => null },
    'react/jsx-runtime': { jsx: element, jsxs: element, Fragment: 'Fragment' },
    'next/navigation': { useRouter: () => ({ push: (url: string) => pushes.push(url) }), useSearchParams: () => new URLSearchParams(query) },
    'next-auth/react': { useSession: () => ({ data: loggedIn ? { user: { id: 'user', role } } : null, status: loggedIn ? 'authenticated' : 'unauthenticated' }) },
    '@/lib/investmentFlow': investmentFlow,
    '@/lib/viewAsUser': { useViewAsUser: () => false },
    '@/components/attendance': { useAttendance: () => null, useAttendanceSettled: () => false },
    '@/lib/hooks': {
      useAppDispatch: () => dispatch,
      useAppSelector: (selector: string) => ({
        selectNcavDailyList: { list: items, state: 'fulfilled', country: 'KR', scanDate: '20261118' },
        selectLikedTickers: [], selectLikedList: [], selectLikesState: 'fulfilled',
      } as Record<string, unknown>)[selector],
    },
    '@/lib/features/algorithmTrade/algorithmTradeSlice': { selectNcavDailyList: 'selectNcavDailyList', reqGetNcavDailyList: (args: unknown) => ({ scan: args }) },
    '@/lib/utils/scanRequest': { scanRequestKey },
    '@/lib/features/stockLikes/useLoadWatchlist': { useLoadWatchlist: () => {} },
    '@/lib/utils': { cn: (...args: unknown[]) => args.filter(Boolean).join(' ') },
    '@/lib/constants/strategies': strategies,
    './filters': filters,
    './build': build,
    './discovery': discovery,
    './buildWords': buildWords,
    './savedBuild': savedBuild,
    './trial': trial,
    './rankRace': rankRace,
    '@/components/mobile-page-header': { useMobileViewport: () => false },
    './components/StockTable': { LiveStocks: 'LiveStocks' },
    './components/DiscoveryEditor': { DiscoveryEditor: 'DiscoveryEditor', useDiscoveryText: () => (key: string) => key },
  };
  const queryExports = {};
  runInNewContext(ts.transpileModule(readFileSync(new URL('../lib/utils/clientQuery.ts', import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, { exports: queryExports, AbortController, queueMicrotask, require: () => modules.react });
  modules['@/lib/utils/clientQuery'] = queryExports;
  const source = readFileSync(new URL('../app/(screener)/screener/ScreenerScreen.tsx', import.meta.url), 'utf8');
  const script = ts.transpileModule(`${source}\nexport { ScreenerContent };`, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  const output = { exports: {} as { ScreenerContent: (props: object) => any } };
  runInNewContext(script, {
    module: output, exports: output.exports, URLSearchParams, console,
    window: { location: { search: query }, history: { replaceState() {} }, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) },
    localStorage: {
      getItem: () => null,
      setItem() {},
      removeItem() {},
    },
    require: (name: string) => modules[name] ?? stub,
  });
  let nodes: any[] = [];
  function render() {
    cursor = 0;
    effects.length = 0;
    nodes = [];
    function visit(node: any) {
      if (Array.isArray(node)) { node.forEach(visit); return; }
      if (!node || typeof node !== 'object') return;
      nodes.push(node);
      visit(node.props?.children);
    }
    visit(output.exports.ScreenerContent({}));
  }
  render();
  return { render, pushes, requests, effects, nodes: () => nodes, find: (type: string) => nodes.find(node => node.type === type) };
}

test('비로그인은 빌드 결과의 상위 10개만 보고, 로그인하면 전부 본다', () => {
  const code = `r=${discovery.discoveryCode('KR', discovery.PROGRESSION_RECIPE)}`;
  const guest = screen(code).find('BuildResults').props;
  assert.equal(guest.rows.length, 10);
  assert.equal(guest.total, 45);
  assert.equal(guest.rows[0].ticker, '000000');
  assert.equal(screen(code, true).find('BuildResults').props.rows.length, 45);
});

test('현재 빌드를 짧은 주소로 공유하고, 기존 스크리너로 가는 링크는 관리자에게도 없다', () => {
  const page = screen('', true, 'admin');
  assert.match(page.find('PageHeader').props.share.path, /^\/build\?r=/);
  assert.equal(page.nodes().find(node => String(node.props?.href ?? '').includes('/screener/legacy')), undefined);
});

test('땅을 고르면 종목 표는 점령한 뒤의 목록과 순위 변화를 보여 준다', async () => {
  const page = screen('', true);
  page.effects.forEach(effect => effect());
  await new Promise(resolve => setImmediate(resolve));
  const market = () => { page.render(); return page.find('DiscoveryEditor').props.stocks(null).props.markets[0]; };
  const before = market();
  assert.equal(before.replacing, null);
  page.find('DiscoveryEditor').props.onSelectLand('pbr.1');
  const after = market();
  assert.deepEqual(Array.from(after.replacing), Array.from(before.stocks, (stock: any) => stock.ticker));
  assert.ok(after.stocks.length > 0);
  assert.ok(after.stocks.every((stock: any) => stock.pbr <= 1));
  page.find('DiscoveryEditor').props.onSelectLand(null);
  assert.equal(market().replacing, null);
});
