// 연대와 종목. **1997~2000 이 여기 통째로 적혀 있다.**
//
// ── 시대는 국면의 순서다 ─────────────────────────────────────────
// 이 게임의 캔들은 실제 과거 시세가 아니다(구할 수도 없다 — 그 시절의 주인공들은
// 상장폐지다). 대신 엔진에 이미 있던 **국면**을 무작위로 잇지 않고 **역사에서 받아온다.**
// 1998 은 bear → chop → bull, 1999 는 극단으로 민 bull, 2000 은 crash.
// 종목 이름은 지어낸 것이고 시대만 진짜다.
//
// ── 반기마다 회사 하나가 상장한다 ────────────────────────────────
// 챕터 12턴 = 1년 = 2반기이므로 각 챕터의 **1턴과 7턴**에 하나씩 는다(보상과 안 겹치게
// 반기 첫 턴이다). 시작 셋 + 여섯 반기 = 아홉. 그리고 **새로 상장하는 회사가 그 반기의
// 성격을 말한다** — 1999 하반기의 거인닷컴(β 2.0)이 이 표의 핵심이다. 열병이 정점일 때
// 상장해 날아오르고, 2000 에 그만큼 무너진다.

import { localize } from "../i18n";
import type { Regime } from "./types";


export const CONTEXT_BARS = 6;
export const CHAPTER_TURNS = 12;
export const HALF_TURNS = 6;


export interface StockDef {
    id: string;
    name: string;
    ticker: string;
    price: number;
    vol: number;
    beta: number;
    listedAt: number;
    blurb: string;
}

export const UNIVERSE: readonly StockDef[] = localize<StockDef, "name" | "blurb">("gameChapters", "stocks.", ["name", "blurb"], [
    { id: "daesung", ticker: "004150", price: 18_500, vol: 0.028, beta: 1.1, listedAt: 1 },
    { id: "dongbang", ticker: "001680", price: 9_400, vol: 0.041, beta: 1.3, listedAt: 1 },
    { id: "cheongwoo", ticker: "005180", price: 31_200, vol: 0.019, beta: 0.5, listedAt: 1 },
    { id: "hanbit", ticker: "011000", price: 24_000, vol: 0.035, beta: 1.2, listedAt: 5 },
    { id: "taepyeong", ticker: "003030", price: 12_700, vol: 0.030, beta: 0.9, listedAt: 11 },
    { id: "nuri", ticker: "078340", price: 16_800, vol: 0.046, beta: 1.6, listedAt: 17 },
    { id: "geoin", ticker: "038290", price: 21_500, vol: 0.062, beta: 2.0, listedAt: 23 },
    { id: "mirae", ticker: "092300", price: 44_000, vol: 0.052, beta: 1.8, listedAt: 29 },
    { id: "mujin", ticker: "001440", price: 8_900, vol: 0.016, beta: 0.4, listedAt: 35 },
]);

export function listedAt(turn: number): readonly StockDef[] {
    return UNIVERSE.filter(s => s.listedAt <= turn);
}

export function newlyListedAt(turn: number): StockDef | null {
    return UNIVERSE.find(s => s.listedAt === turn) ?? null;
}


export interface RegimeSpan {
    kind: Regime;
    turns: number;
    driftMult?: number;
    volMult?: number;
}

export interface Chapter {
    id: string;
    year: string;
    title: string;
    narration: readonly string[];
    turns: number;
    startTurn: number;
    regimes: readonly RegimeSpan[];
    news: { good: readonly string[]; bad: readonly string[] };
    interest: number;
    debtOnEnd?: number;
    accountLost?: boolean;
}

export const CHAPTERS: readonly Chapter[] = localize<Chapter, "title" | "narration" | "news">(
    "gameChapters", "chapters.", ["title", "narration", "news"], [
    {
        id: "1997",
        year: "1997",
        turns: 4,
        startTurn: 1,
        regimes: [
            { kind: "bear", turns: 2, driftMult: 1.6, volMult: 1.2 },
            { kind: "bear", turns: 2, driftMult: 3.0, volMult: 1.6 },
        ],
        interest: 0,
        debtOnEnd: 30_000_000,
        accountLost: true,
    },
    {
        id: "1998",
        year: "1998",
        turns: CHAPTER_TURNS,
        startTurn: 5,
        regimes: [
            { kind: "bear", turns: 4, driftMult: 1.2 },
            { kind: "chop", turns: 3, volMult: 1.3 },
            { kind: "bull", turns: 5, driftMult: 1.3 },
        ],
        interest: 0.12,
    },
    {
        id: "1999",
        year: "1999",
        turns: CHAPTER_TURNS,
        startTurn: 17,
        regimes: [
            { kind: "bull", turns: 5, driftMult: 1.6, volMult: 1.4 },
            { kind: "chop", turns: 2, volMult: 1.8 },
            { kind: "bull", turns: 5, driftMult: 2.1, volMult: 1.8 },
        ],
        interest: 0.1,
    },
    {
        id: "2000",
        year: "2000",
        turns: CHAPTER_TURNS,
        startTurn: 29,
        regimes: [
            { kind: "chop", turns: 2, volMult: 1.5 },
            { kind: "bear", turns: 6, driftMult: 2.2, volMult: 1.6 },
            { kind: "bear", turns: 4, driftMult: 1.4 },
        ],
        interest: 0.15,
    },
]);

export const TOTAL_TURNS = CHAPTERS.reduce((n, c) => n + c.turns, 0);

export function chapterAtTurn(turn: number): Chapter | null {
    return CHAPTERS.find(c => turn >= c.startTurn && turn < c.startTurn + c.turns) ?? null;
}

export function regimeTimeline(ch: Chapter): RegimeSpan[] {
    const out: RegimeSpan[] = [];
    for (const span of ch.regimes) {
        for (let i = 0; i < span.turns && out.length < ch.turns; i++) out.push(span);
    }
    const last = ch.regimes[ch.regimes.length - 1];
    while (out.length < ch.turns && last) out.push(last);
    return out;
}
