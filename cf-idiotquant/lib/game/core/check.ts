
import { gameT } from "../i18n";

const FACES = 6;
export const DICE = 2;

export const MIN_ROLL = DICE;
export const MAX_ROLL = DICE * FACES;

export interface Check {
    dice: number[];
    total: number;
    need: number;
    ok: boolean;
    hadThesis: boolean;
}

export function roll(need: number, hadThesis: boolean, rand: () => number = Math.random): Check {
    const dice: number[] = [];
    for (let i = 0; i < DICE; i++) dice.push(1 + Math.floor(rand() * FACES));
    const total = dice.reduce((a, n) => a + n, 0);
    return { dice, total, need, ok: total >= need, hadThesis };
}


function ways(n: number): number {
    let count = 0;
    for (let a = 1; a <= FACES; a++) {
        for (let b = 1; b <= FACES; b++) if (a + b === n) count++;
    }
    return count;
}

const TOTAL_WAYS = FACES ** DICE;

export function odds(need: number): number {
    if (need <= MIN_ROLL) return 1;
    if (need > MAX_ROLL) return 0;
    let count = 0;
    for (let n = need; n <= MAX_ROLL; n++) count += ways(n);
    return count / TOTAL_WAYS;
}

export function oddsPct(need: number): number {
    return Math.round(odds(need) * 100);
}


export function diceSay(c: Check): string {
    return `${c.dice.join("+")} = ${c.total}`;
}

export function checkSay(c: Check, who: string): string {
    return gameT("game")(c.ok ? "check.accepted" : "check.refused", { who, dice: diceSay(c), need: c.need });
}
