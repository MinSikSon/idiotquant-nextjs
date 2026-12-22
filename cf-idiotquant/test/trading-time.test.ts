import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { formatTradingTime } from "../lib/features/capital/tradingTime.ts";
import { koreanIntl } from "./intl-mock.ts";

const legacy = "Wed Nov 18 2026 23:50:00 GMT+0000 (Coordinated Universal Time)";

test("실행 시각은 Worker의 KST 이동을 보정하고 오류 ISO 시각은 한국 시간으로 변환한다", () => {
    assert.equal(formatTradingTime(legacy, true), "2026-11-18 23:50:00 KST");
    assert.equal(formatTradingTime("2026-11-18T14:50:00.000Z"), "2026-11-18 23:50:00 KST");
    assert.equal(formatTradingTime("2026-11-18T14:50:00.000Z", true), "2026-11-18 23:50:00 KST");
    assert.equal(formatTradingTime("2026-11-18T15:00:00Z"), "2026-11-19 00:00:00 KST");
    assert.equal(formatTradingTime("2026-11-18T23:50:00+09:00"), "2026-11-18 23:50:00 KST");
});

test("없는 시각이나 잘못된 시각을 방금으로 표시하지 않는다", () => {
    assert.equal(formatTradingTime(), "기록 없음");
    assert.equal(formatTradingTime(""), "기록 없음");
    assert.equal(formatTradingTime("invalid"), "시각 확인 불가");
});

const require = createRequire(import.meta.url);
const source = ts.transpileModule(readFileSync(new URL("../components/balance/tradingActivityPanel.tsx", import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const output = { exports: {} as { default: React.ComponentType<Record<string, unknown>> } };
runInNewContext(source, { exports: output.exports, Date, require(name: string) {
    if (name === "next-intl") return koreanIntl;
    if (name === "@/i18n/money") return require("../i18n/money.ts");
    if (name === "@/lib/features/capital/tradingResult") return require("../lib/features/capital/tradingResult.ts");
    if (name === "@/lib/features/capital/tradingTime") return { formatTradingTime };
    if (name === "@/lib/features/capital/tradingSummary") return require("../lib/features/capital/tradingSummary.ts");
    if (name === "@/lib/features/capital/capitalSlice") return { LIKES_GROUP_ID: "likes" };
    if (name === "@/lib/utils") return { cn: (...values: unknown[]) => values.filter(Boolean).join(" ") };
    if (name === "./balanceTheme.module.css") return { default: {} };
    if (name === "./mobileOrderList") return { MobileOrderList: () => null };
    if (name === "./detailHelp") return { DetailHelp: () => null };
    if (name.startsWith("@/public/data/")) return { default: [] };
    return require(name);
} });

for (const country of ["KR", "US"]) test(`${country}: 실행 시각과 종목별 오류 시각·사유가 title 밖 본문에도 표시된다`, () => {
    const html = renderToStaticMarkup(React.createElement(output.exports.default, {
        country, capital: { groups: [{ id: "g", is_trading_active: true }],
            stock_list: [{ symbol: "AAPL", group_id: "g", action: "active", token: 100,
                last_result: { at: "2026-11-18T14:51:23Z", code: "order_error", msg: "주문가능금액 부족" } }],
            time_stamp: { current: legacy } }, activity: { state: "fulfilled", logs: [] },
    }));
    const body = html.replace(/title="[^"]*"/g, "");
    assert.match(body.replace(/<[^>]*>/g, ""), /마지막 실행2026-11-18 23:50:00 KST/);
    assert.equal((body.match(/결과 시각 · 2026-11-18 23:51:23 KST/g) ?? []).length, 2);
    assert.equal((body.match(/주문가능금액 부족/g) ?? []).length, 2);
    assert.doesNotMatch(body, /방금/);
});

function targetResult(last_result: object) {
    return renderToStaticMarkup(React.createElement(output.exports.default, {
        country: "US", view: "targets", mobile: true, onSettings: () => {},
        capital: { groups: [{ id: "g", name: "가치주", is_trading_active: true, quant_rule: { ncav_ratio: 3 } }],
            stock_list: [{ symbol: "TEST", group_id: "g", action: "active", ncavRatio: "4.1", last_result }] },
        activity: { state: "fulfilled", logs: [] },
    }));
}

test("최근 결과는 현재 설정 대신 주문 당시의 비교 방향과 차이를 모두 표시한다", () => {
    const html = targetResult({ code: "condition_fail", failures: [
        { key: "ncav_ratio", actual: 1.22, threshold: 1.5 },
        { key: "max_pbr", actual: 2.5, threshold: 2 },
        { key: "portfolio_weight", actual: 10, threshold: 10 },
    ] });
    assert.match(html, /TEST · 가치주 · 그룹 설정/);
    const text = html.replace(/<[^>]*>/g, "");
    assert.match(text, /NCAV 1\.22\s*\/\s*&gt;1\.50−0\.28/);
    assert.match(text, /PBR 2.50 \/ ≤ 2.00 · 차이 \+0.50/);
    assert.match(text, /비중 10.00% \/ &lt; 10.00% · 차이 같음/);
});

test("예전 메시지에 두 값이 있는 경우만 NCAV 차이를 표시한다", () => {
    assert.match(targetResult({ code: "condition_fail", msg: "NCAV 1.23456 ≤ 기준 1.5" }), /−0.26544/);
    assert.match(targetResult({ code: "condition_fail", msg: "매수 조건(NCAV) 미달" }), /판정 수치 기록 없음/);
});

test("NCAV 판정값이 없으면 상세 본문에 계산하지 못한 이유를 남긴다", () => {
    const html = targetResult({ code: "condition_fail", msg: "NCAV 계산용 시가총액 없음",
        failures: [{ key: "ncav_ratio", actual: null, threshold: 1.5 }] });
    assert.match(html, /<p>NCAV 계산용 시가총액 없음<\/p>/);
});
