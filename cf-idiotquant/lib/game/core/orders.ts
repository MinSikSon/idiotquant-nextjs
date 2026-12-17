// 체결 — **무엇을 할 수 있고, 못 하면 왜 못 하는가.**
//
// ── 왜 이 파일이 생겼나 ────────────────────────────────────────
// 「권한다」 버튼이 **눌러도 아무 일이 없는 경우**가 둘 있었다.
//
//   앞에 아무도 안 앉은 턴   씬이 `if (!this.client) return;` 으로 조용히 빠져나갔다.
//                            로그도 안 남아서, 누른 사람은 게임이 멈춘 줄 안다.
//   현금이 한 주 값에 못 미칠 때  누른 **뒤에** 로그로 「현금이 한 주 값에 못 미칩니다」가
//                            떴다. 누르기 전에는 멀쩡한 버튼으로 보인다.
//   맡은 돈이 다 들어가 있을 때  잔돈으로 **1주**가 사졌고 「어머니에게 1주를 권했다」가
//                            로그에 남았다.
//
// 둘 다 「눌러 보고 나서야 아는」 자리다. 이 게임은 캔버스라 브라우저가 해 주는 것이
// 하나도 없으므로, **못 누르는 이유를 화면이 직접 말해야 한다.**
//
// 그래서 막는 것을 값으로 만든다. 화면은 이 값을 받아 버튼을 잠그고 그 이유를 이름과
// 부제에 적는다 — 판단이 화면에 있으면 규칙이 두 군데가 되고 어느 날 한쪽만 바뀐다.

import { gameT } from "../i18n";

export type OrderBlock =
    | "none" | "noClient" | "done" | "refused" | "soldToday"
    | "fullyInvested" | "notEnoughCash";

/**
 * 권할 만한 크기의 바닥 — **계좌의 1%.**
 *
 * ── 왜 「한 주라도 살 수 있으면」이 아닌가 ─────────────────────
 * 계좌가 거의 다 시장에 들어가 있으면 남는 현금은 결정이 아니라 **사고 남은 잔돈**이다 —
 * 주수를 정수로 자르느라 생긴 부스러기.
 *
 * 그 부스러기로 한 주를 살 수 있다는 이유로 버튼이 열려 있었고, 눌러 보면
 * 「어머니에게 **1주**를 권했다. 수수료 1.」 이 로그에 남았다. 2,500만짜리 계좌에서
 * 1주는 권한 것이 아니다.
 *
 * 계좌의 1% 를 못 채우면 그건 굴릴 돈이 없는 것이다. 그때 화면은 **팔라고 말한다** —
 * 「막혔다」로 끝내지 않고 다음에 할 일을 적는 자리다.
 *
 * (예전에는 프롤로그가 `opening` 으로 고객 돈을 전부 넣은 채 열려서 이 자리가 첫 턴에
 * 바로 걸렸다. 지금은 아무것도 안 들고 시작하므로 굴리다가 다 넣었을 때 걸린다.)
 */
export const MIN_ORDER_RATIO = 0.01;

export interface OrderCheck {
    hasClient: boolean;
    /** 이번 턴에 이미 권했는가(거절당한 것도 권한 것이다). */
    recommended: boolean;
    traded: boolean;
    cash: number;
    incoming: number;
    equity: number;
    price: number;
}

/**
 * **현금 절반으로 산다.** 그래서 한 주도 못 사는 경계는 `cash / 2 < price` 다.
 *
 * 수수료(0.015%)까지 정확히 세지는 않는다. 그 값은 한 주 값의 1만분의 1.5라, 이 경계에서
 * 한 주가 갈리는 폭이 아니다. 정확한 셈은 `StockEngine.buy` 가 하고 거기서 걸리면
 * 그때는 로그가 진다 — 여기는 **누르기 전에 보여 줄 이유**를 내는 자리다.
 */
