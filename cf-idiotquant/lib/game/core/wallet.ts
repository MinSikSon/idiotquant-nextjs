
export const WALLET_START = 0;

export const SALARY_LEFT = 500_000;

export const LIVING_COST = 20_000;

export const PARTTIME_PAY = 80_000;

export const PARTTIME_ENERGY = 4;

export const SHORTFALL_DEBT = 200_000;


export interface LivingResult {
    wallet: number;
    debt: number;
    paid: number;
    short: boolean;
}

export function payLiving(wallet: number, debt: number, cost: number = LIVING_COST): LivingResult {
    const paid = Math.min(Math.max(0, wallet), cost);
    const short = paid < cost;
    return {
        wallet: wallet - paid,
        debt: short ? debt + SHORTFALL_DEBT : debt,
        paid,
        short,
    };
}


export interface RepayResult {
    wallet: number;
    debt: number;
    paid: number;
}

export function repay(wallet: number, debt: number, amount: number): RepayResult {
    const paid = Math.max(0, Math.min(Math.floor(amount), Math.max(0, wallet), Math.max(0, debt)));
    return { wallet: wallet - paid, debt: debt - paid, paid };
}

export function repayable(wallet: number, debt: number): number {
    return Math.max(0, Math.min(Math.floor(wallet), Math.floor(debt)));
}


export function turnsAfloat(wallet: number, cost: number = LIVING_COST): number {
    if (cost <= 0) return Infinity;
    return Math.floor(Math.max(0, wallet) / cost);
}
