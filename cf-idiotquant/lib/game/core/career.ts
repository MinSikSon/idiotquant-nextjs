// 이력 — **회귀가 지우지 못하는 것.**
//
// `regress()` 는 돈도 에너지도 고객도 1997 로 되돌리고 `facts` 까지 비운다. 그래서 여태
// 회차를 넘어 남는 것은 상황카드 목록과 불리언 두엇뿐이었다. 판을 몇 번 했는지, 빚을
// 얼마나 갚았는지, 어떻게 끝났는지가 **어디에도 안 남았다.**
//
// 이 파일이 그 자리다. 여기 쌓이는 값은 `regress()` 가 손대지 않는다.
//
// ── 능력치가 아니라 기록이다 ────────────────────────────────────
// 이 숫자들은 **판에 아무 영향을 주지 않는다.** 에너지가 오르지도, 카드가 세지지도 않는다.
// 앞서 「캐릭터 스탯 판」을 안 넣기로 한 것은 그런 판정을 늘리지 않겠다는 뜻이었고,
// 이것은 지나온 것을 읽는 자리다. 값이 규칙으로 새면 그때 그 결정이 깨진다 —
// **`core/` 의 어느 곳도 `Career` 를 읽지 않는다.**
//
// ── 언제 쌓이는가 ───────────────────────────────────────────────
//   챕터가 끝날 때   보수 · 최고 에너지 · 최고 자산 · 끝낸 챕터 수   `recordChapter`
//   판이 끝날 때     판 수 · 엔딩 · 남긴 빚 · 한 판의 사실들       `recordRun`
//
// 나눠 둔 이유는 `SituationFacts` 가 **한 판 동안만** 쌓이기 때문이다. 챕터마다 접으면
// 같은 값을 여러 번 세게 된다. 판이 끝나는 자리(`toPark`)는 한 판에 정확히 한 번이다.

import type { ChapterSummary, EndReason } from "./types";
import type { SituationFacts } from "./situations";

export interface Career {
    runs: number;
    chapters: number;
    endings: Record<EndReason, number>;
    feePaid: number;
    repaid: number;
    wageEarned: number;
    leastDebt: number | null;
    bestEnergy: number;
    bestEquity: number;
    /** 근거를 대고 권한 횟수, 그중 잃은 횟수. */
    thesisPlays: number;
    thesisLosses: number;
    blindGains: number;
    blindLosses: number;
    stopHits: number;
}

export const EMPTY_CAREER: Career = {
    runs: 0,
    chapters: 0,
    endings: { debtCleared: 0, debtRemains: 0, burnout: 0, ruined: 0 },
    feePaid: 0,
    repaid: 0,
    wageEarned: 0,
    leastDebt: null,
    bestEnergy: 0,
    bestEquity: 0,
    thesisPlays: 0,
    thesisLosses: 0,
    blindGains: 0,
    blindLosses: 0,
    stopHits: 0,
};

export const END_REASONS: readonly EndReason[] = ["debtCleared", "debtRemains", "burnout", "ruined"];

const int = (v: unknown): number => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
};

/** 저장된 것을 믿지 않는다 — 손으로 고친 값도, 옛 판이 남긴 값도 여기서 걸러진다. */
export function normalizeCareer(raw: unknown): Career {
    if (!raw || typeof raw !== "object") return { ...EMPTY_CAREER, endings: { ...EMPTY_CAREER.endings } };
    const o = raw as Record<string, unknown>;
    const e = (o.endings && typeof o.endings === "object" ? o.endings : {}) as Record<string, unknown>;
    const least = Number(o.leastDebt);
    return {
        runs: int(o.runs),
        chapters: int(o.chapters),
        endings: {
            debtCleared: int(e.debtCleared), debtRemains: int(e.debtRemains),
            burnout: int(e.burnout ?? e.trustLost), ruined: int(e.ruined),
        },
        feePaid: int(o.feePaid),
        repaid: int(o.repaid),
        wageEarned: int(o.wageEarned),
        leastDebt: Number.isFinite(least) ? Math.max(0, Math.floor(least)) : null,
        bestEnergy: int(o.bestEnergy),
        bestEquity: int(o.bestEquity),
        thesisPlays: int(o.thesisPlays),
        thesisLosses: int(o.thesisLosses),
        blindGains: int(o.blindGains),
        blindLosses: int(o.blindLosses),
        stopHits: int(o.stopHits),
    };
}

export function recordRepay(c: Career, amount: number): Career {
    return { ...c, repaid: c.repaid + Math.max(0, Math.floor(amount)) };
}

export function recordWage(c: Career, amount: number): Career {
    return { ...c, wageEarned: c.wageEarned + Math.max(0, Math.floor(amount)) };
}

export function recordChapter(c: Career, sum: ChapterSummary): Career {
    return {
        ...c,
        chapters: c.chapters + 1,
        feePaid: c.feePaid + Math.max(0, sum.fee),
        bestEnergy: Math.max(c.bestEnergy, Math.round(sum.energy)),
        bestEquity: Math.max(c.bestEquity, Math.round(sum.finalEquity)),
    };
}

export function recordRun(c: Career, reason: EndReason, f: SituationFacts, debt: number): Career {
    const left = Math.max(0, Math.round(debt));
    return {
        ...c,
        runs: c.runs + 1,
        endings: { ...c.endings, [reason]: c.endings[reason] + 1 },
        leastDebt: c.leastDebt === null ? left : Math.min(c.leastDebt, left),
        thesisPlays: c.thesisPlays + f.thesisPlays,
        thesisLosses: c.thesisLosses + f.thesisLosses,
        blindGains: c.blindGains + f.blindGains,
        blindLosses: c.blindLosses + f.blindLosses,
        stopHits: c.stopHits + f.stopHits,
    };
}

export function hitRate(wins: number, losses: number): number | null {
    const n = wins + losses;
    return n > 0 ? wins / n : null;
}
