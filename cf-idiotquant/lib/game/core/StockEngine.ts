
import type {
    Candle, MarketRead, PlayerState, Position, Regime, Stock, TickResult, TradeResult,
    TurnBuff, ChapterSummary,
} from "./types";
import { NO_BUFF } from "./types";
import { gameT } from "../i18n";
import { advisoryFee } from "./energy";
import {
    CHAPTERS, CONTEXT_BARS, TOTAL_TURNS, UNIVERSE, chapterAtTurn, regimeTimeline,
    type Chapter, type StockDef,
} from "./chapters";
import {
    LIVING_COST, PARTTIME_ENERGY, PARTTIME_PAY, SALARY_LEFT, WALLET_START,
    payLiving, repay, type LivingResult, type RepayResult,
} from "./wallet";

export interface TradeMark {
    cash: number;
    positions: Record<string, Position>;
    recommended: boolean;
    chapterStart: number;
}


export const SEED_CASH = 25_000_000;

const FEE_DENOM = 100_000;
export const BUY_FEE_NUM = 15;
export const SELL_FEE_NUM = 15;
export const SELL_TAX_NUM = 180;

const cut = (gross: number, num: number) => Math.floor((gross * num) / FEE_DENOM);

const REGIME: Record<Regime, { drift: number; vol: number }> = {
    bull: { drift: 0.035, vol: 0.9 },
    bear: { drift: -0.038, vol: 1.1 },
    chop: { drift: 0, vol: 1.5 },
};

export function regimeLabel(r: Regime): string { return gameT("game")(`regime.${r}`); }

function blindRead(): MarketRead {
    return { next: [], regime: null, regimeDrift: null, turnsLeft: null, nextRegime: null, nextDrift: null };
}

const NEWS_CHANCE = 0.18;
const NEWS_MIN = 0.03;
const NEWS_MAX = 0.10;

const TICK_CAP = 0.45;

export const RUIN_RATIO = 0.2;

export const RUIN_FLOOR = 5_000_000;

export const ENERGY_START = 50;
export const ENERGY_MAX = 100;


function mulberry32(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}


interface MarketTurn {
    regime: Regime;
    drift: number;
    vol: number;
    turnsLeft: number;
    news: string | null;
    shock: number;
}

interface PlannedTurn {
    base: number;
}

function makeCandle(open: number, close: number, vol: number, rand: () => number): Candle {
    const hi = Math.max(open, close);
    const lo = Math.min(open, close);
    const wick = Math.max(1, Math.round(hi * vol * 0.5));
    return {
        o: Math.round(open),
        h: hi + Math.round(rand() * wick),
        l: Math.max(1, lo - Math.round(rand() * wick)),
        c: Math.round(close),
    };
}

function moveWith(base: number, buff: TurnBuff): number {
    let change = base;
    if (change < 0 && buff.downshieldRatio > 0) {
        change *= 1 - Math.min(1, buff.downshieldRatio);
    }
    change *= Math.max(0, buff.moveMult);
    return Math.max(-TICK_CAP, Math.min(TICK_CAP, change));
}


export class StockEngine {
    readonly seed: number;
    readonly stocks: Stock[];
    player: PlayerState;

    focus: string;

    absTurn = 1;
    chapter: Chapter;

    private rand: () => number;
    private market: MarketTurn[] = [];
    private plans: Record<string, PlannedTurn[]> = {};
    private byId: Record<string, Stock> = {};

    private chapterStartEquity: number;
    private peak: number;
    private recommended = false;
    private stoppedIds: string[] = [];

    constructor(seed: number = (Math.random() * 0xffffffff) >>> 0, startCash: number = SEED_CASH) {
        this.seed = seed >>> 0;
        this.rand = mulberry32(this.seed);

        this.market = this.buildMarket();
        this.stocks = UNIVERSE.map(def => this.buildStock(def));
        for (const s of this.stocks) this.byId[s.id] = s;

        this.chapter = CHAPTERS[0]!;
        this.focus = this.stocks[0]!.id;

        const cash = Math.max(0, Math.floor(startCash));
        this.player = {
            cash,
            positions: {},
            currentTurn: 1,
            maxTurns: this.chapter.turns,
            energy: ENERGY_START,
            debt: 0,
            wallet: SALARY_LEFT,
        };
        this.chapterStartEquity = this.equity;
        this.peak = this.equity;
    }


