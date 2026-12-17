
import { test } from "node:test";
import assert from "node:assert/strict";

import { StockEngine, SEED_CASH } from "@/lib/game/core/StockEngine";
import { CHAPTERS, TOTAL_TURNS } from "@/lib/game/core/chapters";
import { NO_BUFF, type TurnBuff } from "@/lib/game/core/types";
import { advisoryFee, FEE_BASE, FEE_BY_ENERGY } from "@/lib/game/core/energy";
import { CLIENTS, entrustAmount, needOf } from "@/lib/game/core/clients";
import { odds } from "@/lib/game/core/check";

const buff = (over: Partial<TurnBuff> = {}): TurnBuff => ({ ...NO_BUFF, ...over });

function playChapter(e: StockEngine, b: TurnBuff = NO_BUFF) {
    while (!e.isOver) { e.tick(b); e.advanceTurn(); }
}

function playAll(e: StockEngine, b: TurnBuff = NO_BUFF) {
    for (;;) {
        playChapter(e, b);
        e.endChapter();
        if (!e.startNextChapter()) break;
    }
}

test("프롤로그에서 시장에 들어가면 잃는다 — 국면이 처음부터 끝까지 하락이다 · 1997 을 어떻게 보내든 1998 은 계좌 0 · 빚 3,000만으로 열린다", () => {
    {
        const policies: Array<{ name: string; run: (e: StockEngine) => void }> = [
            { name: "전부 사서 들고 있기", run: e => { for (const s of e.listed) e.buyAll(s.id); playChapter(e); } },
            { name: "방어를 들고 버티기", run: e => {
                for (const s of e.listed) e.buyAll(s.id);
                playChapter(e, buff({ downshieldRatio: 0.4 }));
            } },
            { name: "매 턴 팔고 다시 사기", run: e => {
                while (!e.isOver) {
                    e.liquidateAll();
                    const first = e.listed[0];
                    if (first) e.buyHalf(first.id);
                    e.tick(); e.advanceTurn();
                }
            } },
        ];
        for (const p of policies) {
            for (let seed = 1; seed <= 25; seed++) {
                const e = new StockEngine(seed);
                const start = e.equity;
                p.run(e);
                assert.ok(e.equity < start,
                    `${p.name} · 시드 ${seed}: 하락장에 들어갔는데 ${start} → ${e.equity}`);
            }
        }
    }

    {
        const policies: Array<(e: StockEngine) => void> = [
            e => playChapter(e),
            e => { for (const s of e.listed) e.buyAll(s.id); playChapter(e); },
            e => { e.liquidateAll(); playChapter(e); },
        ];
        for (const run of policies) {
            for (let seed = 1; seed <= 10; seed++) {
                const e = new StockEngine(seed);
                run(e);
                e.endChapter();
                e.startNextChapter();
                assert.equal(e.equity, 0, `시드 ${seed}: 계좌가 안 비워졌다`);
                assert.equal(e.player.wallet, 0);
                assert.equal(e.player.debt, CHAPTERS[0]!.debtOnEnd);
            }
        }
    }
});

test("남은 빚에는 챕터마다 이자가 붙는다 · 전 구간은 40턴이고 마지막 챕터에서 끝난다", () => {
    {
        const e = new StockEngine(23);
        playChapter(e); e.endChapter(); e.startNextChapter();
        const before = e.player.debt;
        playChapter(e);
        const sum = e.endChapter();
        assert.equal(sum.debt, Math.round(before * (1 + CHAPTERS[1]!.interest)));
    }

    {
        assert.equal(TOTAL_TURNS, 4 + 12 * 3);
        const e = new StockEngine(29);
        playAll(e);
        assert.ok(e.isFinalChapter);
        assert.equal(e.chapter.id, "2000");
    }
});

test("손해를 본 챕터에는 보수가 없다 · 빚은 갚을 수 있어야 한다 — 완납이 도달 가능한가", () => {
    {
        assert.equal(advisoryFee(0, 100), 0);
        assert.equal(advisoryFee(-1_000_000, 100), 0);
    }

    {
        const prologue = CHAPTERS.find(c => c.debtOnEnd);
        assert.ok(prologue?.debtOnEnd, "프롤로그가 빚을 안 남긴다");

        let debt = prologue.debtOnEnd!;
        let wallet = 0;
        for (const ch of CHAPTERS) {
            if (ch.debtOnEnd) continue;
            if (ch === CHAPTERS[CHAPTERS.length - 1]) break;

            const purse = CLIENTS.reduce((a, c) => a + c.purse, 0) / CLIENTS.length;
            const pass = CLIENTS.reduce((a, c) => a + odds(needOf(c, true)), 0) / CLIENTS.length;
            const taken = entrustAmount({ ...CLIENTS[0]!, purse }, 100, true) * 6 * pass;
            const fee = advisoryFee(taken * 0.5, 100);

            const paid = Math.min(wallet, debt);
            debt -= paid; wallet -= paid;
            debt = Math.round(debt * (1 + ch.interest));
            wallet += fee;
        }
        assert.ok(wallet >= debt,
            `완벽하게 굴려도 1999년 끝에 ${(debt - wallet).toLocaleString()}원이 모자란다 — `
            + "빚 완납이 도달 불가능하다. 맡기는 액수(ENTRUST_BASE)·이자·보수율 셋 중 하나를 고쳐야 한다.");
    }
});

test("보수는 에너지에 비례한다 — 에너지가 곧 빚을 갚는 속도다 · 챕터가 끝나면 보수는 지갑으로 가고, 남은 빚에 이자가 붙는다", () => {
    {
        const profit = 10_000_000;
        assert.equal(advisoryFee(profit, 0), Math.floor(profit * FEE_BASE));
        assert.equal(advisoryFee(profit, 100), Math.floor(profit * (FEE_BASE + FEE_BY_ENERGY)));
        let prev = -1;
        for (let t = 0; t <= 100; t += 10) {
            const f = advisoryFee(profit, t);
            assert.ok(f > prev, `에너지 ${t} 에서 보수가 안 늘었다`);
            prev = f;
        }
        assert.equal(advisoryFee(profit, 999), advisoryFee(profit, 100));
        assert.equal(advisoryFee(profit, -5), advisoryFee(profit, 0));
    }

    {
        const e = new StockEngine(4242, SEED_CASH);
        const ch = e.chapter;
        e.player.debt = 50_000_000;
        e.player.cash += 10_000_000;
        assert.ok(e.equity > e.chapterStart);

        const before = e.player.debt;
        const beforeWallet = e.player.wallet;
        const sum = e.endChapter([]);

        assert.ok(sum.fee > 0, "보수가 0 이면 이 판정은 아무것도 안 지킨다");
        assert.equal(e.player.debt, Math.round(before * (1 + ch.interest)) + (ch.debtOnEnd ?? 0),
            "보수가 빚을 깎았다 — 갚는 것은 `repayDebt` 하나뿐이어야 한다");
        assert.equal(e.player.wallet, beforeWallet + sum.fee, "보수가 지갑에 안 들어왔다");
    }
});
