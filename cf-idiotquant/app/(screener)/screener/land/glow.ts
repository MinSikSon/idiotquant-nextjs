import type { Picture } from './drawing';
import { fill, scatter, type Pixels } from './seasons';

export const STAGE = 48;
export const FLASH_FRAMES = 8;
export const EPIC = 3;

export type Grade = { rank: number; color: string };
export type Glowing = { picture: Picture; wider: Picture } & Grade & { rays: number; rings: number; embers: number; sparkles: number; orbs: number };
export type Moment = { time: number; flash: number };
type Mark = { front: boolean; draw: (pixels: Pixels, time: number) => void };

const GLOW_ALPHAS = [235, 150, 95, 60];
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const CENTER = STAGE / 2;
const FULL_TURN = Math.PI * 2;
const SPARKLES = [[39, 14], [14, 20], [33, 37], [27, 8]];
const GLINT_EVERY = 34, GLINT_SPEED = 2.7;
const FINE = 1, RARE = 2, LEGEND = 4;

export function glowing({ width: size, height, detail = 1, pixels }: Picture, { rank, color }: Grade, reach: number): Picture {
    const width = rank ? Math.min(GLOW_ALPHAS.length, reach) * detail : 0;
    const shade = [1, 3, 5].map(at => parseInt(color.slice(at, at + 2), 16)) as [number, number, number];
    const reached = new Set(pixels.map(({ x, y }) => y * size + x));
    const glow: Picture['pixels'][number][] = [];
    let edge = [...reached];
    for (let distance = 1; distance <= width; distance++) {
        const next: number[] = [];
        for (const at of edge) for (const [dx, dy] of SIDES) {
            const x = at % size + dx, y = Math.floor(at / size) + dy, to = y * size + x;
            if (x < 0 || y < 0 || x >= size || y >= height || reached.has(to)) continue;
            reached.add(to);
            next.push(to);
            if (distance < width || width === detail || (x + y) % 2 === 0) glow.push({ x, y, color: shade, alpha: GLOW_ALPHAS[Math.ceil(distance / detail) - 1] });
        }
        edge = next;
    }
    return { width: size, height, detail, pixels: [...glow, ...pixels] };
}

export function dot(pixels: Pixels, color: string, x: number, y: number, alpha = 1) {
    pixels.globalAlpha = alpha;
    fill(pixels, color, x, y, 1, 1);
    pixels.globalAlpha = 1;
}

function drawRays(pixels: Pixels, brightness: number, time: number) {
    for (let y = 0; y < STAGE; y++) for (let x = 0; x < STAGE; x++) {
        const distance = Math.hypot(x - CENTER, y - CENTER), beam = ((Math.atan2(y - CENTER, x - CENTER) + time * .03) / Math.PI * 6 % 1 + 1) % 1;
        if (distance < 23 && beam < .42) dot(pixels, '#ffe890', x, y, (.8 - distance / 48) * brightness);
    }
}

function drawRing(pixels: Pixels, color: string, radius: number, spin: number, gap: number) {
    for (let degree = 0; degree < 360; degree += 2) {
        const angle = degree / 360 * FULL_TURN + spin;
        if (Math.floor(degree / 12) % gap) dot(pixels, color, CENTER + Math.cos(angle) * radius, CENTER + Math.sin(angle) * radius, .9);
    }
}

function drawEmbers(pixels: Pixels, color: string, rank: number, count: number, time: number) {
    for (let index = 0; index < count; index++) {
        const life = 18 + Math.floor(scatter(index) * 14), age = time + Math.floor(scatter(index + 50) * life), born = Math.floor(age / life), lived = age % life;
        const x = 10 + scatter(index * 3 + born * 7) * 30 + Math.sin((lived + index) * .5), y = 40 - scatter(index * 5 + born * 3) * 24 - lived * .8, alpha = 1 - lived / life * .6;
        dot(pixels, lived % 4 < 2 ? '#ffffff' : color, x, y, alpha);
        if (rank === LEGEND && index % 2) dot(pixels, '#ff9020', x, y + 1, alpha * .8);
    }
}

function drawSparkles(pixels: Pixels, color: string, rank: number, count: number, time: number) {
    SPARKLES.slice(0, count).forEach(([x, y], index) => {
        const age = (time + index * 7) % 24;
        if (age >= 12) return;
        dot(pixels, '#ffffff', x, y);
        for (let reach = 1; reach <= (rank > FINE && age > 3 && age < 9 ? 2 : 1); reach++) for (const [dx, dy] of SIDES) dot(pixels, color, x + dx * reach, y + dy * reach);
    });
}

function drawOrbs(pixels: Pixels, color: string, count: number, time: number) {
    for (let index = 0; index < count; index++) {
        const angle = time * .09 + index / count * FULL_TURN, x = Math.round(CENTER + Math.cos(angle) * 18), y = Math.round(CENTER + Math.sin(angle) * 11);
        fill(pixels, color, x, y, 2, 2);
        dot(pixels, '#ffffff', x, y);
    }
}

export function drawGlowing(pixels: Pixels, { picture, wider, rank, color, rays, rings, embers, sparkles, orbs }: Glowing, { time, flash }: Moment, mark?: Mark) {
    const shown = rank && time % 10 > 4 ? wider : picture, { detail = 1 } = picture, inset = (STAGE - picture.width / detail) / 2, glint = time % GLINT_EVERY * GLINT_SPEED;
    pixels.clearRect(0, 0, STAGE, STAGE);
    if (rank === LEGEND) drawRays(pixels, rays, time);
    if (rings) drawRing(pixels, rank === LEGEND ? '#fff0a0' : '#e0b0ff', 20, time * .04, 3);
    if (rings > 1) drawRing(pixels, color, 16.5, -time * .04, 2);
    if (mark && !mark.front) mark.draw(pixels, time);
    for (const { x, y, color: [red, green, blue], alpha = 255 } of shown.pixels) {
        pixels.globalAlpha = alpha / 255;
        pixels.fillStyle = `rgb(${red} ${green} ${blue})`;
        pixels.fillRect(x / detail + inset, y / detail + inset, 1 / detail, 1 / detail);
    }
    pixels.globalAlpha = 1;
    if (rank >= FINE) for (const { x, y, alpha } of picture.pixels) {
        const past = (x + picture.width - 1 - y) / detail - glint;
        if (alpha === undefined && past > -.6 && past < (rank >= EPIC ? 2 : 1)) {
            pixels.globalAlpha = .8;
            pixels.fillStyle = '#ffffff';
            pixels.fillRect(x / detail + inset, y / detail + inset, 1 / detail, 1 / detail);
            pixels.globalAlpha = 1;
        }
    }
    if (mark?.front) mark.draw(pixels, time);
    if (rank >= RARE) drawEmbers(pixels, color, rank, embers, time);
    if (rank >= FINE) drawSparkles(pixels, color, rank, sparkles, time);
    if (orbs) drawOrbs(pixels, color, orbs, time);
    if (!flash) return;
    pixels.globalCompositeOperation = 'source-atop';
    pixels.globalAlpha = flash / FLASH_FRAMES;
    fill(pixels, '#ffffff', 0, 0, STAGE, STAGE);
    pixels.globalAlpha = 1;
    pixels.globalCompositeOperation = 'source-over';
}
