import test from "node:test";
import assert from "node:assert/strict";
import { formatTradingTime } from "../lib/features/capital/tradingTime.ts";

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