    private buildMarket(): MarketTurn[] {
        const out: MarketTurn[] = [];
        for (const ch of CHAPTERS) {
            const spans = regimeTimeline(ch);
            for (let i = 0; i < spans.length; i++) {
                const span = spans[i]!;
                const r = REGIME[span.kind];
                let left = 0;
                for (let j = i + 1; j < spans.length && spans[j] === span; j++) left++;

                let news: string | null = null;
                let shock = 0;
                if (this.rand() < NEWS_CHANCE) {
                    const good = this.rand() < 0.5;
                    const size = NEWS_MIN + this.rand() * (NEWS_MAX - NEWS_MIN);
                    shock = good ? size : -size;
                    const pool = good ? ch.news.good : ch.news.bad;
                    news = pool[Math.floor(this.rand() * pool.length)] ?? null;
                }

                out.push({
                    regime: span.kind,
                    drift: r.drift * (span.driftMult ?? 1),
                    vol: r.vol * (span.volMult ?? 1),
                    turnsLeft: left,
                    news,
                    shock,
                });
            }
        }
        return out;
    }

    private buildStock(def: StockDef): Stock {
        const plan: PlannedTurn[] = [];
        for (let t = 1; t <= TOTAL_TURNS; t++) {
            if (t < def.listedAt) { plan.push({ base: 0 }); continue; }
            const m = this.market[t - 1]!;
            const noise = (this.rand() - 0.5) * 2 * def.vol * m.vol;
            const base = m.drift * def.beta + m.shock * def.beta + noise;
            plan.push({ base: Math.max(-TICK_CAP, Math.min(TICK_CAP, base)) });
        }
        this.plans[def.id] = plan;

        const history: Candle[] = [];
        let price = def.price;
        if (def.listedAt === 1) {
            const m0 = this.market[0]!;
            for (let i = 0; i < CONTEXT_BARS; i++) {
                const base = m0.drift * def.beta + (this.rand() - 0.5) * 2 * def.vol * m0.vol;
                const next = Math.max(100, Math.round(price * (1 + base)));
                history.push(makeCandle(price, next, def.vol, this.rand));
                price = next;
            }
        }

        return {
            id: def.id, name: def.name, ticker: def.ticker,
            currentPrice: price, volatility: def.vol, history,
            beta: def.beta, listedAt: def.listedAt, blurb: def.blurb,
        };
    }


    get listed(): Stock[] {
        return this.stocks.filter(s => s.listedAt <= this.absTurn);
    }

    get newlyListed(): Stock | null {
        return this.stocks.find(s => s.listedAt === this.absTurn) ?? null;
    }

    stockOf(id: string): Stock | undefined { return this.byId[id]; }
    priceOf(id: string): number { return this.byId[id]?.currentPrice ?? 0; }
    positionOf(id: string): Position { return this.player.positions[id] ?? { shares: 0, avgPrice: 0 }; }
    get focusStock(): Stock { return this.byId[this.focus] ?? this.stocks[0]!; }

    setFocus(id: string): void { if (this.byId[id]) this.focus = id; }

    get positionValue(): number {
        let sum = 0;
        for (const [id, pos] of Object.entries(this.player.positions)) {
            sum += pos.shares * this.priceOf(id);
        }
        return sum;
    }

    get equity(): number { return this.player.cash + this.positionValue; }

    unrealizedPnl(id: string): number {
        const pos = this.positionOf(id);
        if (pos.shares <= 0) return 0;
        return Math.round(pos.shares * this.priceOf(id) - pos.avgPrice * pos.shares);
    }

    unrealizedPct(id: string): number {
        const pos = this.positionOf(id);
        if (pos.shares <= 0 || pos.avgPrice <= 0) return 0;
        return ((this.priceOf(id) - pos.avgPrice) / pos.avgPrice) * 100;
    }

    get chapterReturnPct(): number {
        if (this.chapterStartEquity <= 0) return 0;
        return ((this.equity - this.chapterStartEquity) / this.chapterStartEquity) * 100;
    }

    get chapterStart(): number { return this.chapterStartEquity; }

    get regimeNow(): Regime | null {
        return this.market[this.absTurn - 1]?.regime ?? null;
    }
    get peakEquity(): number { return this.peak; }

    get ruinLine(): number {
        return this.peak < RUIN_FLOOR ? 0 : Math.round(this.peak * RUIN_RATIO);
    }
    get isRuined(): boolean {
        const line = this.ruinLine;
        return line > 0 && this.equity < line;
    }
    get burnedOut(): boolean { return this.player.energy <= 0; }

    get isOver(): boolean {
        return this.player.currentTurn > this.player.maxTurns || this.isRuined || this.burnedOut;
    }

