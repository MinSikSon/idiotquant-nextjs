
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
