import { PORTRAIT } from './heroes';
import { drawing, drawLandscape, fill, type Pixels } from './seasons';

export const CAMP_WIDTH = 46, CAMP_HEIGHT = 24;

const INK = '#5a2a22', CREAM = '#fff0c8', EVENING = '#a88480', DUSK = '#d8b4a0', SHADOW = 'rgb(32 16 16 / 30%)';
const FLAMES = [['#dc4810', 9, 11], ['#fc8c1c', 7, 8], ['#fcd040', 4, 5], ['#fffca8', 2, 3]] as const;
const SNORES = [{ x: 52, y: -22, size: 1 }, { x: 60, y: -34, size: 2 }, { x: 72, y: -52, size: 3 }];
const SNORE_BEAT = .45, TENT_HEIGHT = 24;
const HEAD = 14, EYES = { rows: 10, left: 9, right: 13 }, SKIN = '#f4bc98', LASH = '#2a0e0c';

function drawEvening(pixels: Pixels, month: number, width: number, height: number, shade: string) {
    drawLandscape(pixels, month, width, height);
    pixels.save();
    pixels.globalCompositeOperation = 'multiply';
    fill(pixels, shade, 0, 0, width, height);
    pixels.restore();
}

function drawTent(pixels: Pixels, x: number, base: number) {
    for (let row = 0; row < TENT_HEIGHT; row++) {
        const half = Math.round(row * .8) + 1, door = Math.round((row - 7) * .42), y = base - TENT_HEIGHT + row;
        fill(pixels, INK, x - half - 1, y, half * 2 + 2, 1);
        fill(pixels, '#d8783c', x - half, y, half * 2, 1);
        fill(pixels, '#f0a850', x - half, y, Math.max(1, half * .7), 1);
        if (door > 0) fill(pixels, '#4a2420', x - door, y, door * 2, 1);
    }
    fill(pixels, INK, x - 20, base, 41, 1);
}

function drawFire(pixels: Pixels, x: number, base: number, flicker: number) {
    for (const [color, wide, tall] of FLAMES) for (let row = 0; row < tall; row++) {
        const width = Math.max(1, Math.round(wide * Math.sin((row + 1.5) / (tall + 1) * Math.PI * .62)));
        fill(pixels, color, x - width / 2 + (row < 3 ? flicker : 0), base - tall + row, width, 1);
    }
    fill(pixels, INK, x - 7, base - 1, 14, 3);
    fill(pixels, '#a85c20', x - 6, base - 1, 12, 1);
}

function drawSnore(pixels: Pixels, x: number, y: number, size: number) {
    for (const [offset, color] of [[1, INK], [0, CREAM]] as const) {
        const left = x + offset, top = y + offset;
        fill(pixels, color, left, top, 4 * size, size);
        for (let step = 0; step < 3; step++) fill(pixels, color, left + (2 - step) * size, top + (step + 1) * size, 2 * size, size);
        fill(pixels, color, left, top + 4 * size, 4 * size, size);
    }
}

function drawSleeper(pixels: Pixels, hero: HTMLImageElement, y: number, breath: number) {
    const above = hero.naturalHeight > PORTRAIT.height ? PORTRAIT.top : 0;
    fill(pixels, SHADOW, 27, y + 10, 50, 3);
    fill(pixels, INK, 27, y - 6, 15, 15);
    fill(pixels, CREAM, 28, y - 5, 13, 13);
    pixels.save();
    pixels.translate(31, y + 13);
    pixels.rotate(-Math.PI / 2);
    pixels.drawImage(hero, 0, 0, PORTRAIT.width, above + HEAD, 0, -above, PORTRAIT.width, above + HEAD);
    for (const eye of [EYES.left, EYES.right]) {
        fill(pixels, SKIN, eye, EYES.rows, 2, 1);
        fill(pixels, LASH, eye, EYES.rows + 1, 2, 1);
    }
    pixels.restore();
    fill(pixels, INK, 45, y - 9 - breath, 33, 21 + breath);
    fill(pixels, '#a82420', 46, y - 8 - breath, 31, 19 + breath);
    fill(pixels, '#c84838', 46, y - 8 - breath, 31, 3);
    fill(pixels, CREAM, 46, y - 8 - breath, 4, 19 + breath);
}

let evening: { key: string; picture: HTMLCanvasElement } | undefined;

export function drawSleep(pixels: Pixels, hero: HTMLImageElement, month: number, elapsed: number) {
    const { width, height } = pixels.canvas, ground = Math.round(height * .72), key = `${month}:${width}:${height}`;
    if (evening?.key !== key) evening = { key, picture: drawing(width, height, copy => {
        drawEvening(copy, month, width, height, EVENING);
        drawTent(copy, 27, ground + 8);
    }) };
    pixels.imageSmoothingEnabled = false;
    pixels.drawImage(evening.picture, 0, 0);
    drawFire(pixels, 94, ground + 24, Math.floor(elapsed * 7) % 2);
    drawSleeper(pixels, hero, ground + 21, Math.floor(elapsed * 1.6) % 2);
    SNORES.slice(0, Math.floor(elapsed / SNORE_BEAT)).forEach(({ x, y, size }) => drawSnore(pixels, x, ground + 21 + y, size));
}

export function drawCamp(pixels: Pixels, month: number) {
    drawEvening(pixels, month, CAMP_WIDTH, CAMP_HEIGHT, DUSK);
    drawTent(pixels, 17, CAMP_HEIGHT - 1);
    drawFire(pixels, CAMP_WIDTH - 8, CAMP_HEIGHT - 2, 0);
}