    get stoppedOut(): readonly string[] { return this.stoppedIds; }


    read(buff: TurnBuff): MarketRead {
        if (buff.blind) return blindRead();
        const here = this.market[this.absTurn - 1];
        const depth = here ? Math.max(0, buff.regimeDepth) : 0;
        const after = depth >= 3 ? this.regimeAfter() : null;
        const beta = this.focusStock.beta;
        const plan = this.plans[this.focus] ?? [];

        return {
            next: plan
                .slice(this.absTurn - 1, this.absTurn - 1 + Math.max(0, buff.peekTurns))
                .map((t, i) => moveWith(t.base, i === 0 ? buff : NO_BUFF) * 100),
            regime: depth >= 1 ? here!.regime : null,
            regimeDrift: depth >= 1 ? here!.drift * beta * 100 : null,
            turnsLeft: depth >= 2 ? here!.turnsLeft : null,
            nextRegime: depth >= 3 ? after : null,
            nextDrift: depth >= 4 && after ? this.driftAfter() * beta * 100 : null,
        };
    }

    private regimeAfter(): Regime | null {
        const now = this.market[this.absTurn - 1]?.regime;
        if (!now) return null;
        for (let i = this.absTurn; i < this.market.length; i++) {
            const r = this.market[i]!.regime;
            if (r !== now) return r;
        }
        return null;
    }

    private driftAfter(): number {
        const now = this.market[this.absTurn - 1]?.regime;
        for (let i = this.absTurn; i < this.market.length; i++) {
            if (this.market[i]!.regime !== now) return this.market[i]!.drift;
        }
        return 0;
    }


    tick(buff: TurnBuff = NO_BUFF): TickResult[] {
        const m = this.market[this.absTurn - 1];
        this.stoppedIds = [];
        const out: TickResult[] = [];

        for (const stock of this.listed) {
            const planned = this.plans[stock.id]?.[this.absTurn - 1] ?? { base: 0 };
            const change = moveWith(planned.base, stock.id === this.focus ? buff : NO_BUFF);

            const open = stock.currentPrice;
            const close = Math.max(100, Math.round(open * (1 + change)));
            const candle = makeCandle(open, close, stock.volatility, this.rand);

            stock.history.push(candle);
            stock.currentPrice = close;

            const changePct = ((close - open) / open) * 100;
            out.push({ id: stock.id, candle, changePct, news: null });

            if (buff.stopLoss > 0 && stock.id === this.focus
                && this.positionOf(stock.id).shares > 0
                && changePct <= -buff.stopLoss * 100) {
                this.sellAll(stock.id, buff);
                this.stoppedIds.push(stock.id);
            }
        }

        if (out.length > 0 && m?.news) out[0]!.news = m.news;

        if (buff.cashDrainPct > 0) {
            this.player.cash -= Math.floor(this.player.cash * buff.cashDrainPct);
        }
        return out;
    }

    advanceTurn(): void {
        this.player.currentTurn += 1;
        this.absTurn = Math.min(TOTAL_TURNS, this.absTurn + 1);
        this.peak = Math.max(this.peak, this.equity);
    }


    buyHalf(id: string, buff?: TurnBuff): TradeResult {
        return this.buy(id, Math.floor(this.buyingPower(buff) / 2), buff);
    }

    buyAll(id: string, buff?: TurnBuff): TradeResult {
        return this.buy(id, this.buyingPower(buff), buff);
    }

    private buyingPower(buff?: TurnBuff): number {
        return Math.floor(this.player.cash * Math.max(1, buff?.buyingPowerMult ?? 1));
    }

    buy(id: string, budget: number, buff?: TurnBuff): TradeResult {
        const stock = this.byId[id];
        if (!stock) return { ok: false, error: gameT("game")("engine.noStock") };
        if (stock.listedAt > this.absTurn) return { ok: false, error: gameT("game")("engine.notListed") };

        const price = stock.currentPrice;
        if (price <= 0) return { ok: false, error: gameT("game")("engine.noPrice") };

        const feeMult = Math.max(0, buff?.feeMult ?? 1);
        const perShare = price + Math.ceil((price * BUY_FEE_NUM * feeMult) / FEE_DENOM);
        const qty = Math.floor(Math.max(0, budget) / Math.max(1, perShare));
        if (qty < 1) return { ok: false, error: gameT("game")("engine.notEnoughCash") };

        const gross = price * qty;
        const fee = Math.floor(cut(gross, BUY_FEE_NUM) * feeMult);
        const total = gross + fee;

        const pos = this.positionOf(id);
        const prevCost = pos.avgPrice * pos.shares;
        const nextShares = pos.shares + qty;

        this.player.cash -= total;
        this.player.positions[id] = { shares: nextShares, avgPrice: (prevCost + total) / nextShares };
        this.recommended = true;

        return { ok: true, id, side: "buy", qty, price, fee, cash: this.player.cash };
    }


