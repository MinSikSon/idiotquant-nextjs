import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { createRequire } from "node:module";
import ts from "typescript";
import * as portfolioStocks from "../lib/features/algorithmTrade/portfolioStocks.ts";
import { accruedPoints, buildPortfolioRows, needsAttention, sortPortfolioRows } from "../lib/features/capital/portfolioRows.ts";

const require = createRequire(import.meta.url);

function build(overrides: object = {}) {
  return buildPortfolioRows({
    holdings: [], capital: { stock_list: [], groups: [] }, pending: [], tradingActive: true, isUs: false, exchangeRate: 0, nameOf: () => undefined, ...overrides,
  } as any);
}
const group = { id: "g", name: "운용", is_trading_active: true };
const stock = (symbol: string, extra: object = {}) => ({ symbol, key: symbol, action: "active", group_id: "g", token: 0, ...extra });

for (const [input, code] of [["전방", "000950"], [950, "000950"], ["A000950", "000950"], [" 000950 ", "000950"], ["삼정펄프", "009770"], ["디와이파워", "210540"]]) {
  test(`국내 자동매매 ${input}와 잔고 ${code}를 한 행으로 합친다`, () => {
    const rows = build({ holdings: [{ pdno: code, prdt_name: "보유 이름", hldg_qty: "3" }], capital: { stock_list: [stock(input as string)], groups: [group] } });
    assert.equal(rows.length, 1);
    assert.deepEqual([rows[0].ticker, rows[0].name, rows[0].quantity, rows[0].group?.id], [code, "보유 이름", 3, "g"]);
  });
}

test("이름으로 등록한 국내 ETF는 잔고 코드로 한 번만 표시하고 매매 설정을 유지한다", () => {
  const entry = stock("ACE KRX금현물", { last_result: { code: "insufficient_token" } });
  const holding = { pdno: "411060", prdt_name: " ACE KRX금현물 ", hldg_qty: "10", evlu_amt: "259380", evlu_pfls_rt: "-20.24" };
  const input = { holdings: [holding], capital: { stock_list: [entry], groups: [group] } };
  const rows = build(input);
  assert.equal(rows.length, 1);
  const [row] = rows;
  assert.deepEqual([row.ticker, row.quantity, row.value, row.returnRate, row.group?.id, row.status.code],
    ["411060", 10, 259380, -20.24, "g", "collecting"]);
  assert.equal(row.stock, entry);
  assert.equal(row.stock?.symbol, "ACE KRX금현물");
  assert.equal(build({ ...input, pending: [{ code: "411060" }] })[0].status.code, "pending");
});

test("동일한 국내 ETF 이름에 코드가 여럿이면 잔고를 임의로 연결하지 않는다", () => {
  const holdings = ["111111", "222222", "111111"].map(pdno => ({ pdno, prdt_name: "동명 ETF", hldg_qty: "1" }));
  const rows = build({ holdings, capital: { stock_list: [stock("동명 ETF")], groups: [group] } });
  assert.equal(rows[0].quantity, 0);
  assert.equal(rows.filter(row => !row.group).length, 3);
});

test("미국 종목은 보유 상품명이 티커와 같아도 연결하지 않는다", () => {
  const rows = build({ isUs: true, holdings: [{ pdno: "ABC", prdt_name: "XYZ", hldg_qty: "1" }],
    capital: { stock_list: [stock("XYZ")], groups: [group] } });
  assert.deepEqual(rows.map(row => row.quantity), [0, 1]);
});

test("수량이 없는 잔고는 빼고 그룹 밖 보유 종목은 그룹 없이 남긴다", () => {
  const rows = build({
    holdings: [{ pdno: "005930", hldg_qty: "0" }, { pdno: "000270", hldg_qty: "2" }, { pdno: "003550", hldg_qty: "1" }],
    capital: { stock_list: [stock("000270")], candidate_pool: [stock("003550", { group_id: undefined })], groups: [group] },
  });
  assert.deepEqual(rows.map(row => [row.ticker, row.group?.id, row.stock?.symbol]), [["000270", "g", "000270"], ["003550", undefined, "003550"]]);
});

test("미국 잔고 금액은 환율로 달러로 바꾸고 환율이 없으면 비운다", () => {
  const holdings = [{ pdno: "AAPL", ccld_qty_smtl1: "2", ovrs_now_pric1: "300000", frcr_evlu_amt2: "600000", evlu_pfls_rt1: "-1.5" }];
  const [row] = build({ holdings, isUs: true, exchangeRate: 1500 });
  assert.deepEqual([row.price, row.value, row.returnRate], [200, 400, -1.5]);
  assert.equal(build({ holdings, isUs: true })[0].value, null);
});

test("미국 당일 전량 매도는 결제 전이라도 보유로 보지 않는다", () => {
  assert.deepEqual(build({ holdings: [{ pdno: "AAPL", cblc_qty13: "7", ccld_qty_smtl1: "0" }], isUs: true, exchangeRate: 1500 }), []);
});

