
export interface Candle {
    o: number;
    h: number;
    l: number;
    c: number;
}

export interface Stock {
    id: string;
    name: string;
    ticker: string;
    currentPrice: number;
    volatility: number;
    history: Candle[];
    beta: number;
    listedAt: number;
    blurb: string;
}

export interface Position {
    shares: number;
    avgPrice: number;
}

export type CardLane = "info" | "act" | "guard" | "curse";

export interface StrategyCard {
    uid: string;
    id: string;
    name: string;
    lane: CardLane;
    shortDescription: string;
    effectDescription: string;
    when: string;
    scene: string;
    isThesis: boolean;
    isUsed: boolean;
}

export interface PlayerState {
    cash: number;
    /**
     * 종목별 자리. 안 들고 있는 종목은 키가 없다.
     *
     * 예전에는 `shares` 와 `avgPrice` 가 하나씩이었다 — 판에 종목이 하나뿐이었기 때문이다.
     * 종목이 여럿이 되면서 "무엇을 권할까" 가 비로소 선택이 됐고, 그 선택이 여기 쌓인다.
     */
    positions: Record<string, Position>;
    currentTurn: number;
    maxTurns: number;
    energy: number;
    debt: number;
    wallet: number;
}

export type Regime = "bull" | "bear" | "chop";

/**
 * 카드가 이번 턴에 열어 주는 것. 한 턴이 지나면 사라진다.
 *
 * ── 카드는 주가를 밀지 않는다 ─────────────────────────────────
 * 예전에는 "이번 턴 +7%p" 같은 카드가 있었다. 트레이더가 시세를 조종하는 셈이라
 * 앞뒤가 안 맞았고, 고를 때 "큰 숫자" 말고 기준이 없었다.
 *
 * 지금 카드가 바꾸는 것은 **시장이 아니라 나**다. 세 갈래뿐이다.
 *
 *   정보  앞으로 무엇이 올지 본다      (peekTurns · revealRegime · revealClock)
 *   집행  이번 턴 무엇을 할 수 있는가   (feeMult · buyingPowerMult · stopLoss)
 *   방어  맞을 것을 덜 맞는다          (moveMult · downshieldRatio)
 *
 * 한 덩어리로 모아 두는 이유는 그대로다 — 카드를 하나 더 만들 때 엔진의 함수 모양을
 * 안 고치려는 것이다.
 */
export interface TurnBuff {
    moveMult: number;
    downshieldRatio: number;
    feeMult: number;
    buyingPowerMult: number;
    stopLoss: number;
    peekTurns: number;
    /**
     * 몇 턴 동안 수수료·거래세를 안 내는가. 0 이면 이 카드로는 면제가 없다.
     *
     * `feeMult` 와 나뉘어 있는 이유: 저 값은 **이번 턴의 배수**이고 이것은 **남는 턴 수**다.
     * 매니저가 세다가 남아 있는 동안 `feeMult` 를 0 으로 만든다 — 예보와 같은 구조다.
     */
    feeFreeTurns: number;
    /** 손절 예약이 몇 턴 걸려 있는가. 위와 같은 이유로 `stopLoss` 와 나뉜다. */
    stopLossTurns: number;
    /**
     * 국면을 **몇 겹까지** 읽는가. 0 이면 아무것도 못 본다.
     *
     *   1  지금 국면 + 턴당 평균 등락
     *   2  + 이 국면이 몇 턴 남았는가
     *   3  + 다음에 올 국면
     *   4  + 다음 국면의 턴당 평균 등락
     *
     * 예전에는 `revealRegime` · `revealClock` 두 불리언이었다. 카드가 강화되며 정보가 한
     * 겹씩 벗겨지는 지금은 **깊이 하나**가 그 순서를 그대로 말한다 — 불리언 넷을 늘어놓으면
     * "무엇이 무엇보다 센가" 가 타입에서 안 보인다.
     */
    regimeDepth: number;
    cashDrainPct: number;
    blind: boolean;
    noDecay: boolean;
    softenLoss: boolean;
    noThesis: boolean;
    /**
     * 이번 턴 매수의 **근거**. 낸 정보 카드의 이름이 여기 들어가고, 없으면 null 이다.
     *
     * 근거 카드를 따로 만들지 않은 이유가 이 필드 하나다 — **정보를 사는 것과 근거를 대는
     * 것이 같은 행위**이기 때문이다. 실제로도 그렇다. 근거란 알아본 것이다.
     * 「내부자 제보」만은 예외로 여기 안 들어간다: 알아본 것이 아니라 얻어들은 것이라
     * 고객은 받아들여도 에너지는 오르지 않는다.
     */
    thesis: string | null;
}

export const NO_BUFF: TurnBuff = {
    moveMult: 1,
    downshieldRatio: 0,
    feeMult: 1,
    buyingPowerMult: 1,
    stopLoss: 0,
    peekTurns: 0,
    feeFreeTurns: 0,
    stopLossTurns: 0,
    regimeDepth: 0,
    cashDrainPct: 0,
    blind: false,
    noDecay: false,
    softenLoss: false,
    noThesis: false,
    thesis: null,
};

export interface MarketRead {
    next: number[];
    regime: Regime | null;
    regimeDrift: number | null;
    turnsLeft: number | null;
    nextRegime: Regime | null;
    nextDrift: number | null;
}

export interface TickResult {
    id: string;
    candle: Candle;
    changePct: number;
    news: string | null;
}

export type TradeResult =
    | { ok: true; id: string; side: "buy" | "sell"; qty: number; price: number; fee: number; cash: number }
    | { ok: false; error: string };

export interface DeckState {
    draw: number;
    discard: number;
    total: number;
    curses: number;
}

export type EndReason = "debtCleared" | "debtRemains" | "burnout" | "ruined";

export interface ChapterSummary {
    returnPct: number;
    fee: number;
    startEquity: number;
    finalEquity: number;
    energy: number;
    debt: number;
    wallet: number;
    idle: boolean;
    ruined: boolean;
    burnedOut: boolean;
    earned: string[];
}
