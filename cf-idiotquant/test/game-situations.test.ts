
import { test } from "node:test";
import assert from "node:assert/strict";

import { DeckManager } from "@/lib/game/core/DeckManager";
import { CLIENTS, clientAt } from "@/lib/game/core/clients";
import { energyDelta, ENERGY_GAIN_WITH_THESIS, ENERGY_LOSS_WITH_THESIS, ENERGY_LOSS_BLIND } from "@/lib/game/core/energy";
import { verdictOf } from "@/lib/game/core/research";
import { StockEngine } from "@/lib/game/core/StockEngine";
import { recommendBlock, sellBlock } from "@/lib/game/core/orders";
import { EMPTY, regress, breaksLoop } from "@/lib/game/core/progress";
import type { ChapterSummary } from "@/lib/game/core/types";

const kim = CLIENTS.find(c => c.id === "kim")!;

test("근거를 대고 벌면 에너지가 오른다 · 근거를 대고 잃으면 조금만 깎인다 — 설명할 수 있는 손실", () => {
    {
        const d = energyDelta({ hadThesis: true, gained: true, client: kim });
        assert.equal(d, Math.round(ENERGY_GAIN_WITH_THESIS * kim.gain));
        assert.ok(d > 0);
    }

    {
        const d = energyDelta({ hadThesis: true, gained: false, client: kim });
        assert.equal(d, -Math.round(ENERGY_LOSS_WITH_THESIS * kim.loss));
        assert.ok(d < 0);
    }
});

test("근거 없이 벌면 **그대로다** — 운으로 번 것은 실력이 아니다 · 근거 없이 잃으면 가장 크게 깎인다", () => {
    {
        for (const c of CLIENTS) {
            assert.equal(energyDelta({ hadThesis: false, gained: true, client: c }), 0,
                `${c.name} 앞에서도 근거 없는 수익은 에너지를 안 올린다`);
        }
    }

    {
        const blind = -energyDelta({ hadThesis: false, gained: false, client: kim });
        const withThesis = -energyDelta({ hadThesis: true, gained: false, client: kim });
        assert.equal(blind, Math.round(ENERGY_LOSS_BLIND * kim.loss));
        assert.ok(blind > withThesis * 2, "도박의 값은 설명할 수 있는 손실보다 훨씬 커야 한다");
    }
});

test("어머니는 근거 없이 권해도 받고, 박 대리는 거의 거절한다 · 떠난 고객은 다시 안 나온다", () => {
    {
        const mother = CLIENTS.find(c => c.id === "mother")!;
        const park = CLIENTS.find(c => c.id === "park")!;
        assert.equal(mother.needBlind, mother.need, "어머니는 근거로 안 움직인다");
        assert.ok(park.needBlind >= 12);
        assert.ok(mother.loss > kim.loss);
    }

    {
        const gone = ["kim", "mother"];
        for (let t = 1; t <= 40; t++) {
            const c = clientAt(1, "1998", t, gone);
            assert.ok(c && !gone.includes(c.id), "떠난 사람이 다시 앉으면 안 된다");
        }
    }
});


test("루프를 끊는 것은 빚 완납 하나뿐이다 · 빚을 갚은 기록은 그 뒤 회차에도 남는다", () => {
    {
        assert.equal(breaksLoop("debtCleared"), true);
        for (const r of ["debtRemains", "burnout", "ruined"] as const) {
            assert.equal(breaksLoop(r), false, `${r} 는 1997 로 돌아가야 한다`);
        }
    }

    {
        const won = regress(EMPTY, "debtCleared");
        assert.equal(won.escaped, true);
        assert.equal(won.cycle, EMPTY.cycle + 1);

        const later = regress(regress(won, "ruined"), "burnout");
        assert.equal(later.escaped, true, "한 번 빠져나온 기록은 지워지지 않는다");
        assert.equal(later.cycle, EMPTY.cycle + 3);

        assert.equal(regress(regress(EMPTY, "ruined"), "debtRemains").escaped, false);
    }
});

test("판정은 국면에서 나온다 — 상승이면 지금, 하락이면 아니다 · 안 알아본 종목은 판정이 「모른다」다", () => {
    {
        const read = (regime: "bull" | "bear" | "chop" | null) => ({
            next: [], regime, regimeDrift: null, turnsLeft: null, nextRegime: null, nextDrift: null,
        });
        assert.equal(verdictOf(read("bull")), "buy");
        assert.equal(verdictOf(read("bear")), "avoid");
        assert.equal(verdictOf(read("chop")), "unclear");
    }

    {
        assert.equal(verdictOf(null), "unknown");
        assert.equal(verdictOf(undefined), "unknown");
        assert.equal(verdictOf({
            next: [], regime: null, regimeDrift: null, turnsLeft: null,
            nextRegime: null, nextDrift: null,
        }), "unknown");
    }
});

test("한 턴에 체결은 한 번 — 팔고 나면 그 턴에는 못 권한다 · 파는 것도 한 턴에 한 번이고, 막히는 이유가 둘이다", () => {
    {
        const invested = {
            hasClient: true, recommended: false, traded: false, incoming: 0,
            cash: 35_000, equity: 25_000_000, price: 12_000,
        };
        assert.equal(recommendBlock(invested), "fullyInvested");

        const afterSell = { ...invested, cash: 9_000_000, traded: true };
        assert.equal(recommendBlock(afterSell), "soldToday", "팔고 난 턴에는 못 권한다");

        assert.equal(recommendBlock(invested), "fullyInvested");
    }

    {
        assert.equal(sellBlock({ shares: 100, traded: false }), "none");
        assert.equal(sellBlock({ shares: 0, traded: false }), "nothing");
        assert.equal(sellBlock({ shares: 100, traded: true }), "tradedToday");
        assert.equal(sellBlock({ shares: 0, traded: true }), "tradedToday",
            "판 직후에는 「오늘은 체결했다」라고 말해야 한다");
    }
});
