import assert from "node:assert/strict";
import test from "node:test";
import { createTranslator } from "next-intl";
import { PROGRESSION_RECIPE, strongestStrategy, type DiscoveryRecipe } from "../app/(screener)/screener/discovery.ts";
import { createPausedGroup, defaultGroupName, readStockList, stockListText } from "../lib/features/capital/stockList.ts";
import { stockPlacement } from "../lib/features/capital/stockPlacement.ts";
import en from "../messages/en.json" with { type: "json" };
import ja from "../messages/ja.json" with { type: "json" };
import ko from "../messages/ko.json" with { type: "json" };

const korean = [{ ticker: "001720", name: "신영증권" }, { ticker: "0126Z0", name: "이름 (우)" }];
const american = [{ ticker: "AAPL", name: "Apple Inc." }, { ticker: "BRK.B", name: "Berkshire (Class B)" }];

for (const [locale, messages] of Object.entries({ ko, en, ja })) {
    test(`${locale} 화면에서 복사한 글은 전략·날짜·종목 그대로 읽힌다`, () => {
        const found = [messages.discovery, messages.investmentBuild].find(section => "copyHeading" in section)!;
        const t = createTranslator({ locale, messages: { list: found } as any, namespace: "list" }) as any;
        for (const [country, stocks] of [["KR", korean], ["US", american]] as const) {
            const heading = t("copyHeading", { strategy: "S-RIM", market: t(`copyMarket.${country}`), count: 2, date: "2026-12-24" });
            const text = stockListText(heading, stocks, t("copyFooter", { url: "https://idiotquant.com/build?r=6.k.5" }));
            assert.deepEqual(readStockList(text, country), { strategy: "S-RIM", date: "2026-12-24", stocks });
            assert.deepEqual(readStockList(text, country === "KR" ? "US" : "KR").stocks, []);
        }
    });
}

test("첫 줄이 없어도 종목은 읽고 같은 종목은 한 번만 넣는다", () => {
    assert.deepEqual(readStockList("신영증권 (001720)\r\n메모\r\n1. 신영증권 (001720)", "KR"), { strategy: undefined, date: undefined, stocks: [korean[0]] });
});

test("같은 이름의 그룹이 있으면 번호를 붙인다", () => {
    assert.equal(defaultGroupName("2026-12-24", "마법공식", []), "2026-12-24_마법공식");
    assert.equal(defaultGroupName("2026-12-24", "마법공식", ["2026-12-24_마법공식", "2026-12-24_마법공식_2"]), "2026-12-24_마법공식_3");
});

test("자동 이름에는 글자·숫자·하이픈·밑줄만 남는다", () => {
    assert.equal(defaultGroupName("2026-12-26", "가치 · 수익 · 안전", []), "2026-12-26_가치_수익_안전");
    assert.equal(defaultGroupName("2026-12-26", "Low P/B", []), "2026-12-26_Low_P_B");
    assert.equal(defaultGroupName("2026-12-26", "マジック・フォーミュラ", []), "2026-12-26_マジック_フォーミュラ");
    assert.equal(defaultGroupName("2026-12-26", "S-RIM", ["2026-12-26_S-RIM"]), "2026-12-26_S-RIM_2");
});

test("회사 이름으로 저장된 후보도 찾고 처음 보는 종목은 코드 그대로 넣는다", () => {
    const groups = [{ id: "a", name: "장기 보유", is_trading_active: true }];
    const candidates = [{ symbol: "신영증권", key: "", group_id: "a" }, { symbol: "001270", key: "", group_id: null }];
    const place = (ticker: string) => stockPlacement(ticker, "KR", groups, candidates);
    assert.deepEqual(place("001720"), { symbol: "신영증권", group: "장기 보유" });
    assert.deepEqual(place("001270"), { symbol: "001270", group: null });
    assert.deepEqual(place("005930"), { symbol: "005930", group: null });
});

function server({ pauseWorks = true } = {}) {
    const old = { id: "old", name: "새것", is_trading_active: true };
    const group = { id: "new", name: "새것", is_trading_active: true };
    const filledWhile: boolean[] = [];
    return {
        filledWhile, known: [old],
        steps: {
            create: async () => ({ groups: [old, { ...group }] }),
            pause: async (id: string) => { assert.equal(id, "new"); if (pauseWorks) group.is_trading_active = false; return { groups: [old, { ...group }] }; },
            fill: async (id: string) => { assert.equal(id, "new"); filledWhile.push(group.is_trading_active); },
        },
    };
}

test("종목은 매매가 꺼진 새 그룹에만 들어간다", async () => {
    const { steps, known, filledWhile } = server();
    await createPausedGroup(steps, known);
    assert.deepEqual(filledWhile, [false]);
});

test("매매가 꺼지지 않으면 종목을 넣지 않는다", async () => {
    const { steps, known, filledWhile } = server({ pauseWorks: false });
    await assert.rejects(createPausedGroup(steps, known));
    assert.deepEqual(filledWhile, []);
});

test("전략 이름은 지금 켜 둔 조건으로 이룬 것 중 가장 까다로운 것을 쓴다", () => {
    const recipe: DiscoveryRecipe = { ...PROGRESSION_RECIPE, build: { ...PROGRESSION_RECIPE.build, pbr: 4, ncav: 4 } };
    assert.equal(strongestStrategy(recipe, "KR"), "ncav");
    assert.equal(strongestStrategy({ ...recipe, applied: { ncav: 1 } }, "KR"), "near_ncav");
    assert.equal(strongestStrategy({ ...recipe, applied: { ncav: 0 } }, "KR"), null);
    assert.equal(strongestStrategy(PROGRESSION_RECIPE, "KR"), null);
});
