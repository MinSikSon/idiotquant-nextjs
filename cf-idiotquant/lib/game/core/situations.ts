
import { localize } from "../i18n";
import type { CardLane, TurnBuff } from "./types";

export interface SituationFacts {
    thesisPlays: number;
    thesisLosses: number;
    blindLosses: number;
    blindGains: number;
    stopHits: number;
    waitsThisChapter: number;
    worstTurnPct: number;
    bestChapterEndEnergy: number;
    mostHoldingsAtChapterEnd: number;
    kimStreak: number;
    everRuined: boolean;
}

export const EMPTY_FACTS: SituationFacts = {
    thesisPlays: 0, thesisLosses: 0, blindLosses: 0, blindGains: 0,
    stopHits: 0, waitsThisChapter: 0, worstTurnPct: 0,
    bestChapterEndEnergy: 0, mostHoldingsAtChapterEnd: 0, kimStreak: 0,
    everRuined: false,
};

export interface Situation {
    id: string;
    name: string;
    lane: CardLane;
    scene: string;
    short: string;
    effect: string;
    when: string;
    starter?: boolean;
    how: string;
    progress(f: SituationFacts): [number, number];
    apply(b: TurnBuff): TurnBuff;
    countsAsThesis?: boolean;
}

export function isMet(s: Situation, f: SituationFacts): boolean {
    const [now, goal] = s.progress(f);
    return now >= goal;
}

const P = (now: number, goal: number): [number, number] => [Math.min(now, goal), goal];

export const SITUATIONS: readonly Situation[] = localize<Situation, "name" | "scene" | "short" | "effect" | "when" | "how">(
    "gameSituations", "", ["name", "scene", "short", "effect", "when", "how"], [
    {
        id: "report", lane: "info", starter: true,
        progress: () => P(1, 1),
        apply: b => ({ ...b, regimeDepth: Math.max(b.regimeDepth, 2) }),
    },
    {
        id: "split", lane: "act", starter: true,
        progress: () => P(1, 1),
        apply: b => ({ ...b, feeMult: Math.min(b.feeMult, 0.5) }),
    },
    {
        id: "burned", lane: "guard", starter: true,
        progress: () => P(1, 1),
        apply: b => ({ ...b, downshieldRatio: Math.max(b.downshieldRatio, 0.4) }),
    },

    {
        id: "phone", lane: "info",
        progress: f => P(f.bestChapterEndEnergy, 60),
        apply: b => ({ ...b, peekTurns: Math.max(b.peekTurns, 1) }),
    },
    {
        id: "stoploss", lane: "act",
        progress: f => P(f.stopHits, 3),
        apply: b => ({ ...b, stopLoss: 0.08, stopLossTurns: Math.max(b.stopLossTurns, 3) }),
    },
    {
        id: "explained", lane: "guard",
        progress: f => P(f.thesisLosses, 3),
        apply: b => ({ ...b, softenLoss: true }),
    },
    {
        id: "kimsmile", lane: "info",
        progress: f => P(f.kimStreak, 3),
        apply: b => ({ ...b, noDecay: true, regimeDepth: Math.max(b.regimeDepth, 1) }),
    },
    {
        id: "patience", lane: "guard",
        progress: f => P(f.waitsThisChapter, 5),
        apply: b => ({ ...b, noDecay: true, downshieldRatio: Math.max(b.downshieldRatio, 0.2) }),
    },
    {
        id: "margin", lane: "act",
        progress: f => P(f.blindLosses, 3),
        apply: b => ({ ...b, buyingPowerMult: Math.max(b.buyingPowerMult, 2), cashDrainPct: Math.max(b.cashDrainPct, 0.05) }),
    },
    {
        id: "bottom", lane: "info",
        progress: f => P(f.everRuined ? 1 : 0, 1),
        apply: b => ({ ...b, regimeDepth: Math.max(b.regimeDepth, 3) }),
    },
    {
        id: "spread", lane: "act",
        progress: f => P(f.mostHoldingsAtChapterEnd, 3),
        apply: b => ({ ...b, feeMult: 0 }),
    },
    {
        id: "insider", lane: "info",
        progress: f => P(f.blindGains, 3),
        apply: b => ({ ...b, peekTurns: Math.max(b.peekTurns, 2) }),
        countsAsThesis: false,
    },
    {
        id: "everyone", lane: "curse",
        progress: f => P(f.blindLosses, 1),
        apply: b => ({ ...b, noThesis: true }),
    },
]);

export const SITUATION_BY_ID: Record<string, Situation> =
    Object.fromEntries(SITUATIONS.map(s => [s.id, s]));

export const STARTER_IDS: readonly string[] =
    SITUATIONS.filter(s => s.starter).map(s => s.id);

export function newlyEarned(f: SituationFacts, owned: readonly string[]): Situation[] {
    return SITUATIONS.filter(s => !s.starter && !owned.includes(s.id) && isMet(s, f));
}

export function nextUp(f: SituationFacts, owned: readonly string[], n = 3): Situation[] {
    return SITUATIONS
        .filter(s => !s.starter && !owned.includes(s.id))
        .map(s => ({ s, ratio: (() => { const [a, b] = s.progress(f); return b > 0 ? a / b : 0; })() }))
        .sort((x, y) => y.ratio - x.ratio)
        .slice(0, n)
        .map(x => x.s);
}

export function countsAsThesis(s: Situation): boolean {
    return s.countsAsThesis ?? s.lane === "info";
}
