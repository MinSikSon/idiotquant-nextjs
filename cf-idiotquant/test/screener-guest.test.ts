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
import * as worldcup from '@/app/(screener)/screener/worldcup';
import * as discovery from '@/app/(screener)/screener/discovery';
import * as build from '@/app/(screener)/screener/build';
import * as investmentFlow from '@/lib/investmentFlow';
import * as buildWords from '@/app/(screener)/screener/buildWords';
import * as savedBuild from '@/app/(screener)/screener/savedBuild';
import * as rankRace from '@/app/(screener)/screener/rankRace';
import * as trial from '@/app/(screener)/screener/trial';

function screen(query = '', loggedIn = false, savedFilters = {}, { role, discoveryScreen }: { role?: string; discoveryScreen?: boolean } = {}) {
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
    '@/lib/utils/scanFinancials': { scanTradingAmount: () => 0 },
    '@/lib/constants/strategies': strategies,
    './filters': filters,
    './worldcup': worldcup,
    './build': build,
    './discovery': discovery,
    './buildWords': buildWords,
    './savedBuild': savedBuild,
    './trial': trial,
    './rankRace': rankRace,
    '@/components/mobile-page-header': { useMobileViewport: () => false },
    './components/StockTable': { LiveStocks: 'LiveStocks' },
    './components/DiscoveryEditor': { DiscoveryEditor: 'DiscoveryEditor', useDiscoveryText: () => (key: string) => key },
    './components/InvestmentBuild': { InvestmentBuild: 'InvestmentBuild' },
    './components/useBuildResets': { useBuildResets: () => ({ left: null, consume: async () => false }) },
    './components/LiquidityBadge': { LiquidityBadge: 'LiquidityBadge', w52Position: () => null },
    '@/components/research/FactorWorkbench': { __esModule: true, default: 'FactorWorkbench' },
    './components/GroupedResults': { GroupedResults: 'GroupedResults', buildGroups: (rows: unknown[], mode: string) => mode === 'none' ? null : [{ key: 'group', items: rows }], defaultOpenGroups: () => new Set() },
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
  const output = { exports: {} as { ScreenerContent: (props?: { discovery?: boolean }) => any } };
  runInNewContext(script, {
    module: output, exports: output.exports, URLSearchParams, console,
    window: { location: { search: query }, history: { replaceState() {} }, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) },
    localStorage: {
      getItem: (key: string) => key === 'screener:filters' ? JSON.stringify(savedFilters) : null,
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
    visit(output.exports.ScreenerContent({ discovery: discoveryScreen }));
  }
  render();
  return { render, pushes, requests, effects, nodes: () => nodes, find: (type: string) => nodes.find(node => node.type === type) };
}

test('비로그인도 전체 종목을 필터·정렬한 상위 10개를 보고 현재 조건을 공유한다', async () => {
  const page = screen('maxpbr=1&sort=ncav_ratio&order=asc');
  page.effects.forEach(effect => effect());
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(page.requests.length, 1);
  assert.equal(page.requests[0].scan.limit, undefined);
  const rows = page.nodes().filter(node => node.type === 'StockValuationRow');
  assert.equal(rows.length, 10);
  assert.equal(rows[0].props.item.ticker, '000044');
  assert.equal(rows[9].props.item.ticker, '000035');
  const shareUrl = new URL(page.find('PageHeader').props.share.path, 'https://idiotquant.com');
  for (const [key, value] of Object.entries({ maxpbr: '1', order: 'asc', from: 'share' })) {
    assert.equal(shareUrl.searchParams.get(key), value);
  }
  assert.equal(shareUrl.searchParams.get('view'), null);
  assert.equal(shareUrl.searchParams.get('sort'), null, '기본 정렬은 짧은 주소에서 생략한다');
  const reopened = screen(shareUrl.search.slice(1), false, { country: 'US', view: 'table', maxpbr: 0 });
  assert.equal(reopened.nodes().filter(node => node.type === 'StockValuationRow')[0].props.item.ticker, '000044');
  assert.equal(page.find('FactorWorkbench'), undefined);
  const filterButton = page.nodes().find(node => node.type === 'button' && node.props.children?.some?.((child: any) => child === '상세 필터'));
  filterButton.props.onClick();
  page.render();
  assert.ok(page.nodes().some(node => node.props?.['aria-label'] === '상세 필터'));
  assert.equal(page.pushes.length, 0);
  page.nodes().find(node => node.type === 'button' && node.props.children === '결과 해석').props.onClick();
  page.render();
  assert.equal(page.find('ResultSummary').props.list.length, 10);
});

test('목록과 자산 비율은 기존 링크와 저장 설정에서 열 수 있다', () => {
  assert.ok(screen('view=card', false, { view: 'ratio' }).nodes().some(node => node.type?.name === 'TableRow'));
  assert.ok(screen('view=table').nodes().some(node => node.type?.name === 'TableRow'));
  assert.ok(screen('', false, { view: 'ratio' }).find('StockRatioRow'));
});

test('예전 OR 공유 링크도 선택한 전략을 모두 충족하는 종목만 보여준다', () => {
  const single = screen('strategies=ncav');
  assert.ok(single.nodes().some(node => node.type === 'StockValuationRow'));
  const combined = screen('strategies=ncav,low_pbr&mode=OR&from=share');
  assert.ok(combined.nodes().some(node => node.props?.children === '조건에 맞는 종목이 없습니다'));
  const shareUrl = new URL(combined.find('PageHeader').props.share.path, 'https://idiotquant.com');
  assert.equal(shareUrl.searchParams.get('strategies'), 'ncav,low_pbr');
  assert.equal(shareUrl.searchParams.has('mode'), false);
});

test('묶어 보기와 저장된 관심 필터로 비로그인 제한을 벗어나거나 빈 목록이 되지 않는다', () => {
  const page = screen('group=sector&filter=liked');
  assert.equal(page.find('PageHeader').props.title, '종목 발굴');
  assert.equal(page.find('GroupedResults').props.groups[0].items.length, 10);
  const shareUrl = new URL(page.find('PageHeader').props.share.path, 'https://idiotquant.com');
  assert.equal(shareUrl.searchParams.get('filter'), null);
  assert.equal(shareUrl.searchParams.get('group'), 'sector');
});

test('종목 발굴의 관심 버튼은 독립 관심종목 페이지에 연결된다', () => {
  for (const loggedIn of [false, true]) {
    const page = screen('', loggedIn, { filter: 'liked' });
    const watchlist = page.nodes().find(node => node.props?.['aria-label'] === '내 관심종목');
    assert.equal(watchlist.props.href, '/watchlist');
    assert.equal(watchlist.props.onClick, undefined);
    assert.equal(page.find('PageHeader').props.title, '종목 발굴');
  }
});

test('로그인 사용자는 전체 목록의 묶기와 팩터 실험실을 유지한다', () => {
  const page = screen('group=sector', true);
  assert.equal(page.find('GroupedResults').props.groups[0].items.length, 45);
  assert.equal(page.find('FactorWorkbench').props.items.length, 45);
});

test('관리자가 아니면 종목 비교를 고를 수 없다', () => {
  const page = screen();
  const row = page.nodes().find(node => node.type === 'StockValuationRow').props;
  assert.equal(row.actions.toggleComparison, undefined);
  assert.equal(row.comparison, undefined);
  assert.equal(page.nodes().find(node => node.props?.['aria-label'] === '선택한 종목 비교'), undefined);
});


test('기존 스크리너 링크는 관리자에게만 보인다', () => {
  const legacyLink = (role?: string) => screen('', true, {}, { role, discoveryScreen: true }).nodes()
    .find(node => typeof node.props?.href === 'string' && node.props.href.startsWith('/screener/legacy'));
  assert.equal(legacyLink('user'), undefined);
  assert.ok(legacyLink('admin'));
});

test('땅을 고르면 종목 표는 점령한 뒤의 목록과 순위 변화를 보여 준다', async () => {
  const page = screen('', true, {}, { discoveryScreen: true });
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

test('짧은 월드컵 링크로 들어오면 선택 결과와 필터를 복원하고 복귀 주소도 짧게 유지한다', () => {
  const page = screen('w=kaabu', false, { maxper: 5, sectors: ['없는 업종'], filter: 'liked', country: 'US' });
  assert.deepEqual(Array.from(page.find('FilterWorldcup').props.initialAnswers), ['a', 'a', 'b']);
  assert.equal(page.find('FilterWorldcup').props.country, 'KR');
  assert.equal(page.find('FilterWorldcup').props.previewCount(worldcup.worldcupFilters(['a', 'a', 'b'], 'KR')), 45);
  assert.equal(page.find('PageHeader').props.share.path, '/screener?w=kaab');
  page.find('FilterWorldcup').props.onSharePathChange('/screener?w=kbbb');
  page.render();
  assert.equal(page.find('PageHeader').props.share.path, '/screener?w=kbbb');
  const applied = screen('w=kaab&from=share');
  assert.equal(applied.nodes().find(node => node.props?.id === 'screener-worldcup').props.hidden, true);
  assert.equal(applied.find('PageHeader').props.share.path, '/screener?w=kaab&from=share');
  assert.equal(page.nodes().find(node => node.props?.id === 'screener-worldcup').props.hidden, false);
  page.nodes().find(node => node.type === 'button' && node.props.children === '직접 필터로 돌아가기').props.onClick();
  page.render();
  assert.equal(page.nodes().find(node => node.props?.id === 'screener-worldcup').props.hidden, true);
});

test('투자 빌드 링크로 들어오면 빌드를 열고, 적용하면 같은 필터로 목록에 돌아온다', () => {
  const page = screen('b=k21011012000');
  const opened = page.find('InvestmentBuild');
  assert.equal(opened.props.initialBuild.pbr, 2);
  assert.equal(opened.props.initialBuild.mktcap, 2);
  assert.equal(opened.props.countFor(build.EMPTY_BUILD), 45);
  opened.props.onSharePathChange('/screener?b=k21011012000');
  page.render();
  assert.equal(page.find('PageHeader').props.share.path, '/screener?b=k21011012000');
  opened.props.onApply(opened.props.initialBuild, build.buildFilters(opened.props.initialBuild, 'KR'));
  page.render();
  assert.equal(page.nodes().some(node => node.type === 'InvestmentBuild'), false);
  const shared = new URLSearchParams(page.find('PageHeader').props.share.path.split('?')[1]);
  assert.equal(shared.get('maxpbr'), '0.7');
  assert.equal(shared.get('maxper'), '15');
  assert.equal(shared.get('mincap'), '1000');
  assert.match(shared.get('exclude') ?? '', /deficit/);
});