    markTrades(): TradeMark {
        const positions: Record<string, Position> = {};
        for (const [id, p] of Object.entries(this.player.positions)) positions[id] = { ...p };
        return {
            cash: this.player.cash, positions, recommended: this.recommended,
            chapterStart: this.chapterStartEquity,
        };
    }

    restoreTrades(m: TradeMark): void {
        const positions: Record<string, Position> = {};
        for (const [id, p] of Object.entries(m.positions)) positions[id] = { ...p };
        this.player.cash = m.cash;
        this.player.positions = positions;
        this.recommended = m.recommended;
        this.chapterStartEquity = m.chapterStart;
    }

    sellAll(id: string, buff?: TurnBuff): TradeResult {
        const stock = this.byId[id];
        if (!stock) return { ok: false, error: gameT("game")("engine.noStock") };
        const pos = this.positionOf(id);
        const qty = pos.shares;
        if (qty < 1) return { ok: false, error: gameT("game")("engine.nothingToSell") };

        const price = stock.currentPrice;
        const gross = price * qty;
        const feeMult = Math.max(0, buff?.feeMult ?? 1);
        const fee = Math.floor((cut(gross, SELL_FEE_NUM) + cut(gross, SELL_TAX_NUM)) * feeMult);

        this.player.cash += gross - fee;
        delete this.player.positions[id];

        return { ok: true, id, side: "sell", qty, price, fee, cash: this.player.cash };
    }

    liquidateAll(): void {
        for (const id of Object.keys(this.player.positions)) this.sellAll(id);
    }


    entrust(amount: number): number {
        const got = Math.max(0, Math.floor(amount));
        if (got <= 0) return 0;
        this.player.cash += got;
        this.chapterStartEquity += got;
        return got;
    }

    payLivingCost(cost: number = LIVING_COST): LivingResult {
        const r = payLiving(this.player.wallet, this.player.debt, cost);
        this.player.wallet = r.wallet;
        this.player.debt = r.debt;
        return r;
    }

    workShift(pay: number = PARTTIME_PAY, energy: number = PARTTIME_ENERGY): number {
        this.player.wallet += pay;
        this.player.energy = Math.max(0, this.player.energy - energy);
        return pay;
    }

    repayDebt(amount: number): RepayResult {
        const r = repay(this.player.wallet, this.player.debt, amount);
        this.player.wallet = r.wallet;
        this.player.debt = r.debt;
        return r;
    }


    endChapter(earned: readonly string[] = []): ChapterSummary {
        const finalEquity = this.equity;
        const returnPct = this.chapterReturnPct;

        const fee = advisoryFee(finalEquity - this.chapterStartEquity, this.player.energy);
        this.player.wallet += fee;
        this.player.debt = Math.round(this.player.debt * (1 + this.chapter.interest));
        if (this.chapter.debtOnEnd) this.player.debt += this.chapter.debtOnEnd;

        return {
            returnPct,
            fee,
            startEquity: this.chapterStartEquity,
            finalEquity,
            energy: this.player.energy,
            debt: this.player.debt,
            wallet: this.player.wallet,
            idle: !this.recommended,
            ruined: this.isRuined,
            burnedOut: this.burnedOut,
            earned: [...earned],
        };
    }

    startNextChapter(): boolean {
        const idx = CHAPTERS.indexOf(this.chapter);
        const next = CHAPTERS[idx + 1];
        if (!next) return false;
        if (this.chapter.accountLost) {
            this.player.positions = {};
            this.player.cash = 0;
            this.player.wallet = WALLET_START;
            this.peak = 0;
        }
        this.chapter = next;
        this.absTurn = next.startTurn;
        this.player.currentTurn = 1;
        this.player.maxTurns = next.turns;
        this.chapterStartEquity = this.equity;
        this.recommended = false;
        this.stoppedIds = [];
        if (!this.listed.some(s => s.id === this.focus)) {
            this.focus = this.listed[0]?.id ?? this.focus;
        }
        return true;
    }

    get isFinalChapter(): boolean { return this.chapter === CHAPTERS[CHAPTERS.length - 1]; }
}

export { chapterAtTurn, TOTAL_TURNS };
