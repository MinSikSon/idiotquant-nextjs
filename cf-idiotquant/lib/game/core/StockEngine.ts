// 판의 규칙. **Phaser 를 모른다** — 여기 있는 함수들은 값을 받아 값을 돌려줄 뿐이고,
// 그래서 화면 없이도 돌려 볼 수 있다.
//
// ── 이 판의 심장 하나: 국면 ──────────────────────────────────────
// 예전 주가는 순수 랜덤워크였다. 오른 턴 다음에 또 오를 확률이 51.6% — 사실상 동전
// 던지기라, 차트 12개 봉이 아무 정보도 담지 않았다. 지금은 시장에 **국면**이 있고,
// 그 국면은 이제 무작위가 아니라 **역사에서 온다**(`core/chapters.ts`).
//
// ── 이 판의 심장 둘: 국면은 하나, 베타는 종목마다 ────────────────
// 국면을 종목별로 흩으면 2000년이 "붕괴" 로 안 느껴진다. 그래서 국면은 시장에 하나이고
// 종목은 각자의 `beta` 로 반응한다. 같은 하락에서 무진홀딩스(0.4)와 거인닷컴(2.0)이
// 다섯 배로 갈린다 — **무엇을 권했는지가 그제야 결정이 된다.**
//
// ── 이 판의 심장 셋: 주가는 한 줄로 이어진다 ─────────────────────
// 1997~2000 전 구간(46봉)을 게임이 시작될 때 **한 번에** 만든다. 챕터는 그 타임라인을
// 가리키는 커서일 뿐이다. 그래서 **보유가 챕터를 넘어 유지되고**, 1999 에 산 것을 2000 까지
// 들고 가면 진짜로 죽는다. "1999 에 근거 없이 번 대가를 2000 에 낸다" 가 서사가 아니라
// 규칙이 되는 자리다.
//
// 경로를 미리 정해 두는 이유는 그대로다 — 예보 카드가 없던 미래를 만드는 것이 아니라
// **이미 정해진 것을 앞당겨 보는 것**이어야 정보에 값이 생긴다.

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
    /**
     * 이 챕터를 시작한 자산. **무를 때 이것까지 되돌려야 한다** — 권하는 순간 고객이
     * 맡긴 돈만큼 같이 올라가 있기 때문이다(`entrust`). 안 되돌리면 무른 뒤에도 기준이
     * 올라간 채로 남아, 실제로는 안 받은 돈이 「내가 못 불린 것」으로 세어진다.
     */
    chapterStart: number;
}


/**
 * **프롤로그(1997)에 굴리고 있던 고객 돈.** 증권사 자리에서 이미 맡고 있던 것이다.
 *
 * ── 이 값은 이제 1998 로 넘어오지 않는다 ────────────────────
 * 예전에는 이 돈이 판 전체의 시작 자금이었다. 지금은 프롤로그가 끝날 때 회사와 함께
 * 없어진다(`chapters.ts` 의 `accountLost`) — 1998 은 **계좌 0원**으로 열리고, 굴릴 돈은
 * 고객이 새로 맡겨야 생긴다(`core/clients.ts` 의 `entrustAmount`). 그러니 아래의
 * 밸런스 셈은 **프롤로그의 규모**를 정하는 값으로만 남는다. 판 전체의 운용 규모를
 * 정하는 것은 이제 `ENTRUST_BASE` 와 에너지다.
 *
 * ── 왜 1천만이 아니라 2천5백만인가 ──────────────────────────
 * 이 값이 1천만이던 동안 **빚 완납은 도달할 수 없었다.** 규칙만 300판씩 굴려 재 본 값이다:
 *
 *   아무 근거 없이   에너지 0 으로 소진 100%          누적 보수 148만
 *   골라서 굴리면    빚 남음 91% · 자본잠식 9%        누적 보수 859만
 *   거의 완벽하게    빚 남음 100%                     누적 보수 1,206만
 *
 * 셋 다 빚 완납 **0%** 였다. 이유는 취향이 아니라 산수다. 보수는 맡은 돈에서 나온 수익에
 * 비례하는데(`advisoryFee`), 1천만짜리 판에서 나오는 보수를 다 합쳐도 3천만에 못 미친다.
 * 게다가 마지막 장(2000)은 국면이 처음부터 끝까지 하락이라 수익이 없고, 수익이 없으면
 * 보수도 0 이라 **빚이 15% 불어난 채로 판이 끝난다.** 실제로 갚을 수 있는 장은 1999
 * 하나뿐이었고, 그 한 장으로는 모자랐다.
 *
 * 고칠 수 있는 자리는 셋이었다 — 빚을 줄이거나, 이자를 낮추거나, 맡은 돈을 늘리거나.
 * **맡은 돈을 골랐다. 셋 중 이야기가 정해 두지 않은 유일한 값이라서다** — 「빚 3천만원」은
 * 이야기의 전제이고 이자는 그 시절의 사실인데, 명동 사무실에 얼마가 맡겨졌는지는
 * 아무도 말한 적이 없다. 2천5백만으로 올리면 이렇게 된다.
 *
 *   아무 근거 없이   소진 100% · 완납 0%      벌 자격을 못 얻으면 여전히 못 갚는다
 *   골라서 굴리면    완납 13%
 *   거의 완벽하게    완납 37%
 *
 * **이 값을 내리려면 `test/game-engine.test.ts` 의 「빚은 1999년까지 갚을 수 있어야
 * 한다」를 먼저 볼 것.** 그 셈이 여기서 막혔던 것을 붙잡는다.
 */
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

/** 에너지는 여기서 시작한다. 매 턴 저절로 줄기 때문에 가만히 있으면 못 버틴다. */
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
                // **이번 턴 것에는 이번 턴의 카드가 얹힌다.** 계획을 날것으로 내주면
                // 방어를 든 채 −8% 예보를 보고 겁을 먹는데 실제로는 −4% 가 온다.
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
