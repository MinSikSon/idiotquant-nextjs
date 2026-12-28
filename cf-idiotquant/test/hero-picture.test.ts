import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import * as jsxRuntime from 'react/jsx-runtime';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import { heroStance } from '../app/(screener)/screener/land/skills.ts';

const script = ts.transpileModule(readFileSync(new URL('../components/hero-picture.tsx', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
}).outputText;

type Situation = { status: string; userId?: string; forge?: object; failed?: boolean };

function draw({ status, userId, forge, failed = false }: Situation, stored = new Map<string, string>()) {
  const output = { exports: {} as any };
  const modules: Record<string, unknown> = {
    react: { useEffect: (effect: () => void) => effect(), useSyncExternalStore: (_: unknown, read: () => unknown) => read() },
    'react/jsx-runtime': jsxRuntime,
    'next-auth/react': { useSession: () => ({ status, data: userId ? { user: { id: userId } } : null }) },
    '@/app/(screener)/screener/components/useForge': { useForge: () => ({ forge, failed }) },
    '@/app/(screener)/screener/land/heroImages': { gearedImage: (form: string, gear: object) => `${form}:${Object.keys(gear).join(',')}` },
    '@/app/(screener)/screener/land/skills': { heroStance },
  };
  const localStorage = { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => { stored.set(key, value); } };
  runInNewContext(script, { exports: output.exports, module: output, require: (name: string) => modules[name], window: { localStorage } });
  return renderToStaticMarkup(createElement(output.exports.default));
}

const forge = { gear: { pbr: 3, liquid: 1 }, lands: ['pbr.1', 'pbr.2', 'per.1'] };

test('로그인하지 않으면 장비를 입지 않은 새내기를 보인다', () => {
  assert.match(draw({ status: 'unauthenticated' }), /src="rookie:"/);
});

test('로그인하면 점령한 땅의 모습에 만든 장비를 입혀 보인다', () => {
  assert.match(draw({ status: 'authenticated', userId: 'member', forge }), /src="warrior:pbr,liquid"/);
});

test('장비를 다시 읽는 동안에는 그 계정의 마지막 모습을 보이고 다른 계정에는 보이지 않는다', () => {
  const stored = new Map<string, string>();
  draw({ status: 'authenticated', userId: 'member', forge }, stored);
  assert.match(draw({ status: 'authenticated', userId: 'member' }, stored), /src="warrior:pbr,liquid"/);
  assert.equal(draw({ status: 'authenticated', userId: 'someone-else' }, stored), '');
  assert.match(draw({ status: 'authenticated', userId: 'someone-else', failed: true }, stored), /src="rookie:"/);
});
