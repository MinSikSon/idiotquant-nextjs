import { buildingSprite } from './buildings';
import type { LandId, Point } from './grid';
import type { Color } from './pixels';

export const SCENE_WIDTH = 173;
export const SCENE_HEIGHT = 126;
const MIDDLE = Math.round(SCENE_WIDTH / 2);
const CASTLE_Y = 64;
const RISE = 34;
const SHADOW = [4, 8, 30];
const SHADE = .37;
const DUSK: Color = [1.02, .9, .86];

export const SCENE_SLOTS: readonly Point[] = [[-28, 92], [28, 92], [-60, 90], [60, 90], [-19, 121], [19, 121], [-46, 119], [46, 119], [-71, 121], [71, 121], [-45, 65], [45, 65], [-71, 60], [71, 60]]
    .map(([x, y]) => ({ x: MIDDLE + x, y }));

export function drawTown(image: { data: Uint8ClampedArray }, lands: readonly LandId[], risen: (index: number) => number) {
    image.data.fill(0);
    const dot = (x: number, y: number, color: readonly number[]) => {
        if (x >= 0 && y >= 0 && x < SCENE_WIDTH && y < SCENE_HEIGHT) image.data.set(color, (y * SCENE_WIDTH + x) * 4);
    };
    const shade = (x: number, y: number) => {
        const at = (y * SCENE_WIDTH + x) * 4, painted = image.data[at + 3] === 255;
        dot(x, y, painted ? SHADOW.map((value, channel) => image.data[at + channel] * (1 - SHADE) + value * SHADE) : [...SHADOW, SHADE * 255]);
    };
    const standing = [{ id: 'root' as LandId, x: MIDDLE, y: CASTLE_Y, height: 1 }, ...lands.map((id, index) => ({ id, ...SCENE_SLOTS[index], height: risen(index) }))];
    for (const { id, x, y, height } of standing.sort((a, b) => a.y - b.y)) {
        if (height === 0) continue;
        if (id !== 'root') for (let i = -15; i < 16; i++) for (let j = -2; j < 3; j++) if ((i / 15) ** 2 + (j / 2.6) ** 2 < 1) shade(x + i, y + j);
        const sunk = Math.round((1 - height) * RISE);
        for (const pixel of buildingSprite(id)) if (pixel.y + sunk <= 0) dot(x + pixel.x, y + pixel.y + sunk, [...pixel.color.map((value, channel) => value * DUSK[channel]), 255]);
    }
}
