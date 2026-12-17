// 상황카드 — **겪어야 얻는다.**
//
// 예전에는 두 갈래를 모았다: 카드는 3·6·9턴에 셋 중 하나를 고르고, 유물은 판이 열릴 때
// 인사이트만큼 받았다. 둘 다 **시간표**였다. 지금은 하나뿐이고, 정해진 턴이 아니라
// **조건을 채우면 그 자리에서** 온다. 획득이 보상이 아니라 **사건**이 된다.
//
// ── 이것이 회귀의 「아는 것」이다 ────────────────────────────────
// 판이 끝나면 1997 로 돌아가고 돈도 에너지도 고객도 사라지지만, 겪은 장면은 남는다.
// 그 장면이 곧 다음 회차의 손패다. **내가 한 것이 곧 내가 된다.**
//
// ── 조건은 채워지기 전에도 보인다 ───────────────────────────────
// `met()` 옆에 `progress()` 를 같이 둔다. 집 화면이 `근거를 대고 권한다 (2/3)` 을 세울 수
// 있어야 수집이 끌어당긴다 — 채워진 뒤에야 알게 되면 그건 수집이 아니라 우연이다.
// 판정과 표시가 **같은 사실**에서 나와야 어긋나지 않으므로 둘을 한자리에 둔다.

import { localize } from "../i18n";
import type { CardLane, TurnBuff } from "./types";

export interface SituationFacts {
    /** 근거를 대고 권한 횟수. */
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
