/**
 * 주사위 체계 — **규칙만, 이 게임을 모른 채.**
 *
 * ```
 *   때리는 쪽 = d20 + 숙련 + 능력 보정 + 손질
 *   피하는 쪽 = d20 + 숙련
 *   맞았다    = 때리는 쪽 > 피하는 쪽            ← 둘 다 굴린다(대결 굴림)
 *   공격력    = 무기 주사위 + 능력 보정 + 손질
 *   피해      = 공격력 − 상대의 방어력           ← 0 밑은 0, 완전히 막힌다
 * ```
 *
 * **한때 D&D 5판이었다.** 거기서는 막는 쪽이 안 굴리고 방어도가 넘어야 할 고정된
 * 문턱이었으며, 피해는 주사위가 통째로 들어갔다. 지금도 갑옷은 **피해를 깎는** 체계다.
 * 명중은 D&D처럼 때리는 쪽만 d20을 굴려 고정 난이도를 넘는다. 난이도는 예전 수비 굴림의
 * 평균(11)에 수비 보정을 더한 값이라, 주사위 하나를 없애도 기존 전투 감각이 급격히 흔들리지
 * 않는다.
 *
 * 이 파일이 따로 있는 이유는 **`hero` 와 `combat` 이 둘 다 쓰기 때문**이다. 한쪽에
 * 두면 둘이 서로를 불러 고리가 생긴다. 여기에는 이 게임의 값이 하나도 없다 —
 * 능력치도 몬스터도 모르고, 숫자를 받아 숫자를 낸다.
 */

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

/**
 * 들어가는 피해 — **공격력에서 방어력을 뺀다. 0 밑은 0 이다.**
 *
 * 맞아도 갑옷이 두꺼우면 아무 일이 없다. 그것이 이 체계에서 갑옷이 갖는 값이고, 동시에
 * **깊은 층에서 내 칼이 안 통하면 상대를 영영 못 죽인다**는 뜻이기도 하다 — 사다리를
 * 올라갈 이유가 거기서 나온다.
 */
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
