import type { Point } from './grid';

type Light = Point & { size: number };

const COLORS = [[7, 8, 18], [13, 13, 32], [22, 18, 50], [38, 24, 70], [62, 32, 88], [96, 44, 98], [126, 58, 102], [156, 76, 108], [184, 98, 116]];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const GRID = 256;
const OCTAVES = 5;
const DIM = .22;

const grains = Float32Array.from({ length: GRID * GRID }, (_, spot) => {
    const value = Math.sin(spot % GRID * 127.1 + Math.floor(spot / GRID) * 311.7) * 43758.5453;
    return value - Math.floor(value);
});
const grain = (x: number, y: number) => grains[(y & GRID - 1) * GRID + (x & GRID - 1)];
const ease = (way: number) => way * way * (3 - 2 * way);
function cloud(x: number, y: number) {
    let sum = 0, weight = .5;
    for (let octave = 0; octave < OCTAVES; octave++) {
        const column = Math.floor(x), row = Math.floor(y), across = ease(x - column), down = ease(y - row);
        const above = grain(column, row) * (1 - across) + grain(column + 1, row) * across, below = grain(column, row + 1) * (1 - across) + grain(column + 1, row + 1) * across;
        sum += (above * (1 - down) + below * down) * weight;
        x *= 2.03; y *= 2.03; weight *= .5;
    }
    return sum;
}

export function paintNebula(image: ImageData, lights: readonly Light[]) {
    for (let y = 0; y < image.height; y++) for (let x = 0; x < image.width; x++) {
        const glow = lights.reduce((sum, light) => sum + .8 * Math.exp(-(((x - light.x) / light.size) ** 2 + ((y - light.y) / light.size * 1.2) ** 2) * 1.1), DIM);
        const warp = cloud(x / 70 + 5, y / 70), gas = Math.max(0, cloud(x / 58 + warp * 2.4, y / 46 + warp * 2) * 1.55 - .5) * glow, dither = (BAYER[y % 4 * 4 + x % 4] - 7.5) / 16;
        const color = COLORS[Math.max(0, Math.min(COLORS.length - 1, Math.floor(gas * COLORS.length + dither * .9)))], at = (y * image.width + x) * 4;
        image.data[at] = color[0]; image.data[at + 1] = color[1]; image.data[at + 2] = color[2]; image.data[at + 3] = 255;
    }
}
