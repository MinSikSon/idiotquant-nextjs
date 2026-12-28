import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import ts from 'typescript';
import { mergeMessages, pickMessages, routeNamespaces, shellNamespaces, type MessageRoute } from '../i18n/client-messages.ts';

const root = path.resolve(import.meta.dirname, '..');
const read = (file: string) => readFileSync(file, 'utf8');
const resolveImport = (from: string, name: string) => {
    const base = name.startsWith('@/') ? path.join(root, name.slice(2)) : name.startsWith('.') ? path.resolve(path.dirname(from), name) : null;
    return base && [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts')].find(file => /\.tsx?$/.test(file) && existsSync(file) && statSync(file).isFile());
};
const importsOf = (file: string) => ts.preProcessFile(read(file).replace(/^import type [^;]*;/gm, ''), true, true).importedFiles
    .flatMap(({ fileName }) => resolveImport(file, fileName) ?? []);

function namespacesFrom(entry: string) {
    const seen = new Set<string>();
    const queue = [entry];
    const used = new Set<string>();
    for (let file = queue.pop(); file; file = queue.pop()) {
        if (seen.has(file)) continue;
        seen.add(file);
        for (const [, name] of read(file).matchAll(/useTranslations\(\s*["'`]([\w.]+)/g)) used.add(name);
        queue.push(...importsOf(file));
    }
    return used;
}

const entries = readdirSync(path.join(root, 'app'), { recursive: true, encoding: 'utf8' })
    .filter(file => /(^|\/)(page|layout)\.tsx$/.test(file) && file !== 'layout.tsx').map(file => path.join(root, 'app', file));

function providedTo(entry: string) {
    const provided: string[] = [...shellNamespaces];
    for (let dir = path.dirname(entry); dir.startsWith(path.join(root, 'app')); dir = path.dirname(dir)) {
        const layout = path.join(dir, 'layout.tsx');
        if (!existsSync(layout)) continue;
        for (const [, route] of read(layout).matchAll(/<RouteMessages route="(\w+)"/g)) provided.push(...routeNamespaces[route as MessageRoute]);
    }
    return provided;
}

const missing = (used: Set<string>, provided: readonly string[]) => [...used].filter(name => !provided.some(base => name === base || name.startsWith(`${base}.`)));

test('공통 화면이 쓰는 번역은 공통 묶음에 들어 있다', () => {
    for (const entry of ['app/layout.tsx', 'app/not-found.tsx']) assert.deepEqual(missing(namespacesFrom(path.join(root, entry)), shellNamespaces), [], entry);
});

test('각 페이지가 쓰는 번역은 공통 묶음이나 그 페이지의 묶음에 들어 있다', () => {
    assert.ok(entries.length > 30);
    for (const entry of entries) assert.deepEqual(missing(namespacesFrom(entry), providedTo(entry)), [], path.relative(root, entry));
});

test('고른 번역만 남기고 같은 상위 묶음은 합친다', () => {
    const messages = { admin: { debug: { a: '1' }, logo: { b: '2' } }, nav: { c: '3' } };
    const shell = pickMessages(messages, ['admin.debug']);
    assert.deepEqual(shell, { admin: { debug: { a: '1' } } });
    assert.deepEqual(mergeMessages(shell, pickMessages(messages, ['admin.logo'])), { admin: messages.admin });
});
