
import { test } from "node:test";
import assert from "node:assert/strict";

import { EMPTY_CAREER, recordChapter } from "@/lib/game/core/career";
import { EMPTY, regress, remember } from "@/lib/game/core/progress";
import { EMPTY_FACTS, type SituationFacts } from "@/lib/game/core/situations";
import type { ChapterSummary } from "@/lib/game/core/types";

const facts = (over: Partial<SituationFacts> = {}): SituationFacts => ({ ...EMPTY_FACTS, ...over });

function summary(over: Partial<ChapterSummary> = {}): ChapterSummary {
    return {
        returnPct: 0, fee: 0, startEquity: 10_000_000, finalEquity: 10_000_000,
        energy: 50, debt: 30_000_000, wallet: 0, idle: false, ruined: false, burnedOut: false,
        earned: [], ...over,
    };
}

test("회귀해도 이력은 그대로 남는다 · 챕터 결산을 기억에 넣어도 이력은 안 건드린다", () => {
    {
        const played = {
            ...EMPTY,
            facts: facts({ thesisPlays: 5, stopHits: 2 }),
            career: recordChapter(EMPTY_CAREER, summary({ fee: 1_000_000, energy: 71 })),
        };
        const after = regress(played, "burnout");

        assert.deepEqual(after.career, played.career);
        assert.equal(after.facts.thesisPlays, 0);
        assert.equal(after.facts.stopHits, 0);
    }

    {
        const m = { ...EMPTY, career: recordChapter(EMPTY_CAREER, summary({ fee: 500_000 })) };
        assert.deepEqual(remember(m, summary({ earned: ["stoploss"] }), 1).career, m.career);
    }
});

test("보수가 쌓이고 최고 기록이 갱신된다 · 손해 본 챕터는 보수를 안 더한다", () => {
    {
        let c = recordChapter(EMPTY_CAREER, summary({ fee: 1_200_000, energy: 62, finalEquity: 14_000_000 }));
        c = recordChapter(c, summary({ fee: 800_000, energy: 40, finalEquity: 9_000_000 }));

        assert.equal(c.chapters, 2);
        assert.equal(c.feePaid, 2_000_000);
        assert.equal(c.bestEnergy, 62);
        assert.equal(c.bestEquity, 14_000_000);
    }

    {
        const c = recordChapter(recordChapter(EMPTY_CAREER, summary({ fee: 0 })), summary({ fee: -5 }));
        assert.equal(c.feePaid, 0);
    }
});
