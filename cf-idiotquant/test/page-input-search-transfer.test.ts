import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import ts from 'typescript';
import { koreanIntl } from './intl-mock.ts';

function navigationHarness(pathname: string) {
  let onClick: (event: unknown) => void;
  let transfer: () => void;
  let inlineReady = pathname === '/analyze';
  let opened = false;
  let temporary: any;
  let removed = false;
  let focused = '';
  let disconnected = false;
  let menuOpen = false;
  const location = new URL(`https://example.com${pathname}`);
  class Element {
    getClientRects() { return [{}]; }
    closest() { return null; }
  }
  class Input extends Element {
    storedValue = '';
    get value() { return this.storedValue; }
    set value(value: string) { this.storedValue = value; }
    style = {};
    setAttribute() {}
    addEventListener() {}
    removeEventListener() {}
    dispatchEvent() {}
    focus() { if (!menuOpen) focused = this === temporary ? 'temporary' : 'search'; }
    remove() { removed = true; }
  }
  const input = new Input();
  const trigger = new class extends Element {
    getAttribute() { return String(opened); }
    click() { opened = true; }
  }();
  const document = {
    body: { append() {} },
    addEventListener(name: string, handler: any) { if (name === 'click') onClick = handler; },
    removeEventListener() {},
    createElement() { temporary = new Input(); return temporary; },
    querySelector(selector: string) {
      if (selector === '[data-page-search-trigger]') return trigger;
      return selector === '[data-analyze-search] [data-page-input]' && inlineReady ? input : null;
    },
  };
  const source = readFileSync(new URL('../components/page-input-shortcuts.tsx', import.meta.url), 'utf8');
  const output = { exports: {} as any };
  runInNewContext(ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, {
    module: output, exports: output.exports, document, Element, HTMLElement: Element, HTMLInputElement: Input,
    URL, Event, getComputedStyle: () => ({ visibility: 'visible' }),
    window: { location, matchMedia: () => ({ matches: true }) },
    MutationObserver: class {
      constructor(callback: () => void) { transfer = callback; }
      observe() {}
      disconnect() { disconnected = true; }
    },
    require(name: string) {
      if (name === 'react') return { useCallback: (callback: unknown) => callback };
      if (name === 'react/jsx-runtime') {
        const element = (type: string, props: unknown) => ({ type, props });
        return { jsx: element, jsxs: element };
      }
      if (name === 'next/navigation') return { usePathname: () => pathname };
      if (name === 'next-intl') return koreanIntl;
      throw new Error(`Unexpected import: ${name}`);
    },
  });
  const main = output.exports.default({});
  assert.equal(main.type, 'main');
  main.props.ref(new Element());
  return {
    click(href = '/analyze', inMenu = false) {
      menuOpen = inMenu;
      const link = {
        href: `https://example.com${href}`,
        hasAttribute: () => false,
        closest: (selector: string) => selector === '#mobile-service-menu[open]' && menuOpen
          ? { close() { menuOpen = false; } } : null,
      };
      const target = new class extends Element { closest() { return link as any; } }();
      onClick({ target, button: 0 });
    },
    arrive() { location.pathname = '/analyze'; location.search = ''; inlineReady = true; transfer(); },
    type(value: string) { temporary.value = value; },
    state: () => ({ opened, focused, removed, disconnected, query: input.value, temporary: Boolean(temporary) }),
  };
}

test('모바일 분석 메뉴 이동 후 임시 입력과 포커스를 본문 검색창으로 전달한다', () => {
  const app = navigationHarness('/screener');
  app.click();
  assert.equal(app.state().focused, 'temporary');
  app.type('삼성');
  app.arrive();
  assert.deepEqual(app.state(), {
    opened: false, focused: 'search', removed: true, disconnected: true, query: '삼성', temporary: true,
  });
});

test('이미 검색 첫 화면이면 숨김 입력 없이 본문 검색창을 즉시 선택한다', () => {
  const app = navigationHarness('/analyze');
  app.click();
  assert.equal(app.state().opened, false);
  assert.equal(app.state().focused, 'search');
  assert.equal(app.state().temporary, false);
});

test('모바일 서비스 메뉴를 닫은 뒤 임시 입력에 포커스를 준다', () => {
  const app = navigationHarness('/');
  app.click('/analyze?search=1', true);
  assert.equal(app.state().focused, 'temporary');
  app.arrive();
  assert.equal(app.state().focused, 'search');
});

test('분석 결과에서 검색 첫 화면으로 돌아갈 때 결과 화면의 모달을 열지 않는다', () => {
  const app = navigationHarness('/analyze?ticker=AAPL');
  app.click();
  assert.equal(app.state().focused, 'temporary');
  assert.equal(app.state().opened, false);
  app.arrive();
  assert.equal(app.state().focused, 'search');
});

test('특정 종목으로 이동할 때는 검색 모달이나 임시 키보드를 열지 않는다', () => {
  const app = navigationHarness('/screener');
  app.click('/analyze?ticker=AAPL');
  assert.equal(app.state().opened, false);
  assert.equal(app.state().temporary, false);
});
