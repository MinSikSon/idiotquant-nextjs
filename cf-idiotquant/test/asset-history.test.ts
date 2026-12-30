import { test } from "node:test";
import assert from "node:assert/strict";
import { assetChange, assetPoints, axisDates, combineMarkets, coversRange, getCurrentAssetSnapshot, marketToday, usAssetTotal, withCurrent, type AssetRecord } from "@/lib/features/capital/assetHistory";

const record = (date: string, total_krw: number, estimated = false): AssetRecord => ({ date, total_krw, estimated });

test("월별은 그 달의 마지막 기록을 쓰고 전월과 견준다", () => {
  const points = assetPoints([record("2026-10-01", 50), record("2026-10-30", 100), record("2026-11-30", 110), record("2026-12-28", 99)], "month");
  assert.deepEqual(points.map(point => [point.date, point.total]), [["2026-10-30", 100], ["2026-11-30", 110], ["2026-12-28", 99]]);
  assert.deepEqual(points.map(point => point.change && Math.round(point.change)), [null, 10, -10]);
});

test("보이는 달을 줄여도 첫 막대의 전월 대비는 남는다", () => {
  const points = assetPoints([record("2026-10-30", 100), record("2026-11-30", 110), record("2026-12-28", 121)], "month", 2);
  assert.deepEqual(points.map(point => Math.round(point.change ?? 0)), [10, 10]);
});

test("추정 선은 첫 실제 기록까지 이어지고 실제 선과 겹치지 않는다", () => {
  const points = assetPoints([record("2026-12-01", 1, true), record("2026-12-02", 2, true), record("2026-12-03", 3), record("2026-12-04", 4)], "day");
  assert.deepEqual(points.map(point => point.estimatedLine), [1, 2, 3, null]);
  assert.deepEqual(points.map(point => point.recordedLine), [null, null, 3, 4]);
});

test("일별은 최근 석 달만 보이고 오늘 잔고가 오늘 기록을 대신한다", () => {
  const points = assetPoints(withCurrent([record("2026-01-02", 1), record("2026-12-24", 10), record("2026-12-28", 11)], "2026-12-28", 12.4), "day");
  assert.deepEqual(points.map(point => [point.date, point.total]), [["2026-12-24", 10], ["2026-12-28", 12]]);
  assert.deepEqual(assetChange(points), { amount: 2, rate: 20 });
});

test("잔고를 못 읽은 동안에는 0원을 그리지 않는다", () => {
  const records = [record("2026-12-24", 10)];
  assert.equal(withCurrent(records, "2026-12-28", null), records);
  assert.equal(assetChange(assetPoints(records, "day")), null);
});

test("시장마다 현지 날짜를 쓴다", () => {
  const at = Date.parse("2026-12-28T21:12:00Z");
  assert.equal(marketToday("KR", at), "2026-12-29");
  assert.equal(marketToday("US", at), "2026-12-28");
});

test("미국 총액은 원화 예수금과 미결제 매수 대금을 세지 않는다", () => {
  const rows = [{ crcy_cd: "JPY", frst_bltn_exrt: "900", frcr_dncl_amt_2: "5000" }, { crcy_cd: "USD", frst_bltn_exrt: "1000", frcr_dncl_amt_2: "120", frcr_buy_amt_smtl: "30", frcr_sll_amt_smtl: "10" }];
  assert.equal(usAssetTotal(rows, { evlu_amt_smtl_amt: "200000" }), 300000);
  assert.equal(usAssetTotal([], { evlu_amt_smtl_amt: "200000" }), 200000);
  assert.equal(usAssetTotal(undefined, undefined), null);
});

test("기록이 석 달보다 짧으면 석 달치라고 하지 않는다", () => {
  assert.equal(coversRange(assetPoints([record("2026-12-01", 1), record("2026-12-28", 2)], "day"), "day"), false);
  assert.equal(coversRange(assetPoints([record("2026-09-28", 1), record("2026-12-28", 2)], "day"), "day"), true);
});

test("한 달이 안 되는 기록도 날짜축에 처음과 끝을 보인다", () => {
  const short = assetPoints([record("2026-12-01", 1), record("2026-12-14", 2), record("2026-12-28", 3)], "day");
  assert.deepEqual(axisDates(short), ["2026-12-01", "2026-12-28"]);
  const long = assetPoints([record("2026-10-30", 1), record("2026-11-02", 2), record("2026-12-01", 3), record("2026-12-28", 4)], "day");
  assert.deepEqual(axisDates(long), ["2026-11-02", "2026-12-01"]);
});

test("통합은 두 시장 기록이 모두 있는 날부터 더하고 쉬는 날은 직전 값을 쓴다", () => {
  const kr = [record("2026-12-01", 100, true), record("2026-12-03", 110, true), record("2026-12-04", 120)];
  const us = [record("2026-12-02", 50, true), record("2026-12-04", 60)];
  assert.deepEqual(combineMarkets(kr, us), [
    { date: "2026-12-02", total_krw: 150, estimated: true, parts: { KR: 100, US: 50 } },
    { date: "2026-12-03", total_krw: 160, estimated: true, parts: { KR: 110, US: 50 } },
    { date: "2026-12-04", total_krw: 180, estimated: false, parts: { KR: 120, US: 60 } },
  ]);
});

test("한 시장 기록만 있으면 통합 총액을 만들지 않는다", () => {
  assert.deepEqual(combineMarkets([record("2026-12-01", 100)], []), []);
});

test("합산 최신값은 같은 시점에 조회한 두 잔고로 오늘 기록만 교체한다", () => {
  const kr = [record("2026-12-29", 10_000_000), record("2026-12-30", 10_200_000)];
  const us = [record("2026-12-29", 5_000_000)];
  const current = { date: "2026-12-30", parts: { KR: 10_300_000, US: 5_100_000 } };
  const points = assetPoints(combineMarkets(kr, us, current), "day");
  assert.deepEqual(points.map(({ date, total }) => [date, total]), [
    ["2026-12-29", 15_000_000], ["2026-12-30", 15_400_000],
  ]);
  assert.deepEqual(points.at(-1)?.parts, current.parts);
});

test("두 잔고를 함께 확인하지 못하면 저장된 합산 기록을 쓴다", async t => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ success: true, data: { date: "2026-12-30", parts: { KR: 10_300_000 } } }));
  const current = await getCurrentAssetSnapshot("account-1", new AbortController().signal);
  assert.equal(current, null);
  const kr = [record("2026-12-29", 10_000_000), record("2026-12-30", 10_200_000)];
  const us = [record("2026-12-29", 5_000_000)];
  assert.equal(combineMarkets(kr, us, current).at(-1)?.total_krw, 15_200_000);
});

test("실제로 0원이 된 잔고는 오늘 기록에 반영한다", () => {
  const records = [record("2026-12-29", 100)];
  assert.deepEqual(withCurrent(records, "2026-12-30", 0).at(-1), record("2026-12-30", 0));
  assert.equal(withCurrent(records, "2026-12-30", NaN), records);
});

test("3년 보기는 모든 날을 쓰고 날짜축에 해가 바뀐 날을 보인다", () => {
  const points = assetPoints([record("2023-12-28", 1), record("2024-01-02", 2), record("2025-01-02", 3), record("2026-01-02", 4), record("2026-12-28", 5)], "all");
  assert.equal(points.length, 5);
  assert.equal(coversRange(points, "all"), true);
  assert.deepEqual(axisDates(points, "all"), ["2024-01-02", "2025-01-02", "2026-01-02"]);
});
