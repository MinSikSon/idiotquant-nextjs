import type { Color } from './pixels';

const WAVES = ['................', '..ww............', '.w..w...........', '................', '................', '..........ww....', '.........w..w...', '................'];
const DEEP: Color = [24, 25, 30];
const WAVE: Color = [52, 54, 62];

export const SEA_WIDTH = WAVES[0].length * 2;
export const SEA_HEIGHT = WAVES.length * 2;
export const seaColor = (x: number, y: number) => WAVES[y % SEA_HEIGHT >> 1][x % SEA_WIDTH >> 1] === 'w' && y % 2 === 0 ? WAVE : DEEP;
