
import { gameT } from "../i18n";
import type { Chapter } from "./chapters";
import type { ChapterSummary, EndReason } from "./types";

/**
 * 그림이 필요한 자리. **`ui/art.ts` 가 이 이름을 시트의 칸에 맞춘다.**
 *
 * 여기(core)에 두는 이유: `Cut` 이 이 타입을 쓰는데, `ui/art.ts` 는 Phaser 를 들여와서
 * core 가 그쪽을 가리키면 테스트가 브라우저를 찾는다. 이름은 core 가 정하고 그리는 법은
 * ui 가 안다.
 */
export type ArtKey =
    | "title"
    /** 집 — 시작·회귀·챕터 결산의 막, 그리고 집 화면의 정사각. */
    | "home"
    /** 회사 — 뉴스 창의 검은 화면 뒤에 어렴풋이 깔린다. */
    | "office"
    /** **그 해의 문을 여는 장면.** 「사무실 문을 열었다」 막이 쓴다. */
    | `year-${ChapterYear}`
    /** 끝 — 넷이 각각 다른 그림을 가질 수 있다. */
    | `park-${EndReason}`
    /** **앞에 앉은 사람.** 뉴스 창의 고객 줄에 작게 선다. */
    | `client-${ClientId}`;

export type ChapterYear = "1997" | "1998" | "1999" | "2000";
export type ClientId = "kim" | "mother" | "park" | "choi";

export function cellOfArt(key: ArtKey): number {
    return key.startsWith("client-") ? 160 : 320;
}

/** 슬롯 전부. 시트를 짜는 순서이자, 그림이 있는지 세는 목록이다. */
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

/**
 * 공원에서 시작 화면으로. **판 하나가 끝났다는 표시다.**
 *
 * 지는 엔딩 셋은 전부 이리로 온다. 곧장 집으로 들여보내지 않는 이유는 하나다 —
 * 그러면 끝난 줄 모르고 계속 굴러가는 것처럼 보인다. 판과 판 사이에는 문턱이 있어야 한다.
 */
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

/**
 * 한 챕터가 끝나고 집으로. **여태 버려지던 성적이 이 줄들이다.**
 *
 * @param fmtMoney 금액 표기. `ui/theme.ts` 의 `money` 를 씬이 넘긴다 — 그 파일은
 *   Phaser 를 들여오므로 여기서 직접 부를 수 없고, 그렇다고 같은 규칙을 두 벌 두면
 *   언젠가 한쪽만 고쳐진다.
 */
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
