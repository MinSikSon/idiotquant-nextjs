// 장부 — **돈이 세 갈래인데 화면은 둘만 보여 주고 있었다.**
//
// ── 이 게임의 돈은 하나가 아니다 ────────────────────────────────
// 「IMF」에서 화면에 뜨는 숫자는 두 개였다. 「주식 현황」 옆의 자산과 배너의 빚.
// 그런데 실제로 도는 돈은 **넷**이고, **넷의 주인이 각각 다르다.**
//
//   맡은 돈   고객 것이다. 내가 굴리지만 내 것이 된 적은 한 번도 없다. **0 에서 시작한다.**
//   얻은 돈   내 것이다. 맡은 돈이 **늘어난 만큼**에서 보수율을 곱해 떼어 온다.
//   지갑      내 것이다. 보수와 알바비가 여기 모이고, 생활비가 매 턴 여기서 빠진다.
//   갚을 돈   내 빚이다. **지갑에서만** 줄일 수 있고, 남은 것에 챕터 끝마다 이자가 붙는다.
//
// 그리고 이 넷을 잇는 화살표가 **화면에 한 번도 없었다.**
//
//     맡은 돈 ──늘어난 만큼──▶ 보수(에너지 비율) ──┐
//                                                  ├──▶ 【 지갑 】──내가 누를 때──▶ 상환
//     알바 ────────────────────────────────────────┘        └──매 턴──▶ 생활비
//
// 그래서 플레이 중에 「지금 347만을 벌어 놨는데 그게 빚을 얼마나 깎지?」 를 알 수가
// 없었다. 답은 챕터가 끝나야 나왔고, 그때는 이미 에너지를 올릴 턴이 지나 있었다.
// **에너지를 올려야 할 이유가 화면에서 사라져 있었다는 뜻이다.**
//
// ── 왜 화면이 아니라 여기인가 ───────────────────────────────────
// 보수율은 `energy.feeRate`, 상환과 이자의 순서는 `StockEngine.endChapter` 가 이미
// 정해 놓았다. 화면이 그 식을 한 번 더 적으면 규칙이 두 벌이 되고, 어느 날 한쪽만
// 바뀌어 **장부와 결산이 다른 값을 말한다.** 그래서 셈은 전부 여기서 하고 화면은
// 받은 것을 늘어놓기만 한다. Phaser 를 안 부르므로 브라우저 없이 테스트도 된다.

import { advisoryFee, feeRate } from "./energy";
import { repayable, turnsAfloat } from "./wallet";

export interface LedgerInput {
    startEquity: number;
    equity: number;
    cash: number;
    peakEquity: number;
    energy: number;
    debt: number;
    interest: number;
    debtOnEnd: number;
    feePaid: number;
    wallet: number;
    livingCost: number;
    repaid: number;
}

export interface Entrusted {
    start: number;
    now: number;
    delta: number;
    pct: number;
    cash: number;
    invested: number;
    peak: number;
}

export interface Earned {
    rate: number;
    fee: number;
    paid: number;
}

export interface Held {
    now: number;
    cost: number;
    turns: number;
    afterFee: number;
    canRepay: number;
}

export interface Owed {
    now: number;
    interest: number;
    added: number;
    end: number;
    repaid: number;
}

export interface Ledger {
    entrusted: Entrusted;
    earned: Earned;
    held: Held;
    owed: Owed;
}

/**
 * 지금 이 순간의 장부. **「지금 챕터가 끝난다면」을 가정한 값이다** — 그래야 지금 무엇을
 * 할지가 바뀐다. 「끝나 봐야 아는 값」은 화면에 있을 이유가 없다.
 *
 * 빚 계산의 **순서가 `endChapter` 와 같아야 한다**: 지금 남아 있는 빚에 이자를 곱하고,
 * 그 다음에 `debtOnEnd` 를 더한다. **보수는 여기서 빚을 안 깎는다** — 지갑으로 들어가고,
 * 갚는 것은 내가 누를 때만 일어난다. 순서가 어긋나면 장부와 결산이 다른 값을 말하는데,
 * 그건 이 화면을 만든 이유를 통째로 무너뜨린다.
 *
 * 그래서 이 화면이 말해야 하는 것이 하나 늘었다 — **지금 갚으면 이자가 이만큼 줄어든다.**
 * 이자는 챕터 끝에 남은 빚에만 붙으므로, 갚는 시점이 곧 값어치다.
 */
/* ── 막대 ────────────────────────────────────────────────────────
 *
 * 숫자 열세 개가 오른쪽 끝에 세로로 늘어서 있으면 **크기를 견주는 일을 사람이 한다.**
 * 6,545만과 5,287만 중 어느 쪽이 큰지는 읽으면 알지만 얼마나 큰지는 빼 봐야 알고,
 * 「지금 · 이자 · 새로 지는 빚」 셋이 합쳐서 「챕터 끝에」가 된다는 것은 세 줄을
 * 더해 봐야 안다. 줄 가운데는 어차피 비어 있으므로 **그 자리에 길이를 놓는다.**
 *
 * 규칙 둘. 이 둘이 깨지면 길이는 아무 뜻도 없는 장식이 된다.
 *
 * 1. **자는 덩이마다 하나**이고, 그 덩이에서 제일 큰 금액이다. 그래서 한 덩이 안에서는
 *    길이가 곧 비율이다. 덩이를 건너서는 안 견준다 — 지갑 44만과 빚 3,000만을 같은
 *    자로 재면 지갑은 보이지도 않는다.
 * 2. **금액이 아닌 줄에는 막대가 없다.** 보수율 58% 와 「22턴치 남았다」는 돈이 아니다.
 *    하나라도 이 자에 올리면 그 덩이의 자가 둘이 되고, 그때부터 나란한 두 막대의
 *    길이 차이가 거짓말이 된다.
 */

export function barScale(values: number[]): number {
    return Math.max(0, ...values);
}

export function barFrac(value: number, scale: number): number {
    if (!(scale > 0)) return 0;
    return Math.max(0, Math.min(1, value / scale));
}

export function ledgerOf(i: LedgerInput): Ledger {
    const delta = i.equity - i.startEquity;
    const fee = advisoryFee(delta, i.energy);

    const withInterest = Math.round(i.debt * (1 + i.interest));

    return {
        entrusted: {
            start: i.startEquity,
            now: i.equity,
            delta,
            pct: i.startEquity > 0 ? (delta / i.startEquity) * 100 : 0,
            cash: i.cash,
            invested: Math.max(0, i.equity - i.cash),
            peak: Math.max(i.peakEquity, i.equity),
        },
        earned: {
            rate: feeRate(i.energy),
            fee,
            paid: i.feePaid,
        },
        held: {
            now: i.wallet,
            cost: i.livingCost,
            turns: turnsAfloat(i.wallet, i.livingCost),
            afterFee: i.wallet + fee,
            canRepay: repayable(i.wallet, i.debt),
        },
        owed: {
            now: i.debt,
            interest: withInterest - i.debt,
            added: i.debtOnEnd,
            end: withInterest + i.debtOnEnd,
            repaid: i.repaid,
        },
    };
}