export function recommendBlock(c: OrderCheck): OrderBlock {
    if (!c.hasClient) return "noClient";
    // 이미 권한 턴 — 체결됐으면 무르면 되고, 거절당했으면 그걸로 끝이다.
    if (c.recommended) return c.traded ? "done" : "refused";
    if (c.traded) return "soldToday";
    const funds = Math.max(0, c.cash) + Math.max(0, c.incoming);
    if (c.equity > 0 && funds < c.equity * MIN_ORDER_RATIO) return "fullyInvested";
    if (c.price <= 0 || Math.floor(funds / 2) < c.price) return "notEnoughCash";
    return "none";
}

/**
 * 막힌 버튼이 뭐라고 적혀야 하는가. **이름이 상태를 말하고, 부제가 그 이유를 말한다.**
 *
 * 「권할 수 없음」처럼 화면 밖의 말을 쓰지 않는다 — 이름은 언제나 *일어나는 일*이거나
 * *지금 어떤가*여야 한다.
 */
// 문구는 사전 `game.orders.<막힘>` 에 있다.
//   done           **무르면 다시 권할 수 있다는 것을 여기서 말한다.** 무름 버튼은 아래 버튼 띠에
//                  있는데, 이 칸을 보고 있던 사람이 그 사실을 모르면 턴이 끝난 줄 안다.
//   fullyInvested  **다음에 할 일을 적는다.** 「막혔다」로 끝내면 화면이 사람을 세워 두기만 한다.
//                  「팔아야 **권할** 현금이 생긴다」라고 적던 자리다. 한 턴에 체결이 한 번이 되면서
//                  그 말이 **오늘은 못 하는 일**을 가리키게 됐다 — 팔면 그 턴은 끝난다.
export function blockSay(b: OrderBlock): { label: string; sub: string } {
    if (b === "none") return { label: "", sub: "" };
    const t = gameT("game");
    return { label: t(`orders.${b}.label`), sub: t(`orders.${b}.sub`) };
}


export type SellBlock = "none" | "nothing" | "tradedToday";

export function sellBlock(p: { shares: number; traded: boolean }): SellBlock {
    if (p.traded) return "tradedToday";
    if (p.shares <= 0) return "nothing";
    return "none";
}

export function sellSay(b: SellBlock): { label: string; sub: string } {
    const t = gameT("game");
    return { label: t(`sell.${b}.label`), sub: b === "tradedToday" ? t("sell.tradedToday.sub") : "" };
}


/**
 * 지금 알아보는 것을 막는 것. `"none"` 이면 누를 수 있다.
 *
 * ── `afterRecommend` 가 이 표에서 제일 중요하다 ─────────────
 * **근거는 권하기 전에 만들어야 붙는다.** 권하는 순간 그 턴의 근거가 `pending` 에
 * 박제되므로(`TradingScene.recommend`), 권한 뒤에 알아보면 에너지 3 만 나가고 이번
 * 턴에는 아무 값도 안 한다. 그런데 화면은 그 줄을 멀쩡히 열어 두고 있었다 —
 * **눌러도 손해만 나는 버튼**이었다.
 *
 * `soldToday` 는 같은 병이 **한 턴에 체결 한 번**에서 다시 난 자리다. 거둔 턴에는
 * 권할 수 없으므로(`recommendBlock` 의 `soldToday`) 근거를 만들어도 쓸 데가 없고,
 * 알아본 것은 그 턴에만 유효하니 다음 턴로 넘어가지도 않는다.
 */
export type ResearchBlock =
    | "none" | "thisStock" | "otherStock" | "afterRecommend" | "soldToday" | "noEnergy";

export function researchBlock(p: {
    researchedThis: boolean;
    otherThesis: string | null;
    recommended: boolean;
    /** 이번 턴에 이미 체결이 있었는가. 권한 것이 아니면 거둔 것이다. */
    traded: boolean;
    energy: number;
    cost: number;
}): ResearchBlock {
    if (p.researchedThis) return "thisStock";
    if (p.otherThesis !== null) return "otherStock";
    if (p.recommended) return "afterRecommend";
    if (p.traded) return "soldToday";
    if (p.energy < p.cost) return "noEnergy";
    return "none";
}

export function researchSay(b: ResearchBlock, p: { other: string | null; cost: number }): string {
    return gameT("game")(`research.${b}`, { cost: p.cost, other: p.other ?? "" });
}
