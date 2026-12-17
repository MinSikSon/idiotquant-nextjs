
import type { StrategyCard, TurnBuff } from "./types";
import { NO_BUFF } from "./types";
import { SITUATION_BY_ID, countsAsThesis, type Situation } from "./situations";

export const HAND_SIZE = 3;
export const LOADOUT_SIZE = 6;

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

export interface DeckState {
    draw: number;
    discard: number;
    total: number;
    curses: number;
}

function toCard(s: Situation, uid: string): StrategyCard {
    return {
        uid, id: s.id, name: s.name, lane: s.lane,
        shortDescription: s.short,
        effectDescription: s.effect,
        when: s.when,
        scene: s.scene,
        isThesis: countsAsThesis(s),
        isUsed: false,
    };
}

export class DeckManager {
    private readonly loadout: string[];
    private draw: string[] = [];
    private discard: string[] = [];
    private hand: StrategyCard[] = [];
    private rand: () => number;
    private uidSeq = 0;

    private played: Situation[] = [];
    private peekLeft = 0;
    private stopLeft = 0;
    private feeFreeLeft = 0;

    constructor(seed: number, loadout: readonly string[]) {
        this.rand = mulberry32(seed >>> 0);
        this.loadout = loadout.filter(id => SITUATION_BY_ID[id]).slice(0, LOADOUT_SIZE);
        this.reshuffle();
    }

    private reshuffle(): void {
        this.draw = [...this.loadout];
        for (let i = this.draw.length - 1; i > 0; i--) {
            const j = Math.floor(this.rand() * (i + 1));
            [this.draw[i], this.draw[j]] = [this.draw[j]!, this.draw[i]!];
        }
        this.discard = [];
    }

    dealHand(): StrategyCard[] {
        this.hand = [];
        for (let i = 0; i < HAND_SIZE; i++) {
            if (this.draw.length === 0) {
                if (this.discard.length === 0) break;
                this.draw = this.discard;
                this.discard = [];
                for (let k = this.draw.length - 1; k > 0; k--) {
                    const j = Math.floor(this.rand() * (k + 1));
                    [this.draw[k], this.draw[j]] = [this.draw[j]!, this.draw[k]!];
                }
            }
            const id = this.draw.pop();
            if (!id) break;
            const s = SITUATION_BY_ID[id];
            if (!s) continue;
            this.hand.push(toCard(s, `c${this.uidSeq++}`));
        }
        return this.hand;
    }

    get currentHand(): readonly StrategyCard[] { return this.hand; }

    playCard(uid: string): boolean {
        const card = this.hand.find(c => c.uid === uid);
        if (!card || card.isUsed) return false;
        const s = SITUATION_BY_ID[card.id];
        if (!s) return false;
        card.isUsed = true;
        this.played.push(s);
        return true;
    }

    buildBuff(): TurnBuff {
        let b: TurnBuff = { ...NO_BUFF };
        for (const s of this.played) b = s.apply(b);

        if (this.peekLeft > 0) b.peekTurns = Math.max(b.peekTurns, 1);
        if (this.stopLeft > 0 && b.stopLoss === 0) b.stopLoss = 0.08;
        if (this.feeFreeLeft > 0) b.feeMult = 0;

        const thesis = this.played.find(s => countsAsThesis(s));
        b.thesis = b.noThesis ? null : (thesis?.name ?? null);
        return b;
    }

    consumeTurn(buff: TurnBuff): void {
        for (const c of this.hand) if (c.isUsed) this.discard.push(c.id);
        this.hand = [];
        this.played = [];

        this.peekLeft = Math.max(0, buff.peekTurns > 0 ? Math.max(this.peekLeft, 1) - 1 : this.peekLeft - 1);
        this.stopLeft = Math.max(0, buff.stopLossTurns > 0 ? buff.stopLossTurns - 1 : this.stopLeft - 1);
        this.feeFreeLeft = Math.max(0, buff.feeFreeTurns > 0 ? buff.feeFreeTurns - 1 : this.feeFreeLeft - 1);
    }

    get state(): DeckState {
        const all = [...this.draw, ...this.discard, ...this.hand.map(c => c.id)];
        return {
            draw: this.draw.length,
            discard: this.discard.length,
            total: this.loadout.length,
            curses: all.filter(id => SITUATION_BY_ID[id]?.lane === "curse").length,
        };
    }

    isIdle(card: StrategyCard, p: { holdings: number; cash: number }): boolean {
        if (card.id === "stoploss" || card.id === "burned" || card.id === "explained") return p.holdings === 0;
        if (card.lane === "act" && card.id !== "spread") return p.cash <= 0;
        return false;
    }
}
