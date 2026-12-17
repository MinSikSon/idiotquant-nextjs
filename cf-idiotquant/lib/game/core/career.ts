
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
