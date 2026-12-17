
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p: string) => readFileSync(path.join(ROOT, p), "utf8");

const GAME = "app/(game)/games";
const CSS = "app/global.css";

function viewFiles(): string[] {
    const out: string[] = [];
    for (const dir of [GAME, `${GAME}/components`]) {
        for (const f of readdirSync(path.join(ROOT, dir))) {
            if (f.endsWith(".tsx") || (f.endsWith(".ts") && f !== "monsterArt.ts")) {
                out.push(`${dir}/${f}`);
            }
        }
    }
    return out;
}

function block(selector: string): string {
    const css = read(CSS);
    let out = "";
    for (let at = 0; ; ) {
        at = css.indexOf(`\n${selector} {`, at);
        if (at === -1) break;
        const end = css.indexOf("\n}", at);
        out += css.slice(at, end);
        at = end;
    }
    assert.notEqual(out, "", `${CSS} 에 ${selector} 블록이 없다`);
    return out;
}

function declared(selector: string): Set<string> {
    return new Set(block(selector).match(/--rg-[a-z-]+(?=\s*:)/g) ?? []);
}

test("색은 팔레트에서만 온다 — 화면에도 네비에도 안 박는다", () => {
    {
        for (const f of viewFiles()) {
            const hex = read(f).match(/#[0-9a-fA-F]{6}\b/g);
            assert.equal(
                hex,
                null,
                `${f} 에 색이 박혀 있다: ${hex?.join(", ")} — global.css 의 --rg-* 로 옮길 것`,
            );
        }
    }

    {
        const light = declared(":root");
        const used = new Set<string>();
        for (const f of viewFiles()) {
            for (const name of read(f).match(/--rg-[a-z-]+/g) ?? []) used.add(name);
        }
        assert.ok(used.size > 20, `쓰이는 색이 ${used.size}개뿐 — 훑는 자리가 틀렸다`);
        const missing = [...used].filter((n) => !light.has(n));
        assert.deepEqual(missing, [], `${CSS} 에 없는 이름: ${missing.join(", ")}`);
    }
});

test("밝은 쪽과 어두운 쪽이 같은 이름을 갖고, 기억한 칸이 더 흐리다", () => {
    {
        const light = declared(":root");
        const dark = declared("html.dark");
        const onlyLight = [...light].filter((n) => !dark.has(n));
        const onlyDark = [...dark].filter((n) => !light.has(n));
        assert.deepEqual(onlyLight, [], `어두운 쪽에 없다: ${onlyLight.join(", ")}`);
        assert.deepEqual(onlyDark, [], `밝은 쪽에 없다: ${onlyDark.join(", ")}`);
    }

    {
        const value = (selector: string, name: string) => {
            const m = new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`).exec(block(selector));
            assert.ok(m, `${selector} 에 ${name} 이 없다`);
            return m![1];
        };
        const lum = (hex: string) =>
            parseInt(hex.slice(1, 3), 16) + parseInt(hex.slice(3, 5), 16) + parseInt(hex.slice(5, 7), 16);

        for (const base of ["--rg-wall", "--rg-floor", "--rg-corridor", "--rg-door", "--rg-trap"]) {
            assert.ok(
                lum(value("html.dark", `${base}-dim`)) < lum(value("html.dark", base)),
                `어두운 테마에서 ${base}-dim 이 ${base} 보다 안 어둡다`,
            );
            assert.ok(
                lum(value(":root", `${base}-dim`)) > lum(value(":root", base)),
                `밝은 테마에서 ${base}-dim 이 ${base} 보다 안 밝다`,
            );
        }
    }
});

test("지도에서 분수와 웅덩이는 서로 다른 물 색을 쓴다", () => {
    const map = read(`${GAME}/components/MapView.tsx`);
    assert.match(map, /fountain: "var\(--rg-fountain\)"/);
    assert.match(map, /"fountain-dim": "var\(--rg-fountain-dim\)"/);
    assert.match(map, /pool: "var\(--rg-pool\)"/);
    assert.match(map, /"pool-dim": "var\(--rg-pool-dim\)"/);
});
