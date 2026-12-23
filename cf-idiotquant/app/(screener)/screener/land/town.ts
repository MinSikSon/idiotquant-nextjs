import { buildingSprite, landFamily } from './buildings';
import type { LandId, Point } from './grid';
import { hash, scale, type Color } from './pixels';

export const SCENE_WIDTH = 173;
export const SCENE_HEIGHT = 126;
const MIDDLE = Math.round(SCENE_WIDTH / 2);
const CASTLE_Y = 64;
const RISE = 34;
const HORIZON = 48;

export const SCENE_SLOTS: readonly Point[] = [[-28, 92], [28, 92], [-60, 90], [60, 90], [-20, 121], [20, 121], [-47, 119], [47, 119], [-70, 121], [70, 121], [-46, 63], [46, 63], [-69, 61], [69, 61]]
    .map(([x, y]) => ({ x: MIDDLE + x, y }));

export function townGround() {
    const data = new Uint8ClampedArray(SCENE_WIDTH * SCENE_HEIGHT * 4);
    const put = (px: number, py: number, color: Color) => {
        const x = Math.trunc(px), y = Math.trunc(py);
        if (x >= 0 && y >= 0 && x < SCENE_WIDTH && y < SCENE_HEIGHT) data.set([color[0], color[1], color[2], 255], (y * SCENE_WIDTH + x) * 4);
    };
    for (let y = 0; y < SCENE_HEIGHT; y++) for (let x = 0; x < SCENE_WIDTH; x++) {
        const peak = 34 - Math.abs((x + 18) % 58 - 29) * .75 - Math.abs((x + 7) % 23 - 11) * .35, hill = HORIZON + Math.sin(x / 19) * 3, grain = hash(x, y, 3);
        if (y < 60 - peak && y < hill) {
            const band = Math.floor((y + (grain > .5 ? 3 : 0)) / 9);
            put(x, y, [70 + band * 18, 128 + band * 14, 206 + band * 5]);
        } else if (y < hill) put(x, y, scale(y < 66 - peak ? [226, 232, 240] : [112, 116, 138], ((x + 18) % 58 < 29 ? 1.05 : .72) + (grain - .5) * .16));
        else put(x, y, scale(grain < .25 ? [31, 122, 36] : grain < .9 ? [42, 140, 44] : [74, 168, 62], .86 + (y - HORIZON) / 330));
    }
    for (let y = 62; y < SCENE_HEIGHT; y++) {
        const center = SCENE_WIDTH / 2 + Math.sin((y - 62) / 13) * 3, half = 3 + (y - 62) / 15;
        for (let x = -half; x <= half; x++) put(center + x, y, scale([185, 130, 80], (Math.abs(x) > half - 1.4 ? .6 : 1) + (hash(Math.trunc(x), y, 5) - .5) * .25));
    }
    return data;
}

export function drawTown(image: { data: Uint8ClampedArray }, ground: Uint8ClampedArray, lands: readonly LandId[], risen: (index: number) => number) {
    image.data.set(ground);
    const dot = (x: number, y: number, color: Color) => {
        if (x >= 0 && y >= 0 && x < SCENE_WIDTH && y < SCENE_HEIGHT) image.data.set(color, (y * SCENE_WIDTH + x) * 4);
    };
    const standing = [{ id: 'root' as LandId, x: MIDDLE, y: CASTLE_Y, height: 1 }, ...lands.map((id, index) => ({ id, ...SCENE_SLOTS[index], height: risen(index) }))];
    for (const { id, x, y, height } of standing.sort((a, b) => a.y - b.y)) {
        if (height === 0) continue;
        if (id !== 'root') for (let i = -15; i < 16; i++) for (let j = -2; j < 3; j++) if ((i / 15) ** 2 + (j / 2.6) ** 2 < 1) dot(x + i, y + j, [24, 84, 30]);
        const sunk = Math.round((1 - height) * RISE);
        for (const pixel of buildingSprite(landFamily(id))) if (pixel.y + sunk <= 0) dot(x + pixel.x, y + pixel.y + sunk, pixel.color);
    }
}
