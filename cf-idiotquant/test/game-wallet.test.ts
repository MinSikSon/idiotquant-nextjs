
import { test } from "node:test";
import assert from "node:assert/strict";

import { LIVING_COST, SHORTFALL_DEBT, payLiving, repay, turnsAfloat } from "@/lib/game/core/wallet";
import { StockEngine } from "@/lib/game/core/StockEngine";

test("생활비는 지갑에서 나가고, 지갑은 음수가 되지 않는다 · 못 내면 모자란 만큼이 아니라 급전이 통째로 빚에 얹힌다", () => {
    {
        const r = payLiving(100_000, 0);
        assert.equal(r.paid, LIVING_COST);
        assert.equal(r.wallet, 100_000 - LIVING_COST);
        assert.equal(r.debt, 0);
        assert.equal(r.short, false);
    }

    {
        const r = payLiving(0, 1_000_000);
        assert.equal(r.wallet, 0, "지갑이 음수가 됐다");
        assert.equal(r.debt, 1_000_000 + SHORTFALL_DEBT);
        assert.ok(r.short);

        const half = payLiving(Math.floor(LIVING_COST / 2), 0);
        assert.equal(half.wallet, 0);
        assert.ok(half.short);
        assert.equal(half.debt, SHORTFALL_DEBT);
    }
});

test("몇 턴치인가는 생활비로 나눈 몫이다 · 지갑에 있는 것까지, 남은 빚까지 — 거스름돈도 마이너스도 없다", () => {
    {
        assert.equal(turnsAfloat(LIVING_COST * 4), 4);
        assert.equal(turnsAfloat(LIVING_COST - 1), 0);
        assert.equal(turnsAfloat(0), 0);
    }

    {
        assert.deepEqual(repay(5_000_000, 1_000_000, 9_000_000),
            { wallet: 4_000_000, debt: 0, paid: 1_000_000 });
        assert.deepEqual(repay(1_000_000, 5_000_000, 9_000_000),
            { wallet: 0, debt: 4_000_000, paid: 1_000_000 });
        assert.equal(repay(1_000_000, 5_000_000, -5).paid, 0, "음수를 갚을 수는 없다");
        assert.equal(repay(0, 5_000_000, 100).paid, 0);
    }
});

test("무르면 맡긴 돈도 같이 돌아간다", () => {
    const e = new StockEngine(3);
    e.endChapter();
    e.startNextChapter();
    const mark = e.markTrades();
    e.entrust(10_000_000);
    e.buyHalf(e.listed[0]!.id);
    e.restoreTrades(mark);
    assert.equal(e.player.cash, 0);
    assert.equal(e.chapterStart, mark.chapterStart, "챕터 시작 기준이 안 돌아왔다");
});
