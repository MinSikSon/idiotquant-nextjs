import { test } from "node:test";
import assert from "node:assert/strict";

import { buildCode, EMPTY_BUILD } from "@/app/(screener)/screener/build";
import { buildWords } from "@/app/(screener)/screener/buildWords";
import { discoveryCode, readDiscoveryCode, recipeConditions, recipeTitle } from "@/app/(screener)/screener/discovery";
import { readSharedBuild } from "@/app/(build)/build/sharedBuild";
import { discoveryTranslator, screenerMailingPicks } from "@/lib/server/mailingScan";

const code = "6.k.503000000g00080o100.00000000000000000.contrarian";
const star = readDiscoveryCode(code)!.recipe;

test("별자리 빌드 공유 링크는 같은 빌드로 열리고 같은 빌드로 시작한다", () => {
    const shared = readSharedBuild({ r: code })!;
    for (const link of [shared.path, shared.start]) {
        const opened = readDiscoveryCode(new URL(link, "https://x").searchParams.get("r"))!;
        assert.equal(discoveryCode(opened.country, opened.recipe), code);
    }
    assert.ok(shared.start.startsWith("/screener?"));
    assert.equal(shared.recipe?.keystone, "contrarian");
});

test("예전 빌드 링크는 그대로 열리고 읽을 수 없는 링크는 열지 않는다", () => {
    const old = readSharedBuild({ b: buildCode("US", EMPTY_BUILD) })!;
    assert.equal(old.country, "US");
    assert.equal(old.trees?.length, 4);
    assert.equal(old.start, "/screener?mailing=1");
    assert.equal(readSharedBuild({}), null);
    assert.equal(readSharedBuild({ r: "nope", b: "nope" }), null);
    assert.equal(readSharedBuild({ r: ["1", "2"] }), null);
});

test("공유·메일 이름과 조건은 종목이 없어도 스크리너와 같다", () => {
    for (const [locale, keystone] of [["ko", "역발상"], ["en", "Contrarian"], ["ja", "逆張り"]] as const) {
        const shared = readSharedBuild({ r: code })!.picks([], locale);
        const mail = screenerMailingPicks([], "KR", star, locale);
        assert.ok(shared.name.startsWith(`${keystone} · `), shared.name);
        assert.equal(shared.name, mail.name);
        const t = discoveryTranslator(locale);
        assert.equal(shared.name, recipeTitle(star, t, () => ""));
        const { levelLabel } = buildWords(t, "KR");
        assert.deepEqual(shared.conditions, recipeConditions("KR", star).map(({ skill, level }) => levelLabel(skill, level - 1)));
        assert.equal(shared.count, 0);
    }
});
