
import { test } from "node:test";
import assert from "node:assert/strict";

import { ledgerOf, type LedgerInput } from "@/lib/game/core/ledger";
import { FEE_BASE, FEE_BY_ENERGY, advisoryFee, feeRate } from "@/lib/game/core/energy";
import { StockEngine } from "@/lib/game/core/StockEngine";

const base: LedgerInput = {
    startEquity: 25_000_000,
    equity: 28_000_000,
    cash: 4_000_000,
    peakEquity: 28_000_000,
    energy: 50,
    debt: 30_000_000,
    interest: 0.15,
    debtOnEnd: 0,
    feePaid: 0,
    wallet: 1_200_000,
    livingCost: 300_000,
    repaid: 0,
};

const at = (over: Partial<LedgerInput>): LedgerInput => ({ ...base, ...over });

test("feeRate 는 에너지 0 에서 밑값, 100 에서 밑값+비례분 · advisoryFee 는 feeRate 를 쓴다 — 같은 식이 두 벌이 아니다", () => {
    {
        assert.equal(feeRate(0), FEE_BASE);
        assert.equal(feeRate(100), FEE_BASE + FEE_BY_ENERGY);
        assert.equal(feeRate(50), FEE_BASE + FEE_BY_ENERGY * 0.5);
        assert.equal(feeRate(-10), FEE_BASE);
        assert.equal(feeRate(999), FEE_BASE + FEE_BY_ENERGY);
    }

    {
        for (const energy of [0, 17, 38, 50, 83, 100]) {
            assert.equal(advisoryFee(3_000_000, energy),
                Math.floor(3_000_000 * feeRate(energy)));
        }
    }
});

test("갚을 수 있는 최대는 지갑과 빚 중 작은 쪽이다 · 이자는 지금 남아 있는 빚에 붙는다 — 미리 갚은 만큼 덜 붙는다", () => {
    {
        assert.equal(ledgerOf(at({ wallet: 5_000_000, debt: 1_000_000 })).held.canRepay, 1_000_000);
        assert.equal(ledgerOf(at({ wallet: 1_000_000, debt: 5_000_000 })).held.canRepay, 1_000_000);
        assert.equal(ledgerOf(at({ wallet: 0, debt: 5_000_000 })).held.canRepay, 0);
        assert.equal(ledgerOf(at({ wallet: 5_000_000, debt: 0 })).held.canRepay, 0);
    }

    {
        const full = ledgerOf(at({ debt: 30_000_000 }));
        const half = ledgerOf(at({ debt: 15_000_000 }));
        assert.equal(full.owed.interest, Math.round(30_000_000 * 1.15) - 30_000_000);
        assert.ok(half.owed.interest < full.owed.interest,
            "먼저 갚아 두면 붙는 이자가 줄어야 한다 — 상환을 손에 쥐여 준 이유다");
    }
});

test("장부의 「챕터 끝에」는 endChapter 가 실제로 내는 빚과 같다 · 실제 엔진에 물려도 같다 — 손으로 옮겨 적은 셈이 아니라는 확인", () => {
    {
        const cases: Array<Partial<LedgerInput>> = [
            {},
            { energy: 0 },
            { energy: 100 },
            { equity: 20_000_000 },
            { debt: 0, debtOnEnd: 30_000_000 },
            { debt: 1_000, equity: 90_000_000 },
            { interest: 0 },
            { interest: 0.2, debtOnEnd: 5_000_000 },
        ];
        for (const over of cases) {
            const i = at(over);
            const l = ledgerOf(i);

            const fee = advisoryFee(i.equity - i.startEquity, i.energy);
            let debt = Math.round(i.debt * (1 + i.interest));
            debt += i.debtOnEnd;

            assert.equal(l.owed.end, debt, `${JSON.stringify(over)} 에서 어긋났다`);
            assert.equal(l.earned.fee, fee);
        }
    }

    {
        for (const seed of [1, 7, 42, 1234, 98765]) {
            const e = new StockEngine(seed);
            for (let i = 0; i < 3; i++) {
                e.buyHalf(e.focusStock.id);
                e.advanceTurn();
            }
            const before = ledgerOf({
                startEquity: e.chapterStart,
                equity: e.equity,
                cash: e.player.cash,
                peakEquity: e.peakEquity,
                energy: e.player.energy,
                debt: e.player.debt,
                interest: e.chapter.interest,
                debtOnEnd: e.chapter.debtOnEnd ?? 0,
                feePaid: 0,
                wallet: e.player.wallet,
                livingCost: 300_000,
                repaid: 0,
            });

            const sum = e.endChapter();

            assert.equal(before.earned.fee, sum.fee, `시드 ${seed}: 보수가 어긋났다`);
            assert.equal(before.owed.end, sum.debt, `시드 ${seed}: 챕터 끝 빚이 어긋났다`);
            assert.equal(before.entrusted.now, sum.finalEquity);
            assert.equal(before.entrusted.start, sum.startEquity);

            e.startNextChapter();
            assert.ok(e.player.debt > 0, "1998 은 빚을 안고 시작한다");
            e.player.cash += 10_000_000;
            for (let i = 0; i < 3; i++) e.advanceTurn();
            assert.ok(e.equity > e.chapterStart, "이익이 나 있어야 보수가 0 이 아니다");
            const mid = ledgerOf({
                startEquity: e.chapterStart,
                equity: e.equity,
                cash: e.player.cash,
                peakEquity: e.peakEquity,
                energy: e.player.energy,
                debt: e.player.debt,
                interest: e.chapter.interest,
                debtOnEnd: e.chapter.debtOnEnd ?? 0,
                feePaid: 0,
                wallet: e.player.wallet,
                livingCost: 300_000,
                repaid: 0,
            });
            const sum2 = e.endChapter();
            assert.equal(mid.earned.fee, sum2.fee, `시드 ${seed}: 1998 보수가 어긋났다`);
            assert.equal(mid.owed.end, sum2.debt, `시드 ${seed}: 1998 챕터 끝 빚이 어긋났다`);
        }
    }
});
