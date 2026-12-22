import assert from 'node:assert/strict';
import { koreanIntl } from './intl-mock.ts';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import ts from 'typescript';
import * as researchAccess from '@/lib/researchAccess';
import { WATCHLIST_HREF } from '@/lib/investmentFlow';

function header(initialY = 0, pathname = '/analyze', role?: 'user' | 'admin', viewAsUser = false, access?: 'granted' | 'subscription-required', mobile = true) {
  const states: unknown[] = [];
  let cursor = 0;
  let effects: (() => unknown)[] = [];
  const listeners = new Map<string, () => void>();
  const window = {
    scrollY: initialY, innerHeight: 800,
    matchMedia: () => ({ matches: mobile, addEventListener() {}, removeEventListener() {} }),
    addEventListener: (name: string, callback: () => void) => listeners.set(name, callback),
    removeEventListener: (name: string) => listeners.delete(name),
  };
  const jsx = (type: unknown, props: unknown) => ({ type, props });
  const output = { exports: {} as any };
  const script = ts.transpileModule(readFileSync(new URL('../components/navigation.tsx', import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  runInNewContext(script, {
    exports: output.exports, module: output, window, process: { env: { NEXT_PUBLIC_PADDLE_CHECKOUT: "false" } },
    AbortController,
    document: {
      body: {},
      documentElement: { scrollHeight: 3000, classList: { add() {}, remove() {} } },
    },
    localStorage: { getItem: () => 'light' },
    ResizeObserver: class { observe() {} disconnect() {} },
    MutationObserver: class { observe() {} disconnect() {} },
    require(name: string) {
      if (name === 'next-intl') return koreanIntl;
      if (name === 'react') return {
        useCallback: <T>(callback: T) => callback,
        useLayoutEffect: (callback: () => unknown) => effects.push(callback),
        useState(initial: unknown) {
          const index = cursor++;
          if (!(index in states)) states[index] = initial;
          return [states[index], (value: any) => { states[index] = typeof value === 'function' ? value(states[index]) : value; }];
        },
        useRef(initial: unknown) {
          const index = cursor++;
          if (!(index in states)) states[index] = { current: initial };
          return states[index];
        },
        useSyncExternalStore(subscribe: (notify: () => void) => unknown, getSnapshot: () => number) {
          effects.push(() => subscribe(() => {}));
          return getSnapshot();
        },
      };
      if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx };
      if (name === 'next/navigation') return { usePathname: () => pathname };
      if (name === 'next-auth/react') return { useSession: () => ({
        status: role ? 'authenticated' : 'unauthenticated',
        data: role ? { user: { id: access ? 'research-test' : undefined, role } } : null,
      }) };
      if (name === '@/lib/viewAsUser') return { useViewAsUser: () => viewAsUser };
      if (name === '@/components/stock-search-provider') return { useStockSearchModal: () => ({ researchGranted: access === 'granted' }) };
      if (name === '@/lib/researchAccess') return researchAccess;
      if (name === '@/lib/investmentFlow') return { WATCHLIST_HREF };
      if (name === '@/lib/utils') return { cn: (...values: unknown[]) => values.filter(Boolean).join(' ') };
      if (name === '@/components/mobile-page-header') return { useMobilePageHeader: () => ({ active: true }), useMobileViewport: () => window.matchMedia().matches };
      return {};
    },
  });
  const nodes = (node: any): any[] => !node || typeof node !== 'object' ? [] : Array.isArray(node) ? node.flatMap(nodes) : [node, ...nodes(node.props?.children)];
  function render() {
    cursor = 0;
    effects = [];
    const tree = nodes(output.exports.default());
    const header = tree.find(node => 'data-navigation-header' in (node.props ?? {}));
    return {
      identity: tree.find(node => node.props?.className?.includes('navigation-analysis-identity')),
      header,
      sidebar: tree.find(node => node.props?.className?.includes('desktop-game-sidebar')),
      desktopMenu: tree.find(node => node.props?.trigger?.props?.className?.includes('navigation-account')),
      analysisButton: nodes(header).find(node => node.props?.showLock === false),
      headerNav: nodes(header).filter(node => node.type === 'nav'),
      bottomNav: tree.find(node => 'data-bottom-navigation' in (node.props ?? {})),
      mobileMenu: tree.find(node => node.type === 'dialog' && node.props.id === 'mobile-service-menu'),
      mobileTrigger: nodes(header).find(node => node.props?.['aria-controls'] === 'mobile-service-menu'),
      boardLinks: tree.find(node => Array.isArray(node.props?.links))?.props.links.map((link: any) => ({ href: link.href, locked: link.locked?.props['aria-label'] })),
      serviceMenus: tree.filter(node => node.type === 'nav' && node.props?.['aria-label'] === '전체 서비스'),
      fixedLogo: nodes(header).find(node => node.props?.['aria-label'] === 'idiotquant 홈'),
      logoCount: tree.filter(node => node.props?.['aria-label'] === 'idiotquant 홈' && !nodes(tree.find(node => node.type === 'dialog')).includes(node)).length,
      title: tree.find(node => 'data-navigation-scroll-title' in (node.props ?? {})),
    };
  }
  render();
  for (const effect of effects) effect();
  return { render, scroll(y: number) { window.scrollY = y; listeners.get('scroll')!(); return render(); } };
}

test('사용자 아이콘 메뉴에 주요 서비스를 순서대로 표시하고 현재 경로를 선택한다', () => {
  for (const pathname of ['/', '/screener', '/analyze']) {
    const { analysisButton, headerNav, bottomNav, mobileMenu, mobileTrigger, boardLinks } = header(0, pathname).render();
    const { desktopMenu, serviceMenus: desktopMenus } = header(0, pathname, undefined, false, undefined, false).render();
    assert.equal(desktopMenu.props.trigger.props['aria-label'], '사용자 및 서비스 메뉴');
    assert.equal(desktopMenus.length, 1);
    assert.equal(boardLinks.length, 0);
    assert.equal(mobileTrigger.props['aria-label'], '사용자 및 서비스 메뉴');
    assert.equal(mobileTrigger.props['aria-haspopup'], 'dialog');
    assert.equal(mobileTrigger.props['aria-controls'], mobileMenu.props.id);
    assert.equal(bottomNav, undefined);
    assert.equal(headerNav.length, 0);
    assert.equal(Boolean(analysisButton), pathname === '/analyze');
    for (const menu of desktopMenus) {
      const links = menu.props.children[0].props.children[2];
      assert.deepEqual(Array.from(links, (node: any) => node.props.href), ['/screener']);
      assert.deepEqual(Array.from(links, (node: any) => node.props.children[1].props.children), ['투자 빌드']);
      assert.equal(links.find((node: any) => node.props['aria-current'] === 'page')?.props.href, pathname === '/screener' ? pathname : undefined);
    }
  }
});

test('비로그인 메뉴에서 리서치 항목이 없어도 종목 검색은 남긴다', () => {
  const { serviceMenus } = header(0, '/', undefined, false, undefined, false).render();
  assert.equal(serviceMenus.length, 1);
  for (const menu of serviceMenus) {
    const research = menu.props.children.find((item: any) => item.props?.['aria-label'] === '종목 리서치');
    assert.equal(research.props.children[2].length, 0);
    assert.equal(research.props.children[1].props.variant, 'menu');
  }
});

test('구독 상태는 리서치 메뉴 잠금에 반영되고 관심종목은 로그인으로 열 수 있다', () => {
  for (const access of ['granted', 'subscription-required'] as const) {
    const { serviceMenus, boardLinks } = header(0, '/', 'admin', false, access, false).render();
    const locked = access === 'subscription-required' ? '유료 구독 필요' : undefined;
    assert.equal(serviceMenus.length, 1);
    assert.equal(boardLinks.find((link: any) => link.href === '/compare').locked, locked);
    for (const menu of serviceMenus) {
      const research = menu.props.children.find((item: any) => item.props?.['aria-label'] === '종목 리서치');
      const watchlist = research.props.children[2].find((link: any) => link.props.href === '/watchlist');
      assert.equal(watchlist.props.children[2], null);
      const compare = research.props.children[2].find((link: any) => link.props.href === '/compare');
      assert.equal(compare.props.children[2]?.props['aria-label'], locked);
    }
  }
});

test('일반 사용자 메뉴에는 투자 빌드·종목 검색·내 관심종목·내 계정만 남고 나머지는 관리자에게만 표시한다', () => {
  const sessions = [
    { role: undefined, viewAsUser: false },
    { role: 'user', viewAsUser: false },
    { role: 'admin', viewAsUser: false },
    { role: 'admin', viewAsUser: true },
  ] as const;
  for (const { role, viewAsUser } of sessions) {
    const { serviceMenus, boardLinks } = header(0, '/screener', role, viewAsUser, undefined, false).render();
    assert.equal(serviceMenus.length, 1);
    assert.deepEqual(Array.from(boardLinks, (link: any) => link.href), role === 'admin' && !viewAsUser ? ['/compare', '/calculator', '/etfs', '/ledger', '/games', '/balance', '/admin'] : []);
    for (const menu of serviceMenus) {
      const section = (label: string) => menu.props.children.find((item: any) => item.props['aria-label'] === label);
      const linksIn = (item: any) => Array.from(item.props.children[2], (link: any) => link.props.href);
      const admin = role === 'admin' && !viewAsUser;
      const primary = section('주요 서비스');
      assert.deepEqual(linksIn(primary), ['/screener']);
      assert.equal(primary.props.children[2][0].props['aria-current'], 'page');
      assert.deepEqual(linksIn(section('종목 리서치')), admin ? ['/compare', '/watchlist'] : role ? ['/watchlist'] : []);
      const otherServices = section('기타 서비스');
      if (admin) {
        assert.deepEqual(linksIn(otherServices), ['/calculator', '/etfs', '/ledger', '/games']);
      } else {
        assert.equal(otherServices, undefined);
      }
    }
  }
});

test('모바일 분석: 종목 정보가 스크롤만큼 접히고 서비스 이름 대신 상단에 놓인다', () => {
  const app = header();
  assert.equal(app.render().identity.props.style.height, 56);
  assert.equal(app.render().title.props.hidden, true);
  const halfway = app.scroll(28);
  assert.equal(halfway.identity.props.style.height, 28);
  assert.equal(halfway.title.props.hidden, true);
  const collapsed = app.scroll(56);
  assert.equal(collapsed.identity.props.style.height, 0);
  assert.equal(collapsed.title.props.hidden, false);
  assert.ok(collapsed.fixedLogo.props.className.split(' ').includes('hidden'));
  assert.ok(collapsed.fixedLogo.props.className.split(' ').includes('md:inline-flex'));
  assert.equal(app.scroll(500).identity.props.style.height, 0);
  const restored = app.scroll(0);
  assert.equal(restored.identity.props.style.height, 56);
  assert.equal(restored.title.props.hidden, true);
  assert.ok(restored.fixedLogo.props.className.split(' ').includes('inline-flex'));
  assert.equal(restored.logoCount, 1);
});

test('스크롤 위치를 복원해 진입하면 처음부터 종목 정보를 상단에 표시한다', () => {
  const app = header(300);
  assert.equal(app.render().identity.props.style.height, 0);
  assert.equal(app.render().title.props.hidden, false);
  assert.equal(app.scroll(-10).identity.props.style.height, 56);
});


test('모바일 발굴: 페이지 제목이 시장 탭보다 먼저 표시되고 스크롤 시 상단 요약으로 이어진다', () => {
  const app = header(0, '/screener');
  const initial = app.render();
  const children = initial.header.props.children.flat(Infinity).filter(Boolean);
  const identityIndex = children.findIndex((node: any) => node.props?.className?.includes('navigation-analysis-identity'));
  const tabsIndex = children.findIndex((node: any) => 'data-navigation-tabs' in (node.props ?? {}));
  assert.ok(identityIndex >= 0);
  assert.ok(tabsIndex > identityIndex);
  assert.equal(initial.identity.props.style.height, 56);
  assert.equal(initial.title.props.hidden, true);
  assert.equal(app.scroll(28).identity.props.style.height, 28);
  const scrolled = app.scroll(100);
  assert.equal(scrolled.identity.props.style.height, 0);
  assert.equal(scrolled.title.props.hidden, false);
  assert.equal(app.scroll(0).title.props.hidden, true);
});

test('모바일 발굴: 스크롤을 복원해 돌아와도 고정 요약을 바로 표시한다', () => {
  const app = header(300, '/screener');
  assert.equal(app.render().identity.props.style.height, 0);
  assert.equal(app.render().title.props.hidden, false);
});

test('공통 모바일 헤더: 최상단에서만 맨 왼쪽에 홈 링크를 표시하고 데스크톱은 항상 표시한다', () => {
  for (const pathname of ['/', '/compare', '/balance', '/analyze', '/screener', '/etfs']) {
    const app = header(0, pathname);
    for (const view of [app.render(), app.scroll(100), app.scroll(0)]) {
      assert.equal(view.fixedLogo.props.href, '/');
      assert.equal(view.logoCount, 1);
    }
    const classes = (view: ReturnType<typeof app.render>) => view.fixedLogo.props.className.split(' ');
    assert.ok(classes(app.render()).includes('inline-flex'));
    assert.ok(!classes(app.render()).includes('hidden'));
    const scrolled = classes(app.scroll(100));
    assert.ok(scrolled.includes('hidden') && scrolled.includes('md:inline-flex'));
    assert.ok(!classes(app.scroll(0)).includes('hidden'));
  }
});

test('게임은 상단 헤더와 데스크톱 사이드바의 전환 너비가 같다', () => {
  const view = header(0, '/games').render();
  assert.match(view.header.props.className, /\blg:hidden\b/);
  assert.match(view.sidebar.props.className, /\blg:flex\b/);
  assert.equal(view.fixedLogo.props.href, '/');
  assert.equal(view.sidebar.props.children[0].props.children.props.href, '/');
});
