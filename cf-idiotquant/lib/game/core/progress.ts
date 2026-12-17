// 회차를 넘어 남는 것. **회귀의 규칙이 이 파일의 타입 하나에 들어 있다.**
//
// 판이 끝나면 다시 1997년 겨울이다. 돈도 에너지도 고객도 빚도 그때로 되돌아가고
// **기억만 남는다.** 그래서 이 파일은 남는 것과 사라지는 것을 **타입에서** 갈라 둔다 —
// 한 덩어리에 섞어 두면 어느 날 반드시 하나가 잘못된 쪽에 붙는다.
//
//   남는다 (기억)          사라진다 (1997 로)
//   ─────────────────      ──────────────────
//   모은 상황카드            맡은 돈 · 에너지 · 빚
//   회차 수 · 최고 기록      고객 (김 부장부터 다시)
//   들고 나갈 여섯 장        상장 진행 (다시 셋부터)
//   이력 (`career`)         한 판의 사실 (`facts`)
//   **연대기 (`chronicle`)**
//
// 루프를 끊는 것은 **빚 완납 하나뿐**이다. 나머지 셋(빚 남음·에너지 0·자본잠식)은
// 전부 1997년 집으로 돌아간다 — 공원은 끝이 아니라 회귀 지점이다.

import type { ChapterSummary, EndReason } from "./types";
import { EMPTY_FACTS, STARTER_IDS, type SituationFacts } from "./situations";
import { LOADOUT_SIZE } from "./DeckManager";
import { EMPTY_CAREER, normalizeCareer, type Career } from "./career";
import { EMPTY_CHRONICLE, normalizeChronicle, type Chronicle } from "./chronicle";

const KEY = "iq:rise:v1";

export interface Memory {
    cycle: number;
    situations: string[];
    loadout: string[];
    facts: SituationFacts;
    escaped: boolean;
    bestChapter: number;
    career: Career;
    chronicle: Chronicle;
}

export const EMPTY: Memory = {
    cycle: 1,
    situations: [...STARTER_IDS],
    loadout: [...STARTER_IDS],
    facts: { ...EMPTY_FACTS },
    escaped: false,
    bestChapter: 0,
    career: EMPTY_CAREER,
    chronicle: EMPTY_CHRONICLE,
};

const freshEmpty = (): Memory => ({
    ...EMPTY,
    situations: [...STARTER_IDS],
    loadout: [...STARTER_IDS],
    facts: { ...EMPTY_FACTS },
    career: normalizeCareer(null),
    chronicle: {},
});

const int = (v: unknown, min = 0) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(min, Math.floor(n)) : min;
};

function normalize(raw: unknown): Memory {
    if (!raw || typeof raw !== "object") return freshEmpty();
    const o = raw as Record<string, unknown>;
    const situations = Array.isArray(o.situations)
        ? [...new Set([...STARTER_IDS, ...o.situations.filter(x => typeof x === "string") as string[]])]
        : [...STARTER_IDS];
    const loadoutRaw = Array.isArray(o.loadout)
        ? (o.loadout.filter(x => typeof x === "string") as string[]).filter(id => situations.includes(id))
        : [];
    const facts = (o.facts && typeof o.facts === "object")
        ? { ...EMPTY_FACTS, ...(o.facts as Partial<SituationFacts>) }
        : { ...EMPTY_FACTS };
    return {
        cycle: Math.max(1, int(o.cycle, 1)),
        situations,
        loadout: (loadoutRaw.length ? loadoutRaw : situations).slice(0, LOADOUT_SIZE),
        facts,
        escaped: o.escaped === true,
        bestChapter: int(o.bestChapter),
        career: normalizeCareer(o.career),
        chronicle: normalizeChronicle(o.chronicle),
    };
}


export function remember(prev: Memory, run: ChapterSummary, chapterIndex: number): Memory {
    const situations = [...new Set([...prev.situations, ...run.earned])];
    return {
        ...prev,
        situations,
        loadout: prev.loadout.filter(id => situations.includes(id)),
        bestChapter: Math.max(prev.bestChapter, chapterIndex),
    };
}


/**
 * 판이 어떻게 끝났는가. **공원의 그림이 이 값으로 갈린다.**
 *
 * 순서가 중요하다 — 빚을 다 갚았으면 그것이 먼저다. 자본잠식과 에너지 0 이 겹쳐도
 * 화면은 하나만 말해야 한다.
 */
export function endReasonOf(p: { debt: number; energy: number; ruined: boolean; finalChapterDone: boolean }): EndReason | null {
    if (p.debt <= 0) return "debtCleared";
    if (p.ruined) return "ruined";
    if (p.energy <= 0) return "burnout";
    if (p.finalChapterDone) return "debtRemains";
    return null;
}

export function breaksLoop(reason: EndReason): boolean {
    return reason === "debtCleared";
}

export function regress(prev: Memory, reason: EndReason): Memory {
    return {
        ...prev,
        cycle: prev.cycle + 1,
        escaped: prev.escaped || breaksLoop(reason),
        facts: {
            ...EMPTY_FACTS,
            everRuined: prev.facts.everRuined || reason === "ruined",
        },
    };
}


export function loadMemory(): Memory {
    try {
        const raw = localStorage.getItem(KEY);
        return normalize(raw ? JSON.parse(raw) : null);
    } catch {
        return freshEmpty();
    }
}

export function saveMemory(m: Memory): void {
    try {
        localStorage.setItem(KEY, JSON.stringify(m));
    } catch {
        // 사파리 시크릿 모드처럼 저장이 막힌 자리가 있다. 게임은 계속 돌아야 한다.
    }
}

export function resetMemory(): void {
    try { localStorage.removeItem(KEY); } catch { /* 위와 같다 */ }
}
