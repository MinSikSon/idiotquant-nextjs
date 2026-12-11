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

/** 조건이 읽는 사실. 한 회차 동안 쌓인다. */
export interface SituationFacts {
    /** 근거를 대고 권한 횟수. */
    thesisPlays: number;
    /** 근거를 대고 권했다가 잃은 횟수. */
    thesisLosses: number;
    /** 근거 없이 권해서 잃은 횟수. */
    blindLosses: number;
    /** 근거 없이 권해서 번 횟수. */
    blindGains: number;
    /** 손절이 발동한 횟수. */
    stopHits: number;
    /** 한 챕터에서 「기다리시죠」를 고른 횟수(챕터마다 0 으로 돌아간다). */
    waitsThisChapter: number;
    /** 한 턴에 맞은 최악의 등락(%). 음수다. */
    worstTurnPct: number;
    /** 챕터를 끝냈을 때의 에너지 중 가장 높았던 값. */
    bestChapterEndEnergy: number;
    /** 챕터를 끝냈을 때 들고 있던 종목 수 중 가장 많았던 값. */
    mostHoldingsAtChapterEnd: number;
    /** 김 부장에게 근거를 대고 연속으로 벌어 준 횟수. */
    kimStreak: number;
    /** 자본잠식으로 끝난 적이 있는가. **회차를 넘어 남는 사실이다.** */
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
    /** 어떤 장면인가. 도감과 획득 알림이 이 한 줄을 쓴다. */
    scene: string;
    /** 손패에 늘 붙는 한 줄. */
    short: string;
    /** 눌러서 펼쳤을 때. */
    effect: string;
    /** 언제 쓰는 카드인가. */
    when: string;
    /** 처음부터 갖고 있는가. 증권맨이면 이미 겪었을 일들이다. */
    starter?: boolean;
    /** 언제 얻는가. 도감에 그대로 나간다. */
    how: string;
    /** 지금 몇 / 몇인가. 표시와 판정이 같은 사실에서 나오게 여기 함께 둔다. */
    progress(f: SituationFacts): [number, number];
    /** 손패에서 냈을 때 이번 턴에 열어 주는 것. */
    apply(b: TurnBuff): TurnBuff;
    /**
     * 이 카드가 **근거가 되는가.** `info` 갈래는 기본으로 근거가 되지만,
     * 「내부자 제보」만은 아니다 — 알아본 것이 아니라 얻어들은 것이라서다.
     */
    countsAsThesis?: boolean;
}

/** 조건이 채워졌는가. `progress` 하나에서 나오므로 둘이 어긋날 수 없다. */
export function isMet(s: Situation, f: SituationFacts): boolean {
    const [now, goal] = s.progress(f);
    return now >= goal;
}

const P = (now: number, goal: number): [number, number] => [Math.min(now, goal), goal];

export const SITUATIONS: readonly Situation[] = localize<Situation, "name" | "scene" | "short" | "effect" | "when" | "how">(
    "gameSituations", "", ["name", "scene", "short", "effect", "when", "how"], [
    /* ── 처음부터 갖고 있는 셋 ─────────────────────────────
       1997 이전에 그는 이 일을 잘하던 사람이었다. 갈래마다 하나씩. */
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

    /* ── 겪어야 얻는 것들 ─────────────────────────────── */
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
        // **근거가 되지 않는 유일한 정보 카드다.** 알아본 것이 아니라 얻어들은 것이라서,
        // 고객은 받아들여도 에너지는 오르지 않는다.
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

/** 처음부터 갖고 시작하는 것들. */
export const STARTER_IDS: readonly string[] =
    SITUATIONS.filter(s => s.starter).map(s => s.id);

/**
 * 이 사실 위에서 **새로** 얻는 것들. 이미 가진 것은 다시 안 나온다 —
 * 겪은 장면은 하나뿐이라 같은 카드가 두 장이 될 수 없다.
 */
export function newlyEarned(f: SituationFacts, owned: readonly string[]): Situation[] {
    return SITUATIONS.filter(s => !s.starter && !owned.includes(s.id) && isMet(s, f));
}

/** 아직 못 겪은 것들 중 **가장 가까운** 셋. 집 화면이 이걸 카운터와 함께 세운다. */
export function nextUp(f: SituationFacts, owned: readonly string[], n = 3): Situation[] {
    return SITUATIONS
        .filter(s => !s.starter && !owned.includes(s.id))
        .map(s => ({ s, ratio: (() => { const [a, b] = s.progress(f); return b > 0 ? a / b : 0; })() }))
        .sort((x, y) => y.ratio - x.ratio)
        .slice(0, n)
        .map(x => x.s);
}

/** 이 카드가 이번 턴의 근거가 되는가. */
export function countsAsThesis(s: Situation): boolean {
    return s.countsAsThesis ?? s.lane === "info";
}
