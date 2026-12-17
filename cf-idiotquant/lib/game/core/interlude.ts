
import { gameT } from "../i18n";
import type { Chapter } from "./chapters";
import type { ChapterSummary, EndReason } from "./types";

export type ArtKey =
    | "title"
    | "home"
    | "office"
    | `year-${ChapterYear}`
    | `park-${EndReason}`
    | `client-${ClientId}`;

export type ChapterYear = "1997" | "1998" | "1999" | "2000";
export type ClientId = "kim" | "mother" | "park" | "choi";

export function cellOfArt(key: ArtKey): number {
    return key.startsWith("client-") ? 160 : 320;
}

export const ART_KEYS: readonly ArtKey[] = [
    "title", "home", "office",
    "year-1997", "year-1998", "year-1999", "year-2000",
    "park-debtCleared", "park-debtRemains", "park-burnout", "park-ruined",
    "client-kim", "client-mother", "client-park", "client-choi",
];


export interface Cut {
    art: ArtKey;
    head: string;
    lines: string[];
}

export interface StartState {
    entrusted: number;
    wallet: number;
    debtToCome: number;
}

export function cutStartRun(
    ch: Chapter, cycle: number, st: StartState, fmtMoney: (v: number) => string,
): Cut {
    const t = gameT("game");
    const lines = cycle <= 1 ? [] : [t("cut.again", { cycle })];
    lines.push(t("cut.entrusted", { money: fmtMoney(st.entrusted) }));
    if (st.wallet > 0) lines.push(t("cut.wallet", { money: fmtMoney(st.wallet) }));
    if (st.debtToCome > 0) {
        lines.push(t("cut.debtToCome", { money: fmtMoney(st.debtToCome) }));
    }
    return { art: "home", head: t("cut.december", { year: ch.year }), lines };
}

export function cutRegress(cycle: number): Cut {
    return {
        art: "home",
        head: gameT("game")("cut.cycleEnd", { cycle }),
        lines: [gameT("game")("cut.wokeUp"), gameT("game")("cut.nextCycle", { cycle: cycle + 1 })],
    };
}

export function cutEnded(cycle: number): Cut {
    return {
        art: "park-debtCleared",
        head: gameT("game")("cut.repaid"),
        lines: [gameT("game")("cut.debtZero", { cycle }), gameT("game")("cut.noMoreLoops")],
    };
}

export function cutToOffice(ch: Chapter): Cut {
    return {
        art: `year-${ch.year as ChapterYear}`,
        head: `${ch.year} · ${ch.title}`,
        lines: [gameT("game")("cut.openedOffice")],
    };
}

export function cutOnChapterEnd(
    ch: Chapter, sum: ChapterSummary, fmtMoney: (v: number) => string,
): Cut {
    const t = gameT("game");
    const lines: string[] = [
        t("cut.returnLine", { pct: `${sum.returnPct >= 0 ? "+" : ""}${sum.returnPct.toFixed(1)}` }),
        t("cut.energyLine", { energy: sum.energy }),
    ];
    if (sum.fee > 0) lines.push(t("cut.feeLine", { money: fmtMoney(sum.fee) }));
    lines.push(t("cut.walletLine", { money: fmtMoney(sum.wallet) }));
    lines.push(sum.debt > 0 ? t("cut.debtLine", { money: fmtMoney(sum.debt) }) : t("cut.debtPaid"));
    if (sum.earned.length > 0) lines.push(t("cut.earnedLine", { count: sum.earned.length }));
    if (sum.idle) lines.push(t("cut.idle"));

    return { art: "home", head: t("cut.settlement", { year: ch.year }), lines };
}

export function cutToPark(ch: Chapter, reason: EndReason, title: string): Cut {
    return {
        art: `park-${reason}`,
        head: gameT("game")("cut.winter", { year: ch.year }),
        lines: [title],
    };
}
