import { pixelsOf, type Picture } from './drawing';
import { drawGlowing, EPIC, glowing, type Glowing, type Moment } from './glow';
import type { Pixels } from './seasons';
import { swordRank, SWORD_STEPS } from './skills';
import { SWORD_DRAWINGS, SWORD_SIZE } from './swordDrawings';

const GLOW_WIDTHS = [[0, 0, 0, 0], [1, 1, 2, 2], [1, 2, 2, 3], [2, 2, 3, 3], [3, 3, 3, 4]];
const RARE = 2;

export function swordPicture(level: number, wider = 0): Picture {
    const grade = swordRank(level);
    return glowing({ width: SWORD_SIZE, height: SWORD_SIZE, pixels: pixelsOf(SWORD_DRAWINGS[level - 1]) }, grade, GLOW_WIDTHS[grade.rank][grade.step - 1] + wider);
}

const swords = new Map<number, Glowing>();
function glowingSword(level: number): Glowing {
    const { rank, step, color } = swordRank(level);
    const sword = swords.get(level) ?? {
        picture: swordPicture(level), wider: swordPicture(level, 1), rank, color,
        rays: .8 + step * .05, rings: rank < EPIC ? 0 : rank > EPIC || step > 2 ? 2 : 1,
        embers: 1 + step * 2 + (rank - RARE) * 3, sparkles: step + (rank >= EPIC ? 1 : 0), orbs: rank && step === SWORD_STEPS ? rank + 1 : 0,
    };
    swords.set(level, sword);
    return sword;
}

export const drawSword = (pixels: Pixels, level: number, moment: Moment) => drawGlowing(pixels, glowingSword(level), moment);
