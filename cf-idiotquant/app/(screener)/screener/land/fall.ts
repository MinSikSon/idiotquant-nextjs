import type { Picture } from './drawing';
import type { Point } from './grid';

export const FALL_MS = 1600;
const END = 1.15;
const ROW_LAG = .18;
const LOOSE_LAG = .08;
const FLIGHT = 1 - ROW_LAG - LOOSE_LAG;
const ARRIVAL = .48;
const SWIRL = Math.PI * 3.4;
const ORBIT = .55;
const FLAT = .46;
const BEND = .18;
const SCATTER = 26;
const EMBER = [255, 190, 90] as const;
const RING_COLOR = '#ffe2a0';
const RING_DOTS = 70;
const DOT = 3;
const BIG_DOT = 4;

export type Hole = Point & { size: number };

const limit = (value: number) => Math.max(0, Math.min(1, value));
const mix = (from: number, to: number, share: number) => from + (to - from) * share;

const chance = (seed: number) => { const value = Math.sin(seed * 127.1) * 43758.5; return value - Math.floor(value); };

const grainProgress = (time: number, row: number, loose: number) => limit((time - row * ROW_LAG - loose * LOOSE_LAG) / FLIGHT);

export function fallPath(from: Point, hole: Hole) {
    const first = Math.atan2((from.y - hole.y) / FLAT, from.x - hole.x);
    const orbit = (share: number): Point => {
        const angle = first - share * SWIRL, radius = hole.size * ORBIT * (1 - share) ** .8;
        return { x: hole.x + Math.cos(angle) * radius, y: hole.y + Math.sin(angle) * radius * FLAT };
    };
    const edge = orbit(0), away = { x: edge.x - from.x, y: edge.y - from.y }, side = away.x < 0 ? -1 : 1;
    const pull = { x: from.x + away.x * .5 + away.y * BEND * side, y: from.y + away.y * .5 - away.x * BEND * side };
    return (progress: number): Point => {
        if (progress >= ARRIVAL) return orbit((progress - ARRIVAL) / (1 - ARRIVAL));
        const share = (progress / ARRIVAL) ** 1.6, rest = 1 - share;
        return { x: rest * rest * from.x + 2 * rest * share * pull.x + share * share * edge.x, y: rest * rest * from.y + 2 * rest * share * pull.y + share * share * edge.y };
    };
}

export function paintFall(brush: CanvasRenderingContext2D, { width, height, pixels }: Picture, from: Point, hole: Hole, elapsed: number) {
    const time = elapsed / FALL_MS * END;
    brush.clearRect(0, 0, brush.canvas.width, brush.canvas.height);
    const path = fallPath(from, hole), dot = ({ x, y }: Point, size = DOT) => brush.fillRect(Math.round(x), Math.round(y), size, size);
    for (const { x, y, color, alpha = 255 } of pixels) {
        if (alpha < 100) continue;
        const seed = y * width + x, progress = grainProgress(time, y / height, chance(seed));
        if (progress >= 1) continue;
        const at = path(progress), loose = Math.sin(Math.PI * progress) * SCATTER, kept = limit(1 - progress * 1.3), heat = progress ** 2 * .7;
        brush.fillStyle = `rgb(${color.map((part, index) => Math.round(mix(part, EMBER[index], heat))).join()})`;
        dot({ x: at.x + (x - width / 2) * kept + (chance(seed + 9) - .5) * loose, y: at.y + (y - height / 2) * kept + (chance(seed + 77) - .5) * loose }, chance(seed + 3) > .6 ? BIG_DOT : DOT);
    }
    const ring = (time - 1) / (END - 1);
    if (ring <= 0) return;
    brush.globalAlpha = limit(1 - ring);
    brush.fillStyle = RING_COLOR;
    for (let spot = 0; spot < RING_DOTS; spot++) {
        const angle = spot / RING_DOTS * Math.PI * 2, radius = hole.size * mix(.08, .5, ring);
        dot({ x: hole.x + Math.cos(angle) * radius, y: hole.y + Math.sin(angle) * radius * .5 });
    }
    brush.globalAlpha = 1;
}
