// 알아본다 — **근거를 만드는 단 하나의 행동.**
//
// ── 왜 이 파일이 생겼나 ────────────────────────────────────────
// 근거는 원래 **정보 카드**에서 나왔다. 손패 셋 중 정보 갈래를 내면 그 턴의 매수에
// 근거가 붙고 국면이 보였다. 카드를 걷어 내면서 그 출처가 통째로 사라졌는데, 근거가
// 없으면 이 게임의 규칙 절반이 죽는다 — 「결과 × 근거」 4분면에서 근거 있는 칸에
// 아무도 못 들어가고, 에너지는 오르기만 안 하고 줄기만 한다.
//
// 그래서 근거를 **카드가 아니라 행동**으로 옮겼다. 시세판에서 종목 하나를 골라
// 「알아본다」를 누르면 에너지를 쓰고 그 종목의 국면이 열리며, 그 턴 그 종목을 권할 때
// 근거가 된다. 하는 일은 정보 카드와 똑같고, 손패라는 층이 없어졌을 뿐이다.
//
// ── 규칙은 셋이다 ──────────────────────────────────────────────
//   한 턴에 한 종목        고객이 한 명이니 권하는 것도 하나다. 알아보는 것도 하나다.
//   알아본 그 종목만       다른 종목을 권하면 근거 없이 권한 것이다.
//   공짜가 아니다          `RESEARCH_COST` 만큼 에너지가 든다.
//
// 카드의 나머지 갈래(집행·방어·저주)는 같이 사라졌다. 손절·헤지·수수료 면제는 전부
// 카드 효과였다. 지금 `TurnBuff` 는 근거와 국면 두 가지만 채워져서 나간다 —
// **판의 뼈대를 세우는 동안에는 이 둘이면 된다.**

import { gameT } from "../i18n";
import { NO_BUFF, type MarketRead, type TurnBuff } from "./types";

export const RESEARCH_COST = 3;

export const RESEARCH_DEPTH = 2;

/**
 * 이번 턴의 상태를 엔진이 읽는 모양으로 만든다.
 *
 * @param researched 이번 턴 알아본 종목의 **이름**. 안 알아봤으면 null.
 *
 * 이름을 받는 이유: `thesis` 는 화면이 그대로 찍는 문구다(「근거 — 동방해운」).
 * 어느 종목인지는 씬이 id 로 따로 들고 있고, 여기 오는 것은 사람이 읽을 말이다.
 */
export function researchBuff(researched: string | null): TurnBuff {
    if (researched === null) return { ...NO_BUFF };
    return { ...NO_BUFF, thesis: researched, regimeDepth: RESEARCH_DEPTH };
}


/**
 * 읽어 낸 국면이 내리는 **판정.**
 *
 * ── 왜 이것이 생겼나 ──────────────────────────────────────────
 * 「알아본다」에 효과가 없다는 말을 들었다. 실제로는 돌고 있었다 — 에너지가 3 빠지고,
 * 제목 표시줄에 근거가 붙고, 차트 구석에 「하락 · 턴당 −6.69% · 1턴」이 떴다. 그런데
 * **그 한 줄이 3 에너지의 보상 전부**였고, 12px 짜리 금색 글씨로 차트 오른쪽 위에
 * 있었다. 그리고 더 나쁜 것: 그 줄이 「이건 떨어진다」고 말한 직후 화면에서 제일 밝은
 * 버튼이 「근거를 대고 권한다」였다. **사지 말라고 알려 주고 사라고 권하고 있었다.**
 *
 * 그래서 읽은 것을 **판정 하나로 접는다.** 화면은 이 판정을 큰 글씨로 말하고,
 * 어느 버튼을 밝힐지도 이걸로 정한다. 판단이 화면이 아니라 여기 있어야 둘이 안 어긋난다.
 */
export type Verdict = "buy" | "avoid" | "unclear" | "unknown";

/**
 * @param read 이 종목에 대해 읽어 낸 것. **안 알아봤으면 null 을 넘길 것** —
 *   국면은 시장 하나짜리라 아무 종목의 read 나 넘기면 공짜로 다 열린다.
 */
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
