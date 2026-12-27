import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { createRequire } from 'node:module';
import ts from 'typescript';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import * as images from '../app/(screener)/screener/land/images.ts';

const require = createRequire(import.meta.url);

function load(name: string): any {
    const file = ['ts', 'tsx'].map(type => new URL(`../app/(screener)/screener/components/${name}.${type}`, import.meta.url)).find(url => {
        try { return readFileSync(url); } catch { return false; }
    })!;
    const exports = {};
    runInNewContext(ts.transpileModule(readFileSync(file, 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
    }).outputText, { exports, require: (path: string) => path === '../land/images' ? images : path.endsWith('.css') ? {} : path.startsWith('./') ? load(path.slice(2)) : require(path) });
    return exports;
}

test('땅 그림이 있는 목록도 canvas가 없는 서버에서 그려진다', () => {
    assert.equal(typeof document, 'undefined');
    const rows = [{ land: 'pbr.1', condition: 'pbr', name: 'PBR 1배 이하', applied: 1, values: ['1배'], limit: null }];
    assert.match(renderToString(createElement(load('ConditionRows').ConditionRows, { t: (key: string) => key, rows, onPick() {}, onApply() {} })), /PBR 1배 이하/);
    assert.match(renderToString(createElement(load('LandCards').LandCards, { lands: [{ land: 'pbr.1', name: 'PBR 1배' }] })), /PBR 1배/);
});
