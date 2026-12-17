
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
    }
}

export function resetMemory(): void {
    try { localStorage.removeItem(KEY); } catch {  }
}
