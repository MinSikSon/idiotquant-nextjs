
import { test } from "node:test";
import assert from "node:assert/strict";

import {
    netWorth, balancePoints, prevMonth, monthsBefore, rangeStart,
    BALANCE_RANGES, DEFAULT_BALANCE_RANGE, type LedgerBalance,
} from "@/lib/features/ledger/balances";

const row = (month: string, assets: number, liabilities: number): LedgerBalance =>
    ({ month, assets, liabilities });

test("순자산은 자산 − 부채다", () => {
    assert.equal(netWorth({ assets: 100_000_000, liabilities: 30_000_000 }), 70_000_000);
    assert.equal(netWorth({ assets: 1_000, liabilities: 5_000 }), -4_000);
    assert.equal(netWorth({ assets: 0, liabilities: 0 }), 0);
});

test("달 세기", () => {
    assert.equal(prevMonth("2026-03"), "2026-02");
    assert.equal(prevMonth("2026-01"), "2025-12", "해를 넘어간다");
    assert.equal(monthsBefore("2026-03", 0), "2026-03");
    assert.equal(monthsBefore("2026-01", 13), "2024-12");
});

test("들어온 순서와 무관하게 달 순으로 낸다", () => {
    const pts = balancePoints([row("2026-03", 3, 0), row("2026-01", 1, 0), row("2026-02", 2, 0)]);
    assert.deepEqual(pts.map(p => p.month), ["2026-01", "2026-02", "2026-03"]);
});

test("증감은 바로 앞 달과 견준다", () => {
    const pts = balancePoints([
        row("2026-01", 100, 30),
        row("2026-02", 120, 30),
        row("2026-03", 120, 50),
    ]);
    assert.deepEqual(pts.map(p => p.net), [70, 90, 70]);
    assert.deepEqual(pts.map(p => p.delta), [null, 20, -20]);
});

test("첫 달의 증감은 0 이 아니라 없다", () => {
    const [first] = balancePoints([row("2026-01", 100, 30)]);
    assert.equal(first.delta, null);
    assert.notEqual(first.delta, 0);
});

test("앞 달이 비면 증감을 안 낸다 — 두 달치를 한 달치로 적지 않는다", () => {
    const pts = balancePoints([row("2026-01", 100, 0), row("2026-03", 300, 0)]);
    assert.deepEqual(pts.map(p => p.delta), [null, null]);

    const filled = balancePoints([
        row("2026-01", 100, 0), row("2026-02", 150, 0), row("2026-03", 300, 0),
    ]);
    assert.deepEqual(filled.map(p => p.delta), [null, 50, 150]);
});

test("증감 0 은 값이다 — 그대로였다는 뜻", () => {
    const pts = balancePoints([row("2026-01", 100, 30), row("2026-02", 100, 30)]);
    assert.equal(pts[1]!.delta, 0);
});

test("해를 넘어가도 이어진다", () => {
    const pts = balancePoints([row("2025-12", 100, 0), row("2026-01", 130, 0)]);
    assert.deepEqual(pts.map(p => p.delta), [null, 30]);
});

test("빈 목록은 빈 목록이다", () => {
    assert.deepEqual(balancePoints([]), []);
});

test("받은 배열을 건드리지 않는다", () => {
    const rows = [row("2026-03", 3, 0), row("2026-01", 1, 0)];
    balancePoints(rows);
    assert.deepEqual(rows.map(r => r.month), ["2026-03", "2026-01"]);
});


test("구간은 보고 있는 달을 포함해 뒤로 센다", () => {
    assert.equal(rangeStart("2026-09", 12), "2025-10");
    assert.equal(rangeStart("2026-01", 12), "2025-02");
    assert.equal(rangeStart("2026-09", 1), "2026-09");
    assert.equal(rangeStart("2026-09", 24), "2024-10");
});

test("제일 긴 구간도 차트가 그릴 수 있는 만큼만이다", () => {
    const longest = BALANCE_RANGES[BALANCE_RANGES.length - 1]!;
    assert.equal(longest.months, 36);
    assert.ok(longest.months <= 120, "워커가 한 번에 주는 것보다 길 수 없다");
    assert.equal(rangeStart("2026-09", 36), "2023-10");
});

