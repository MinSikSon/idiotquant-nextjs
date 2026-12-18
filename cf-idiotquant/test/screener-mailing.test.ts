import { test } from "node:test";
import assert from "node:assert/strict";

import { discoveryCode, discoveryRecipeFor, EMPTY_RECIPE, PROGRESSION_RECIPE, readDiscoveryCode, startingConditions, topDiscovery, type DiscoveryRecipe } from "@/app/(screener)/screener/discovery";
import { MAILING_PICKS_PER_MARKET, screenerMailingPicks } from "@/lib/server/mailingScan";

const rows = (country: "KR" | "US") => Array.from({ length: 14 }, (_, index) => ({
    ticker: `T${index}`, name: `종목${index}`, country, scan_date: "2026-12-12",
    ncav_ratio: 0.4 + index / 10, pbr: 0.3 + index / 20, per: 4 + index, roe: 5 + index, eps: index % 4 ? 100 : -10,
    net_income: index % 4 ? 1 : -1, bps: 1000, market_cap: 1e11,
}));

const recipes: [string, DiscoveryRecipe][] = [
    ["빈 빌드", EMPTY_RECIPE],
    ["NCAV 전략", { strategy: "ncav", build: { ...startingConditions("ncav"), profit: 1 } }],
    ["성장형 빌드", { ...PROGRESSION_RECIPE, build: { ...PROGRESSION_RECIPE.build, pbr: 4, per: 2, profit: 1 } }],
    ["낮춰 둔 스킬", { ...PROGRESSION_RECIPE, build: { ...PROGRESSION_RECIPE.build, pbr: 4, profit: 1 }, applied: { pbr: 1 } }],
];

test("메일은 같은 빌드에서 스크리너와 같은 종목을 같은 순서로 고른다", () => {
    for (const country of ["KR", "US"] as const) {
        for (const [name, recipe] of recipes) {
            const screener = topDiscovery(rows(country), country, discoveryRecipeFor(country, recipe));
            const mail = screenerMailingPicks(rows(country), country, recipe);
            assert.equal(mail.count, screener.total, `${country} ${name} 종목 수`);
            assert.deepEqual(mail.stocks.map(stock => stock.ticker),
                screener.ranked.slice(0, MAILING_PICKS_PER_MARKET).map(entry => String(entry.row.ticker)), `${country} ${name} 순서`);
        }
    }
});

test("저장한 빌드 코드를 그대로 읽어 메일 빌드를 그린다", () => {
    const recipe = recipes[2][1];
    const code = discoveryCode("KR", recipe);
    const saved = readDiscoveryCode(code)!;
    const mail = screenerMailingPicks(rows("KR"), "US", saved.recipe);
    assert.equal(mail.screener, `/screener?r=${discoveryCode("US", recipe)}`, "함께 보기는 시장마다 그 시장 코드로 연다");
    assert.equal(mail.points, 7);
    assert.deepEqual(mail.funnel.map(step => step.label), ["전체", "+ 가치", "+ 수익"]);
    assert.equal(mail.trees.length, 4);
    for (const tree of mail.trees) {
        assert.ok(tree.tiers.length <= 3 && tree.tiers.every(tier => tier.length <= 3), tree.label);
    }
    assert.equal(mail.trees[0].tiers[0][0].level, 4);
    assert.ok(mail.conditions.length >= 3);
});

test("메일 문구는 받는 사람 언어로 적는다", () => {
    const mail = screenerMailingPicks(rows("KR"), "KR", recipes[2][1], "en");
    assert.deepEqual(mail.funnel.map(step => step.label), ["All", "+ Value", "+ Quality"]);
    assert.equal(mail.name, "Value · Quality");
});