for (const [name, input, code, attention] of [
  ["미체결이 다른 상태보다 먼저다", { pending: [{ code: "005930", side: "buy", remaining: "2" }], stock: { last_result: { code: "order_error" } } }, "pending", true],
  ["꺼진 그룹도 오류는 남긴다", { group: { is_trading_active: false }, stock: { last_result: { code: "order_error" } } }, "order_error", true],
  ["그룹이 꺼지면 꺼짐", { group: { is_trading_active: false }, stock: { last_result: { code: "bought" } } }, "off", false],
  ["계좌가 꺼지면 꺼짐", { tradingActive: false }, "off", false],
  ["목표 비중 그룹", { group: { rebalancing: { policy: {} } } }, "rebalancing", false],
  ["비활성 종목은 대기", { stock: { action: "inactive" } }, "idle", false],
  ["예산 부족은 모으는 중", { stock: { last_result: { code: "insufficient_token" } } }, "collecting", false],
  ["조건 미달은 확인 대상이 아니다", { stock: { last_result: { code: "condition_fail" } } }, "condition_fail", false],
  ["모르는 결과 코드", { stock: { last_result: { code: "new_code" } } }, "other", false],
] as const) test(`종목 상태: ${name}`, () => {
  const { stock: stockExtra, group: groupExtra, ...rest } = input as any;
  const [row] = build({ capital: { stock_list: [stock("005930", stockExtra)], groups: [{ ...group, ...groupExtra }] }, ...rest });
  assert.equal(row.status.code, code);
  assert.equal(needsAttention(row), attention);
});

test("확인 먼저는 오류·미체결 순으로, 수익률순은 미보유를 끝에 둔다", () => {
  const rows = build({
    holdings: [{ pdno: "000001", hldg_qty: "1", evlu_amt: "900", evlu_pfls_rt: "1" }, { pdno: "000002", hldg_qty: "1", evlu_amt: "100", evlu_pfls_rt: "5" }],
    capital: { stock_list: [stock("000001"), stock("000002"), stock("000003", { last_result: { code: "no_price" } })], groups: [group] },
    pending: [{ code: "000002" }],
  });
  const order = (sort: Parameters<typeof sortPortfolioRows>[1]) => sortPortfolioRows(rows, sort).map(row => row.ticker);
  assert.deepEqual(order("value"), ["000001", "000002", "000003"]);
  assert.deepEqual(order("returnRate"), ["000002", "000001", "000003"]);
  assert.deepEqual(order("attention"), ["000003", "000002", "000001"]);
});

test("적립 예산 합계에 관심종목 복사본을 더하지 않는다", () => {
  assert.equal(accruedPoints([stock("1", { token: 300 }), stock("2", { token: "200" }), stock("3", { token: 900, group_id: "__likes__" })] as any), 500);
});

test("미국 티커는 대소문자·공백만 정규화한다", () => {
  assert.equal(portfolioStocks.balanceTickerKey(" aapl ", true), "AAPL");
  assert.equal(portfolioStocks.balanceTickerKey("BRK.B", true), "BRK.B");
  assert.equal(portfolioStocks.balanceTickerKey("950", true), "950");
});

test("ETF는 보유 수량이 양수인 종목과 활성 매매 종목을 독립적으로 표시한다", () => {
  const held = portfolioStocks.heldPortfolioTickers([
    { pdno: "A000950", hldg_qty: "1" },
    { pdno: "005930", hldg_qty: "0" },
  ], false);
  const trading = portfolioStocks.activePortfolioTrading([
    { key: "buy", symbol: "전방", action: "active", group_id: "buy" },
    { key: "sell", symbol: "삼정펄프", action: "active", group_id: "sell" },
    { key: "paused", symbol: "005930", action: "active", group_id: "paused" },
    { key: "excluded", symbol: "210540", action: "inactive", group_id: "buy" },
    { key: "likes", symbol: "079960", action: "active", group_id: "__likes__" },
  ], [
    { id: "buy", name: "매수 그룹", is_trading_active: true },
    { id: "sell", name: "매도 그룹", is_trading_active: true, side: "sell" },
    { id: "paused", name: "정지 그룹", is_trading_active: false },
    { id: "__likes__", name: "관심종목", is_trading_active: true },
  ], false);
  assert.deepEqual([...held], ["000950"]);
  assert.deepEqual([...trading], [
    ["000950", { side: "buy", groupName: "매수 그룹" }],
    ["009770", { side: "sell", groupName: "매도 그룹" }],
  ]);
});

test("자동매매 목록도 종목 마스터의 코드에 맞는 이름을 표시한다", () => {
  const tableSource = ts.transpileModule(readFileSync(new URL("../components/balance/stockListTable.tsx", import.meta.url), "utf8") + "\nexports.displayName = resolveDisplayName;", {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  const tableExports: any = {};
  runInNewContext(tableSource, { exports: tableExports, require(name: string) {
    if (name.endsWith("validCorpCode.json")) return JSON.parse(readFileSync(new URL("../public/data/validCorpCode.json", import.meta.url), "utf8"));
    if (name.startsWith("@/") || name.startsWith("./")) return {};
    return require(name);
  } });
  assert.equal(tableExports.displayName("000950"), "전방");
  assert.equal(tableExports.displayName("032850"), "비트컴퓨터");
  assert.equal(tableExports.displayName("210540"), "디와이파워");
  assert.equal(tableExports.displayName("009770"), "삼정펄프");
  assert.equal(tableExports.displayName("079960"), "동양이엔피");
});

for (const [market, isUs, holding] of [
  ["국내", false, { pdno: "005930", hldg_qty: "2", evlu_amt: "250000" }],
  ["미국", true, { pdno: "AAPL", ccld_qty_smtl1: "2", frcr_evlu_amt2: "250000" }],
] as const) test(`${market} 종목 비중은 예수금을 포함한 총 평가금액으로 나눈다`, () => {
  const weights = (totalAssetWon: number) => build({ isUs, exchangeRate: isUs ? 1000 : 0, totalAssetWon, holdings: [holding],
    capital: { stock_list: [stock(isUs ? "MSFT" : "000270")], groups: [group] } }).map(row => row.weight);
  assert.deepEqual(weights(1_000_000), [null, 25]);
  assert.deepEqual(weights(0), [null, null]);
});
