import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { parse } from '@formatjs/icu-messageformat-parser';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const locales = ['ko', 'en', 'ja'];
const HANGUL = /[가-힣]/;
const exceptions = JSON.parse(fs.readFileSync(path.join(root, 'scripts', 'i18n-exceptions.json'), 'utf8'));

function leaves(obj, prefix = '', out = new Map()) {
    for (const [k, v] of Object.entries(obj)) {
        const key = prefix ? `${prefix}.${k}` : k;
        if (v && typeof v === 'object') leaves(v, key, out); else out.set(key, String(v));
    }
    return out;
}
function argNames(nodes, out = new Set()) {
    for (const n of nodes) {
        if (n.value !== undefined && n.type !== 0) out.add(n.value);
        for (const opt of Object.values(n.options ?? {})) argNames(opt.value, out);
        if (n.children) argNames(n.children, out);
    }
    return out;
}
const placeholders = s => [...argNames(parse(s, { ignoreTag: false }))].sort().join(',');

const ARG_EXCEPTIONS = new Set(['investmentBuild.skills.mktcap.levelKR', 'discovery.skills.liquid.levelKR', 'discovery.skills.revenue.level']);
const problems = [];
const dict = Object.fromEntries(locales.map(l => [l, leaves(JSON.parse(fs.readFileSync(path.join(root, 'messages', `${l}.json`), 'utf8')))]));
for (const l of ['en', 'ja']) {
    for (const [k, v] of dict.ko) {
        if (!dict[l].has(k)) problems.push(`${l}: 키 없음 ${k}`);
        else if (!dict[l].get(k).trim() && v.trim()) problems.push(`${l}: 빈 값 ${k}`);
        else if (!ARG_EXCEPTIONS.has(k) && placeholders(dict[l].get(k)) !== placeholders(v)) problems.push(`${l}: 자리표시자 다름 ${k}`);
        else if (HANGUL.test(dict[l].get(k))) problems.push(`${l}: 한글이 남음 ${k}`);
    }
    for (const k of dict[l].keys()) if (!dict.ko.has(k)) problems.push(`${l}: ko 에 없는 키 ${k}`);
}

function hangulLines(file) {
    const text = fs.readFileSync(file, 'utf8');
    const src = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const lines = text.split('\n');
    const hits = new Set();
    const remaining = new Map();
    for (const text of exceptions[path.relative(root, file)] ?? []) remaining.set(text, (remaining.get(text) ?? 0) + 1);
    const visit = node => {
        const isText = ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isJsxText(node)
            || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node);
        if (isText && HANGUL.test(node.getText(src))) {
            const call = node.parent && ts.isCallExpression(node.parent) ? node.parent.expression.getText(src) : '';
            const inImport = ts.isImportDeclaration(node.parent) || ts.isExportDeclaration(node.parent);
            if (!/^console\./.test(call) && !inImport) {
                const line = src.getLineAndCharacterOfPosition(node.getStart(src)).line;
                const value = node.getText(src);
                const count = remaining.get(value) ?? 0;
                if (count > 0) remaining.set(value, count - 1);
                else hits.add(line);
            }
        }
        ts.forEachChild(node, visit);
    };
    visit(src);
    return [...hits].sort((a, b) => a - b).map(i => [i + 1, lines[i].trim()]);
}

function walk(p, out = []) {
    const stat = fs.statSync(p);
    if (stat.isFile()) { if (/\.(tsx?|mts)$/.test(p) && !p.endsWith('.d.ts')) out.push(p); return out; }
    for (const e of fs.readdirSync(p)) if (e !== 'node_modules') walk(path.join(p, e), out);
    return out;
}

const dictOnly = process.argv.includes('--dict');
const args = process.argv.slice(2).filter(a => a !== '--dict');
const files = dictOnly ? [] : (args.length ? args : ['app', 'components', 'lib']).flatMap(a => walk(path.resolve(a)));
let total = 0;
const byFile = [];
for (const f of files) {
    const hits = hangulLines(f);
    if (!hits.length) continue;
    total += hits.length;
    byFile.push([path.relative(root, f), hits]);
}
if (args.length) for (const [f, hits] of byFile) for (const [n, l] of hits) console.log(`${f}:${n}  ${l.slice(0, 140)}`);
else for (const [f, hits] of byFile.sort((a, b) => b[1].length - a[1].length)) console.log(`${String(hits.length).padStart(5)}  ${f}`);
console.log(`\n사전 키 ${dict.ko.size}개 · 문제 ${problems.length}건 · 남은 한글 ${total}줄 / ${byFile.length}개 파일`);
for (const p of problems.slice(0, 50)) console.log(`  ${p}`);
process.exit(problems.length ? 1 : 0);
