import { pixelsOf, type Picture } from './drawing';
import { fill, scatter, type Pixels } from './seasons';
import { swordRank } from './skills';
import { SWORD_DRAWINGS, SWORD_SIZE } from './swordDrawings';

export const SWORD_STAGE = 48;
export const FLASH_FRAMES = 8;

const GLOW_WIDTHS = [[0, 0, 0, 0], [1, 1, 2, 2], [1, 2, 2, 3], [2, 2, 3, 3], [3, 3, 3, 4]];
const GLOW_ALPHAS = [235, 150, 95, 60];
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const INSET = (SWORD_STAGE - SWORD_SIZE) / 2, CENTER = SWORD_STAGE / 2;
const RIGHT_TURN = Math.PI * 2;
const SPARKLES = [[39, 14], [14, 20], [33, 37], [27, 8]];
const GLINT_EVERY = 34, GLINT_SPEED = 2.7;
const FINE = 1, RARE = 2, EPIC = 3, LEGEND = 4;

function glowPixels(level: number, wider: number): Picture['pixels'] {
    const { rank, step, color } = swordRank(level), width = Math.min(GLOW_ALPHAS.length, GLOW_WIDTHS[rank][step - 1] + wider);
    if (!rank) return [];
    const shade = [1, 3, 5].map(at => parseInt(color.slice(at, at + 2), 16)) as [number, number, number];
    const reached = new Set(pixelsOf(SWORD_DRAWINGS[level - 1]).map(({ x, y }) => y * SWORD_SIZE + x));
    const glow: Picture['pixels'][number][] = [];
    let edge = [...reached];
    for (let distance = 1; distance <= width; distance++) {
        const next: number[] = [];
        for (const at of edge) for (const [dx, dy] of SIDES) {
            const x = at % SWORD_SIZE + dx, y = Math.floor(at / SWORD_SIZE) + dy, to = y * SWORD_SIZE + x;
            if (x < 0 || y < 0 || x >= SWORD_SIZE || y >= SWORD_SIZE || reached.has(to)) continue;
            reached.add(to);
            next.push(to);
            if (distance < width || width === 1 || (x + y) % 2 === 0) glow.push({ x, y, color: shade, alpha: GLOW_ALPHAS[distance - 1] });
        }
        edge = next;
    }
    return glow;
}

export const swordPicture = (level: number, wider = 0): Picture => ({ width: SWORD_SIZE, height: SWORD_SIZE, pixels: [...glowPixels(level, wider), ...pixelsOf(SWORD_DRAWINGS[level - 1])] });

const pictures = new Map<string, Picture>();
function known(level: number, wider: number) {
    const key = `${level}:${wider}`, picture = pictures.get(key) ?? swordPicture(level, wider);
    pictures.set(key, picture);
    return picture;
}

function dot(pixels: Pixels, color: string, x: number, y: number, alpha = 1) {
    pixels.globalAlpha = alpha;
    fill(pixels, color, x, y, 1, 1);
    pixels.globalAlpha = 1;
}

function drawRays(pixels: Pixels, step: number, time: number) {
    for (let y = 0; y < SWORD_STAGE; y++) for (let x = 0; x < SWORD_STAGE; x++) {
        const distance = Math.hypot(x - CENTER, y - CENTER), beam = ((Math.atan2(y - CENTER, x - CENTER) + time * .03) / Math.PI * 6 % 1 + 1) % 1;
        if (distance < 23 && beam < .42) dot(pixels, '#ffe890', x, y, (.8 - distance / 48) * (.8 + step * .05));
    }
}

function drawRing(pixels: Pixels, color: string, radius: number, spin: number, gap: number) {
    for (let degree = 0; degree < 360; degree += 2) {
        const angle = degree / 360 * RIGHT_TURN + spin;
        if (Math.floor(degree / 12) % gap) dot(pixels, color, CENTER + Math.cos(angle) * radius, CENTER + Math.sin(angle) * radius, .9);
    }
}

function drawEmbers(pixels: Pixels, color: string, rank: number, step: number, time: number) {
    const count = 1 + step * 2 + (rank - RARE) * 3;
    for (let index = 0; index < count; index++) {
        const life = 18 + Math.floor(scatter(index) * 14), age = time + Math.floor(scatter(index + 50) * life), born = Math.floor(age / life), lived = age % life;
        const x = 10 + scatter(index * 3 + born * 7) * 30 + Math.sin((lived + index) * .5), y = 40 - scatter(index * 5 + born * 3) * 24 - lived * .8, alpha = 1 - lived / life * .6;
        dot(pixels, lived % 4 < 2 ? '#ffffff' : color, x, y, alpha);
        if (rank === LEGEND && index % 2) dot(pixels, '#ff9020', x, y + 1, alpha * .8);
    }
}

function drawSparkles(pixels: Pixels, color: string, rank: number, step: number, time: number) {
    SPARKLES.slice(0, step + (rank >= EPIC ? 1 : 0)).forEach(([x, y], index) => {
        const age = (time + index * 7) % 24;
        if (age >= 12) return;
        dot(pixels, '#ffffff', x, y);
        for (let reach = 1; reach <= (rank > FINE && age > 3 && age < 9 ? 2 : 1); reach++) for (const [dx, dy] of SIDES) dot(pixels, color, x + dx * reach, y + dy * reach);
    });
}

function drawOrbs(pixels: Pixels, color: string, count: number, time: number) {
    for (let index = 0; index < count; index++) {
        const angle = time * .09 + index / count * RIGHT_TURN, x = Math.round(CENTER + Math.cos(angle) * 18), y = Math.round(CENTER + Math.sin(angle) * 11);
        fill(pixels, color, x, y, 2, 2);
        dot(pixels, '#ffffff', x, y);
    }
}

export function drawSword(pixels: Pixels, { level, time, flash }: { level: number; time: number; flash: number }) {
    const { rank, step, color } = swordRank(level), glint = time % GLINT_EVERY * GLINT_SPEED;
    pixels.clearRect(0, 0, SWORD_STAGE, SWORD_STAGE);
    if (rank === LEGEND) drawRays(pixels, step, time);
    if (rank >= EPIC) drawRing(pixels, rank === LEGEND ? '#fff0a0' : '#e0b0ff', 20, time * .04, 3);
    if (rank === LEGEND || rank === EPIC && step > 2) drawRing(pixels, color, 16.5, -time * .04, 2);
    for (const { x, y, color: [red, green, blue], alpha = 255 } of known(level, rank && time % 10 > 4 ? 1 : 0).pixels) dot(pixels, `rgb(${red} ${green} ${blue})`, x + INSET, y + INSET, alpha / 255);
    if (rank >= FINE) for (const { x, y } of pixelsOf(SWORD_DRAWINGS[level - 1])) {
        const past = x + SWORD_SIZE - 1 - y - glint;
        if (past > -.6 && past < (rank >= EPIC ? 2 : 1)) dot(pixels, '#ffffff', x + INSET, y + INSET, .8);
    }
    if (rank >= RARE) drawEmbers(pixels, color, rank, step, time);
    if (rank >= FINE) drawSparkles(pixels, color, rank, step, time);
    if (rank >= FINE && step === 4) drawOrbs(pixels, color, rank + 1, time);
    if (!flash) return;
    pixels.globalCompositeOperation = 'source-atop';
    pixels.globalAlpha = flash / FLASH_FRAMES;
    fill(pixels, '#ffffff', 0, 0, SWORD_STAGE, SWORD_STAGE);
    pixels.globalAlpha = 1;
    pixels.globalCompositeOperation = 'source-over';
}