test("구간이 0 이나 음수여도 달 하나는 본다", () => {
    assert.equal(rangeStart("2026-09", 0), "2026-09");
    assert.equal(rangeStart("2026-09", -5), "2026-09");
});

test("기본 구간은 고르는 목록 안에 있다", () => {
    assert.ok(BALANCE_RANGES.some(r => r.months === DEFAULT_BALANCE_RANGE));
});

test("여러 항목의 합계는 수익률과 무관하게 금액을 합산한다", async () => {
    const { balanceTotals } = await import("@/lib/features/ledger/balances");
    assert.deepEqual(balanceTotals([
        { kind: "asset", name: "예금", amount: 100, rate: 3.5 },
        { kind: "asset", name: "주식", amount: 200, rate: -12.5 },
        { kind: "liability", name: "대출", amount: 80, rate: 4.2 },
        { kind: "liability", name: "카드", amount: 20, rate: null },
    ]), { assets: 300, liabilities: 100 });
    assert.deepEqual(balanceTotals([]), { assets: 0, liabilities: 0 });
});

test("과거 합계 기록을 편집해도 금액은 보존하고 수익률은 미입력으로 둔다", async () => {
    const { balanceItems, balanceTotals } = await import("@/lib/features/ledger/balances");
    const legacy = row("2026-03", 100, 30);
    const items = balanceItems(legacy);
    assert.deepEqual(balanceTotals(items), { assets: 100, liabilities: 30 });
    assert.ok(items.every(item => item.rate === null));
    assert.deepEqual(balanceItems(null), []);
    assert.deepEqual(balanceItems({ ...legacy, items: [] }), []);
});

test("저장된 항목을 다시 편집할 때 음수 수익률과 0%를 보존한다", async () => {
    const { balanceItems } = await import("@/lib/features/ledger/balances");
    const items = [
        { kind: "asset" as const, name: "주식", amount: 100, rate: -2.5 },
        { kind: "liability" as const, name: "무이자 대출", amount: 30, rate: 0 },
    ];
    assert.deepEqual(balanceItems({ ...row("2026-03", 100, 30), items }), items);
});

test("앞 달 값 가져오기 — 종류와 이름으로 짝짓는다", async () => {
    const { carryChoices, mergeByName } = await import("@/lib/features/ledger/balances");
    const a = (name: string, amount: number, rate: number | null = null) =>
        ({ kind: "asset" as const, name, amount, rate });
    const l = (name: string, amount: number, rate: number | null = null) =>
        ({ kind: "liability" as const, name, amount, rate });

    const nov = [a("예금", 12_000_000, 3.1), a("적금", 3_000_000), l("전세대출", 21_000_000, 4.2), l("예금", 5)];
    const dec = [a("예금 ", 12_500_000, 3.1), a("비상금", 800_000), l("전세대출", 21_000_000, 4.2)];

    const { choices, same } = carryChoices(nov, dec);
    assert.deepEqual(same.map(s => s.name), ["전세대출"], "똑같은 항목은 후보에서 빠진다");
    assert.deepEqual(choices.map(c => [c.item.kind, c.item.name, c.current?.amount ?? null]), [
        ["asset", "예금", 12_500_000],
        ["asset", "적금", null],
        ["liability", "예금", null],
    ]);

    const merged = mergeByName(dec, [nov[0]!, nov[1]!]);
    assert.deepEqual(merged.map(m => [m.name, m.amount]), [
        ["예금", 12_000_000],
        ["비상금", 800_000],
        ["전세대출", 21_000_000],
        ["적금", 3_000_000],
    ]);
});

test("앞 달 값 가져오기 — 같은 이름이 여럿이면 하나씩 짝짓는다", async () => {
    const { carryChoices, mergeByName } = await import("@/lib/features/ledger/balances");
    const a = (name: string, amount: number) => ({ kind: "asset" as const, name, amount, rate: null });
    const prev = [a("주식", 1), a("주식", 2)];
    const cur = [a("주식", 1)];
    assert.equal(carryChoices(prev, cur).same.length, 1);
    assert.equal(carryChoices(prev, cur).choices[0]!.current, null);
    assert.deepEqual(mergeByName(cur, prev).map(m => m.amount), [1, 2]);
});
