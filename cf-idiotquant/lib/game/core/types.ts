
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
    positions: Record<string, Position>;
    currentTurn: number;
    maxTurns: number;
    energy: number;
    debt: number;
    wallet: number;
}

export type Regime = "bull" | "bear" | "chop";

export interface TurnBuff {
    moveMult: number;
    downshieldRatio: number;
    feeMult: number;
    buyingPowerMult: number;
    stopLoss: number;
    peekTurns: number;
    feeFreeTurns: number;
    stopLossTurns: number;
    regimeDepth: number;
    cashDrainPct: number;
    blind: boolean;
    noDecay: boolean;
    softenLoss: boolean;
    noThesis: boolean;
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
