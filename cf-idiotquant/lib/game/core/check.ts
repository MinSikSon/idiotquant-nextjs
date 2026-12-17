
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

/**
 * 한 번 굴린다.
 *
 * @param rand 0 이상 1 미만을 내는 함수. **엔진의 시드 난수를 넘기지 말 것** —
 *   시장 뼈대는 회차를 넘어 같아야 하는데(`chronicle`), 판정이 그 난수를 먹으면
 *   굴린 횟수만큼 시장이 어긋난다. 설득은 판마다 달라도 되는 것이다.
 */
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

/**
 * 이 문턱을 넘을 확률(0~1). **화면이 이 값을 적는다** — 「7+ · 58%」.
 *
 * 확률을 보여 주는 이유: 주사위를 굴리게 하면서 승산을 숨기면 그건 도박이지 결정이
 * 아니다. 이 게임은 근거를 대는 쪽이 이기는 게임이고, 그러려면 **근거가 승산을
 * 얼마나 바꾸는지가 누르기 전에** 보여야 한다.
 */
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
