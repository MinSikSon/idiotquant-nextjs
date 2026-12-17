
import { gameT } from "../i18n";
import type { Regime } from "./types";

export type Chronicle = Record<string, Record<string, Regime>>;

export const EMPTY_CHRONICLE: Chronicle = {};

const REGIMES: readonly Regime[] = ["bull", "bear", "chop"];

export function normalizeChronicle(raw: unknown): Chronicle {
    if (!raw || typeof raw !== "object") return {};
    const out: Chronicle = {};
    for (const [chapterId, turns] of Object.entries(raw as Record<string, unknown>)) {
        if (!turns || typeof turns !== "object") continue;
        const kept: Record<string, Regime> = {};
        for (const [turn, regime] of Object.entries(turns as Record<string, unknown>)) {
            const n = Number(turn);
            if (!Number.isInteger(n) || n < 1) continue;
            if (!REGIMES.includes(regime as Regime)) continue;
            kept[String(n)] = regime as Regime;
        }
        if (Object.keys(kept).length > 0) out[chapterId] = kept;
    }
    return out;
}

export function noteTurn(c: Chronicle, chapterId: string, turn: number, regime: Regime): Chronicle {
    if (turn < 1) return c;
    if (c[chapterId]?.[String(turn)] === regime) return c;
    return { ...c, [chapterId]: { ...c[chapterId], [String(turn)]: regime } };
}

export function recallAt(c: Chronicle, chapterId: string, turn: number): Regime | null {
    return c[chapterId]?.[String(turn)] ?? null;
}

export function chapterStrip(c: Chronicle, chapterId: string, turns: number): (Regime | null)[] {
    const out: (Regime | null)[] = [];
    for (let t = 1; t <= turns; t++) out.push(recallAt(c, chapterId, t));
    return out;
}

export function notedCount(c: Chronicle): number {
    let n = 0;
    for (const turns of Object.values(c)) n += Object.keys(turns).length;
    return n;
}

export function recallSay(r: Regime | null): { head: string; sub: string } | null {
    if (!r) return null;
    const t = gameT("game");
    return { head: t(`recall.${r}.head`), sub: t(`recall.${r}.sub`) };
}

export function worthResearching(r: Regime | null): boolean {
    return r !== "bear" && r !== "chop";
}
