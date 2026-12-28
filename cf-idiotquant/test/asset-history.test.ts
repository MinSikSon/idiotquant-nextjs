import { test } from "node:test";
import assert from "node:assert/strict";
import { assetChange, assetPoints, marketToday, withCurrent, type AssetRecord } from "@/lib/features/capital/assetHistory";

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
