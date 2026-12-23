import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import * as jsxRuntime from 'react/jsx-runtime';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextIntlClientProvider, useTranslations } from 'next-intl';
import ts from 'typescript';
import { passDaysLeft } from '@/lib/researchAccess';

const messages = JSON.parse(readFileSync(new URL('../messages/ko.json', import.meta.url), 'utf8'));
const script = ts.transpileModule(readFileSync(new URL('../components/menu-board.tsx', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
}).outputText;

function render(props: object, pass: { researchGranted: boolean; researchExpiresAt: string | null } = { researchGranted: false, researchExpiresAt: null }) {
  const output = { exports: {} as any };
  const loaders = ['저장한 빌드 상태', '관심종목 상태'];
  const icons = new Proxy({}, { get: () => () => null });
  const modules: Record<string, unknown> = {
    'react/jsx-runtime': jsxRuntime,
    'next-intl': { useTranslations },
    'next/link': { __esModule: true, default: (link: object) => createElement('a', link) },
    'next/dynamic': { __esModule: true, default: () => { const label = loaders.shift(); return () => label; } },
    'next-auth/react': { signOut() {} },
    '@/components/authButton': { __esModule: true, default: ({ callbackUrl }: { callbackUrl: string }) => `로그인 버튼 ${callbackUrl}` },
    'lucide-react': icons,
    '@/components/language-select': { LanguageSelect: () => '한국어' },
    '@/components/stock-search-provider': { StockSearchTrigger: () => '종목 검색창', useStockSearchModal: () => pass },
    '@/lib/investmentFlow': { WATCHLIST_HREF: '/watchlist' },
    '@/lib/researchAccess': { passDaysLeft },
    '@/lib/themePreference': { useTheme: () => 'light', setTheme() {} },
    '@/lib/utils': { cn: (...values: unknown[]) => values.filter(Boolean).join(' ') },
    './menu-board.module.css': { __esModule: true, default: {} },
  };
  runInNewContext(script, { exports: output.exports, module: output, require: (name: string) => modules[name], window: { location: { search: '?ticker=005930' } } });
  const board = createElement(output.exports.MenuBoard, { open: true, status: 'authenticated', badge: null, pathname: '/', links: [], ...props });
  return renderToStaticMarkup(createElement(NextIntlClientProvider as any, { locale: 'ko', messages, timeZone: 'Asia/Seoul' }, board));
}

const hrefs = (html: string) => [...html.matchAll(/href="([^"]+)"/g)].map(match => match[1]);

test('로그인한 현황판은 빌드·관심종목·계정 카드와 로그아웃을 보여준다', () => {
  const html = render({ userName: '홍길동', pathname: '/screener' });
  assert.deepEqual(hrefs(html), ['/screener', '/watchlist', '/profile']);
  assert.match(html, /저장한 빌드 상태/);
  assert.match(html, /관심종목 상태/);
  assert.match(html, /홍길동/);
  assert.match(html, /로그아웃/);
  assert.equal(html.match(/aria-current="page"/g)?.length, 1);
});

test('비로그인 현황판은 개인 카드 대신 보던 화면으로 돌아오는 로그인 버튼과 약관을 보여주고 로그인 화면에서는 숨긴다', () => {
  const html = render({ status: 'unauthenticated', pathname: '/analyze' });
  assert.deepEqual(hrefs(html), ['/screener', '/terms', '/privacy']);
  assert.match(html, /로그인 버튼 \/analyze\?ticker=005930/);
  assert.doesNotMatch(html, /저장한 빌드 상태|관심종목 상태|로그아웃/);
  const loginPage = render({ status: 'unauthenticated', pathname: '/login' });
  assert.deepEqual(hrefs(loginPage), ['/screener']);
  assert.doesNotMatch(loginPage, /로그인 버튼/);
});

test('메뉴가 닫혀 있으면 빌드와 관심종목을 불러오지 않는다', () => {
  assert.doesNotMatch(render({ open: false }), /저장한 빌드 상태|관심종목 상태/);
});

test('이용권 카드는 남은 날·기간 없는 이용·잠김을 구분한다', () => {
  const expiresAt = new Date(Date.now() + 2.5 * 86_400_000).toISOString();
  assert.match(render({}, { researchGranted: true, researchExpiresAt: expiresAt }), /<b>3<\/b>일 남음/);
  assert.match(render({}, { researchGranted: true, researchExpiresAt: null }), /이용 중/);
  assert.match(render({}), /이용권 필요/);
});
