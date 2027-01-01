import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { createRequire } from 'node:module';
import ts from 'typescript';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import * as discovery from '../app/(screener)/screener/discovery.ts';
import * as grid from '../app/(screener)/screener/land/grid.ts';
import * as continent from '../app/(screener)/screener/land/continent.ts';
import * as mapArt from '../app/(screener)/screener/land/mapArt.ts';
import * as images from '../app/(screener)/screener/land/images.ts';
import * as rankRace from '../app/(screener)/screener/rankRace.ts';
import * as starBuild from '../app/(screener)/screener/starBuild.ts';

const require = createRequire(import.meta.url);
const modules: Record<string, unknown> = { '../discovery': discovery, '../land/grid': grid, '../land/continent': continent, '../land/mapArt': mapArt, '../rankRace': rankRace, '../starBuild': starBuild };

function load(name: string, pictures: object = images): any {
    const file = ['ts', 'tsx'].map(type => new URL(`../app/(screener)/screener/components/${name}.${type}`, import.meta.url)).find(url => {
        try { return readFileSync(url); } catch { return false; }
    })!;
    const exports = {};
    runInNewContext(ts.transpileModule(readFileSync(file, 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
    }).outputText, { exports, require: (path: string) => path === '../land/images' ? pictures : modules[path] ?? (path.endsWith('.css') ? {} : path.startsWith('./') ? load(path.slice(2), pictures) : require(path)) });
    return exports;
}

test('땅 그림이 있는 목록도 canvas가 없는 서버에서 그려진다', () => {
    assert.equal(typeof document, 'undefined');
    const rows = [{ land: 'pbr.1', condition: 'pbr', name: 'PBR 1배 이하', applied: 1, values: ['1배'], limit: null }];
    assert.match(renderToString(createElement(load('ConditionRows').ConditionRows, { t: (key: string) => key, rows, onPick() {}, onApply() {} })), /PBR 1배 이하/);
    assert.match(renderToString(createElement(load('LandCards').LandCards, { lands: [{ land: 'pbr.1', name: 'PBR 1배' }] })), /PBR 1배/);
});

test('모바일 특수 땅 카드는 펼치지 않아도 못 갖게 되는 땅과 점령 여부를 보인다', () => {
    const { PROGRESSION_RECIPE, takeKeystone, takeStar } = discovery;
    const owned = takeStar(PROGRESSION_RECIPE, 'pbr.1' as starBuild.StarNodeId, 99, 'KR');
    const card = (recipe: discovery.DiscoveryRecipe, points: number, onReset?: () => void) => renderToString(createElement(load('KeystoneCard', { ...images, landImage: String }).KeystoneCard, {
        t: (key: string) => key, id: 'quality', recipe, country: 'KR', points, disabled: false, onChange() {}, onClose() {}, onReset,
        ownedLand: (condition: string) => recipe === owned && condition === 'pbr' ? 'pbr.1' : undefined,
    }));
    const ready = card(PROGRESSION_RECIPE, 99);
    for (const lost of discovery.KEYSTONES.quality.locks) assert.ok(ready.includes(`keystoneLands.${lost}`), lost);
    assert.match(ready, /<button type="button"[^>]*>land\.grab/);
    assert.doesNotMatch(ready, /data-owned|disabled/);
    assert.match(card(PROGRESSION_RECIPE, 1), /disabled=""[^>]*>land\.grab/);

    const locked = card(owned, 99, undefined);
    assert.equal(locked.match(/data-owned/g)?.length, 1);
    assert.match(locked, /keystoneLocked/);
    assert.doesNotMatch(locked, /land\.grab|keystoneReset/);
    assert.match(card(owned, 99, () => {}), /aria-label="keystoneReset"/);

    const other = card(takeKeystone(PROGRESSION_RECIPE, 'smallCap', 99, 'KR'), 99);
    assert.match(other, /keystoneOther/);
    assert.match(other, /<span>keystones\.smallCap\.name<\/span>/);
});

test('땅 TCG 카드는 단계·설명·유물·종목 수 변화와 점령 버튼을 보인다', () => {
    const html = renderToString(createElement(require('next-intl').NextIntlClientProvider, { locale: 'ko', messages: {}, timeZone: 'Asia/Seoul' }, createElement(load('LandTcg', { ...images, relicImage: String }).LandTcg, {
        t: (key: string) => key, land: 'pbr.6', stage: 0, name: 'PBR 0.5배 이하', level: '6 / 10', desc: '설명', notes: ['보너스'],
        changes: [{ label: '', before: 50, after: 41 }], relics: [{ id: 'near_ncav', text: '금화 주머니' }],
        take: { label: '1P 점령', isDisabled: false, run() {} }, liftFrom() {}, onClose() {},
    })));
    assert.match(html, /role="dialog"/);
    for (const text of ['PBR 0.5배 이하', '6 / 10', '설명', '보너스', '41', '금화 주머니', '1P 점령']) assert.ok(html.includes(text), text);
});
