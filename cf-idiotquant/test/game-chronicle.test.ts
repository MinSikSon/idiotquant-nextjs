
import { test } from "node:test";
import assert from "node:assert/strict";

import { EMPTY_CHRONICLE, noteTurn, normalizeChronicle, recallAt } from "@/lib/game/core/chronicle";
import { EMPTY, regress } from "@/lib/game/core/progress";
import { StockEngine } from "@/lib/game/core/StockEngine";


test("손으로 고친 값은 걸러진다 · 회귀해도 연대기는 남는다 — 이 줄이 이 기능의 전부다", () => {
    {
        const c = normalizeChronicle({
            y1998: { "1": "bull", "2": "무지개", "0": "bear", x: "chop" },
            y1999: "이건 객체가 아니다",
            y2000: {},
        });
        assert.deepEqual(c, { y1998: { "1": "bull" } });
        assert.deepEqual(normalizeChronicle(null), {});
        assert.deepEqual(normalizeChronicle("문자열"), {});
    }

    {
        const before = {
            ...EMPTY,
            chronicle: noteTurn(EMPTY_CHRONICLE, "y1998", 5, "bull"),
        };
        for (const reason of ["debtRemains", "burnout", "ruined", "debtCleared"] as const) {
            const after = regress(before, reason);
            assert.equal(recallAt(after.chronicle, "y1998", 5), "bull", `${reason} 에서 지워졌다`);
        }
    }
});
