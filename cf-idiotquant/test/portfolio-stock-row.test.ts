import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { createRequire } from "node:module";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { koreanIntl } from "./intl-mock.ts";
import * as fundingInsights from "../lib/features/capital/fundingInsights.ts";
import * as portfolioRows from "../lib/features/capital/portfolioRows.ts";
import * as tradingResult from "../lib/features/capital/tradingResult.ts";
import * as tradingSummary from "../lib/features/capital/tradingSummary.ts";
import * as tradingTime from "../lib/features/capital/tradingTime.ts";

const require = createRequire(import.meta.url);
const styles = { default: new Proxy({}, { get: (_target, name) => String(name) }) };

function load(file: string, reactModule: object) {
  const exports: any = {};
  const source = ts.transpileModule(readFileSync(new URL(file, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  runInNewContext(source, { exports, Date, Intl, require(name: string) {
    if (name === "react") return reactModule;
    if (name === "next-intl") return koreanIntl;
    if (name === "next/navigation") return { useRouter: () => ({ push: () => {} }) };
    if (name.endsWith("/portfolioRows")) return portfolioRows;
    if (name.endsWith("/tradingResult")) return tradingResult;
    if (name.endsWith("/tradingSummary")) return tradingSummary;
    if (name.endsWith("/tradingTime")) return tradingTime;
    if (name.endsWith("/fundingInsights")) return fundingInsights;
    if (name.endsWith("/clientClock")) return { useClientClock: () => Date.parse("2026-12-23T22:07:00+09:00") };
    if (name === "./money") return { useRoundedWon: () => (value: number) => `${Math.round(value).toLocaleString("ko-KR")}원` };
    if (name === "./shared") return { fmtUsd: (value: number) => `$${value.toFixed(2)}` };
    if (name === "@/lib/utils") return { cn: (...values: unknown[]) => values.filter(Boolean).join(" ") };
    if (name.endsWith(".module.css")) return { __esModule: true, ...styles };
    if (name.startsWith("@/") || name.startsWith("./")) return {};
    return require(name);
  } });
  return exports;
}

const opened = { ...React, useState: (initial: unknown) => [initial === false ? true : initial, () => {}] };
const { StockRow } = load("../components/balance/portfolioStocks.tsx", opened);
const nodes = (node: any): any[] => !node || typeof node !== "object" ? [] : Array.isArray(node) ? node.flatMap(nodes) : [node, ...nodes(node.props?.children)];
const text = (node: any): string => typeof node === "string" || typeof node === "number" ? String(node) : Array.isArray(node) ? node.map(text).join("") : node?.props ? text(node.props.children) : "";

function rowFor(isUs: boolean, { stock, group, holding, tradingActive = true }: { stock?: object; group?: object; holding?: object; tradingActive?: boolean }) {
  const symbol = isUs ? "AAPL" : "005930";
  const [row] = portfolioRows.buildPortfolioRows({
    holdings: holding ? [{ pdno: symbol, prdt_name: "테스트 종목", ...holding }] : [],
    capital: {
      stock_list: stock ? [{ symbol, key: symbol, action: "active", group_id: group ? "g" : undefined, token: 100, ...stock }] : [],
      groups: group ? [{ id: "g", name: "운용", is_trading_active: true, ...group }] : [],
    } as any,
    pending: [], tradingActive, isUs, exchangeRate: 1000, totalAssetWon: 0, nameOf: () => undefined,
  });
  return row;
}

const props = (isUs: boolean, row: object, extra: object = {}) => ({
  row, country: isUs ? "US" : "KR", exchangeRate: 1000, tradingActive: true, balanceReady: true, capitalReady: true, onOpenOrder: () => {}, ...extra,
});
const html = (isUs: boolean, row: object, extra: object = {}) => renderToStaticMarkup(React.createElement(StockRow, props(isUs, row, extra)));
const plain = (markup: string) => markup.replace(/<[^>]*>/g, "").replaceAll("&gt;", ">").replaceAll("&lt;", "<");

for (const isUs of [false, true]) {
  for (const [name, setup, tradingActive, expected] of [
    ["매수 그룹", { group: { side: "buy" }, stock: {} }, true, "자동매매 · 매수 · 운용"],
    ["매도 그룹", { group: { side: "sell" }, stock: {} }, true, "자동매매 · 매도 · 운용"],
    ["방향 미지정", { group: {}, stock: {} }, true, "자동매매 · 매수 · 운용"],
    ["계좌 자동매매 OFF", { group: { side: "sell" }, stock: {} }, false, "자동매매 OFF · 매도 · 운용"],
    ["그룹 OFF", { group: { is_trading_active: false }, stock: {} }, true, "자동매매 제외 · 매수 · 운용"],
    ["그룹 없음", { stock: {} }, true, "자동매매 제외 · 미지정"],
    ["미등록", {}, true, ""],
  ] as const) test(`${isUs ? "US" : "KR"}: ${name} 종목은 이름 옆 아이콘 하나로 상태와 그룹을 알린다`, () => {
    const row = rowFor(isUs, { ...setup, holding: { hldg_qty: "1", ccld_qty_smtl1: "1" }, tradingActive });
    const markup = html(isUs, row, { tradingActive });
    const labels = [...markup.matchAll(/role="img" title="([^"]*)" aria-label="([^"]*)"/g)];
    assert.deepEqual(labels.map(([, title, label]) => [title, label]), expected ? [[expected, expected]] : []);
    if (expected) assert.ok(!plain(markup).includes(expected));
  });
}

for (const [label, isUs, holding, expected] of [
  ["당일 매수 후 결제 전", true, { cblc_qty13: "0", ccld_qty_smtl1: "7" }, "7"],
  ["체결 기준 수량 누락", true, { cblc_qty13: "7", ccld_qty_smtl1: " " }, "7"],
  ["소수점 잔고", true, { cblc_qty13: "0.000012", ccld_qty_smtl1: "0.000012" }, "0.000012"],
  ["국내 잔고", false, { hldg_qty: "7", ord_psbl_qty: "3" }, "7"],
] as const) test(`보유수량을 표시하고 전량 매도에 그대로 넘긴다: ${label}`, () => {
  const row = rowFor(isUs, { holding });
  const orders: unknown[][] = [];
  assert.match(plain(html(isUs, row)), new RegExp(`보유수량${expected.replace(".", "\\.")}주`));
  const component = load("../components/balance/portfolioStocks.tsx", { ...opened, useSyncExternalStore: () => 0 });
  const tree = component.StockRow(props(isUs, row, { onOpenOrder: (...args: unknown[]) => orders.push(args) }));
  nodes(tree).find(node => node.type === "button" && text(node) === "전량 매도").props.onClick();
  assert.deepEqual(orders, [[row.holding, "sell", expected]]);
});

for (const isUs of [false, true]) test(`${isUs ? "US" : "KR"}: 자동매매 오류의 시각과 사유가 title 밖 본문에 표시된다`, () => {
  const row = rowFor(isUs, { group: {}, stock: { last_result: { at: "2026-11-18T14:51:23Z", code: "order_error", msg: "주문가능금액 부족" } } });
  const body = plain(html(isUs, row));
  assert.match(body, /주문 오류11-18 23:51/);
  assert.equal(body.match(/주문가능금액 부족/g)?.length, 2);
});

const conditionResult = (last_result: object) => plain(html(true, rowFor(true, { group: { quant_rule: { ncav_ratio: 3 } }, stock: { ncavRatio: "4.1", last_result } })));

test("조건 미달은 현재 설정 대신 주문 당시의 비교 방향과 차이를 모두 표시한다", () => {
  const body = conditionResult({ code: "condition_fail", failures: [
    { key: "ncav_ratio", actual: 1.22, threshold: 1.5 },
    { key: "max_pbr", actual: 2.5, threshold: 2 },
    { key: "portfolio_weight", actual: 10, threshold: 10 },
  ] });
  assert.match(body, /조건 미달 NCAV 1\.22 \/ >1\.50 \(−0\.28\) \+2/);
  assert.match(body, /PBR 2\.50 \/ ≤\s?2\.00 \(\+0\.50\)/);
  assert.match(body, /비중 10\.00% \/ <\s?10\.00% \(같음\)/);
});

test("예전 메시지에 두 값이 있는 경우만 NCAV 차이를 표시한다", () => {
  assert.match(conditionResult({ code: "condition_fail", msg: "NCAV 1.23456 ≤ 기준 1.5" }), /−0.26544/);
  assert.match(conditionResult({ code: "condition_fail", msg: "매수 조건(NCAV) 미달" }), /판정 수치 기록 없음/);
});

test("NCAV 판정값이 없으면 계산하지 못한 이유를 남긴다", () => {
  assert.match(conditionResult({ code: "condition_fail", msg: "NCAV 계산용 시가총액 없음",
    failures: [{ key: "ncav_ratio", actual: null, threshold: 1.5 }] }), /NCAV 계산용 시가총액 없음/);
});

function listFor({ index = 1, tradingActive = true, folded = false }: { index?: number | null; tradingActive?: boolean | null; folded?: boolean }) {
  const capital = {
    time_stamp: { current: "2026-12-23T22:05:00+09:00" },
    groups: [{ id: "g", name: "운용" }], token_info: { refill_stock_index: index },
    stock_list: ["A", "B", "C"].map(symbol => ({ symbol, key: symbol, name: `종목${symbol}`, action: "active", group_id: "g", token: 0 })),
  } as any;
  const rows = portfolioRows.buildPortfolioRows({ holdings: [], capital, pending: [], tradingActive, isUs: true, exchangeRate: 1000, totalAssetWon: 0, nameOf: () => undefined });
  const react = { ...React, useState: (initial: any) => [initial instanceof Function ? initial() : folded && Object.prototype.toString.call(initial) === "[object Set]" ? new Set(["g"]) : initial, () => {}] };
  const { default: PortfolioStocks } = load("../components/balance/portfolioStocks.tsx", react);
  return renderToStaticMarkup(React.createElement(PortfolioStocks, {
    country: "US", capital, rows, capitalReady: true, balanceReady: true, exchangeRate: 1000, tradingActive, edit: null, onOpenOrder: () => {},
  }));
}
const cursorRows = (markup: string) => [...markup.matchAll(/data-portfolio-stock="([^"]*)" data-cursor="true"/g)].map(([, ticker]) => ticker);

test("다음 순회 종목의 이름과 행을 종목 탭에 표시한다", () => {
  for (const [index, ticker] of [[0, "A"], [1, "B"], [4, "B"]] as const) {
    const markup = listFor({ index });
    assert.deepEqual(cursorRows(markup), [ticker]);
    assert.match(plain(markup), new RegExp(`다음 순회 종목${ticker}`));
  }
});

test("모바일 순회 정보에 판정 시각과 다음 시각, 다음 종목을 함께 표시한다", () => {
  const summary = listFor({ folded: true }).match(/<div class="runSummary">(.*?)<\/div>/)?.[1];
  assert.ok(summary);
  assert.match(plain(summary), /판정 22:05 · 다음 22:10.*다음 순회 종목B/);
});

test("자동매매가 꺼졌거나 위치를 모르면 다음 순회를 표시하지 않는다", () => {
  for (const setup of [{ tradingActive: false }, { tradingActive: null }, { index: null }]) assert.doesNotMatch(listFor(setup), /data-cursor|다음 순회/);
});

test("그룹을 접어도 다음 순회 종목이 있는 그룹을 알 수 있다", () => {
  const markup = listFor({ folded: true });
  assert.deepEqual(cursorRows(markup), []);
  assert.match(markup, /role="img" aria-label="다음 순회"/);
});

for (const [value, cost, expected] of [["4488.80", "3822.74", "+$666.06"], ["90", "100", "−$10.00"]] as const) test(`펼친 상세에 평가손익 ${expected}를 표시한다`, () => {
  const row = { ...rowFor(true, { holding: { ccld_qty_smtl1: "1" } }), value: Number(value), cost: Number(cost) };
  assert.ok(plain(html(true, row)).includes(`평가손익${expected}`));
});

test("탭은 종목·주문·설정 세 개이고 미체결 건수를 주문에 붙인다", () => {
  const { SectionNav } = load("../components/balance/sectionNav.tsx", React);
  const selected: string[] = [];
  const buttons = nodes(SectionNav({ tab: "orders", pendingCount: 2, onChange: (tab: string) => selected.push(tab) })).filter(node => node.type === "button");
  assert.deepEqual(buttons.map(text), ["종목", "주문 2", "설정"]);
  assert.deepEqual(buttons.map(button => button.props["aria-pressed"]), [false, true, false]);
  buttons[2].props.onClick();
  assert.deepEqual(selected, ["settings"]);
});

test("보유 종목 행에 총 평가금액 대비 비중을 표시하고 모르면 비운다", () => {
  const row = rowFor(false, { holding: { hldg_qty: "1", evlu_amt: "1290100" } });
  const body = plain(html(false, { ...row, weight: 10.7508 }));
  assert.ok(body.includes("1,290,100 · 비중 10.8%10.8%"));
  assert.doesNotMatch(plain(html(false, { ...row, weight: null })), /비중/);
});
