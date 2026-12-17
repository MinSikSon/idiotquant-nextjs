
import { gameT } from "../i18n";
import { NO_BUFF, type MarketRead, type TurnBuff } from "./types";

export const RESEARCH_COST = 3;

export const RESEARCH_DEPTH = 2;

export function researchBuff(researched: string | null): TurnBuff {
    if (researched === null) return { ...NO_BUFF };
    return { ...NO_BUFF, thesis: researched, regimeDepth: RESEARCH_DEPTH };
}


export type Verdict = "buy" | "avoid" | "unclear" | "unknown";

export function verdictOf(read: MarketRead | null | undefined): Verdict {
    if (!read?.regime) return "unknown";
    if (read.regime === "bull") return "buy";
    if (read.regime === "bear") return "avoid";
    return "unclear";
}

export function verdictSay(v: Verdict): { head: string; sub: string } {
    const t = gameT("game");
    return { head: t(`verdict.${v}.head`), sub: t(`verdict.${v}.sub`) };
}

export function worthRecommending(v: Verdict): boolean {
    return v === "buy";
}
