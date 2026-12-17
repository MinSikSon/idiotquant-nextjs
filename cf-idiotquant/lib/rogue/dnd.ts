
import { Rng } from "./rng";

export function abilityMod(score: number): number {
    return Math.floor((score - 10) / 2);
}

export function proficiency(level: number): number {
    return 2 + Math.floor((Math.max(1, level) - 1) / 4);
}

export type Luck = "normal" | "advantage" | "disadvantage";

export interface Attack {
    hit: boolean;
    rolls: number[];
    roll: number;
    total: number;
    crit: boolean;
    fumble: boolean;
    luck: Luck;
}

export function attackRoll(bonus: number, difficulty: number, rng: Rng, luck: Luck = "normal"): Attack {
    const rolls = [rng.rnd(20) + 1];
    if (luck !== "normal") rolls.push(rng.rnd(20) + 1);
    const roll =
        luck === "advantage"
            ? Math.max(...rolls)
            : luck === "disadvantage"
              ? Math.min(...rolls)
              : rolls[0];
    const fumble = roll === 1;
    const total = roll + bonus;
    const crit = !fumble && total >= 20;
    return { hit: crit || (!fumble && total >= difficulty), rolls, roll, total, crit, fumble, luck };
}

export function hitDifficulty(defenseBonus: number): number {
    return 11 + defenseBonus;
}

export function pierce(power: number, defense: number): number {
    return Math.max(0, power - defense);
}

export function damageRoll(
    dice: string,
    bonus: number,
    crit: boolean,
    rng: Rng,
): { rolled: number[]; total: number } {
    const rolled = [rng.rollDice(dice)];
    if (crit) rolled.push(rng.rollDice(dice));
    const sum = rolled.reduce((a, n) => a + n, 0);
    return { rolled, total: Math.max(0, sum + bonus) };
}

export function luckOf(advantages: boolean[], disadvantages: boolean[]): Luck {
    const up = advantages.some(Boolean);
    const down = disadvantages.some(Boolean);
    if (up === down) return "normal";
    return up ? "advantage" : "disadvantage";
}
