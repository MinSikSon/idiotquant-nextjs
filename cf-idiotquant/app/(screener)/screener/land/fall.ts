import type { Picture } from './drawing';
import type { Point } from './grid';

export const FALL_MS = 1600;
const END = 1.15;
const LAG = .2;
const BEND = .18;
const LEAN = 8;
const WIDEST = 1.15;
const THINNEST = .4;
const EMBER = [255, 190, 90] as const;
const RING_COLOR = '#ffe2a0';
const RING_DOTS = 70;
const DOT = 3;

const limit = (value: number) => Math.max(0, Math.min(1, value));
const mix = (from: number, to: number, share: number) => from + (to - from) * share;

export const rowProgress = (time: number, row: number) => limit(time * (1 + LAG) - row * LAG);

export function fallPath(from: Point, to: Point) {
    const away = { x: to.x - from.x, y: to.y - from.y }, side = away.x < 0 ? -1 : 1;
    const pull = { x: from.x + away.x * .45 + away.y * BEND * side, y: from.y + away.y * .45 - away.x * BEND * side };
    return (progress: number): Point => {
        const share = progress * progress, rest = 1 - share;
        return { x: rest * rest * from.x + 2 * rest * share * pull.x + share * share * to.x, y: rest * rest * from.y + 2 * rest * share * pull.y + share * share * to.y };
    };
}

export function paintFall(brush: CanvasRenderingContext2D, { width, height, pixels }: Picture, from: Point, hole: Point & { size: number }, elapsed: number) {
    const time = elapsed / FALL_MS * END;
    brush.clearRect(0, 0, brush.canvas.width, brush.canvas.height);
    const path = fallPath(from, hole), dot = ({ x, y }: Point) => brush.fillRect(Math.round(x), Math.round(y), DOT, DOT);
    for (const { x, y, color, alpha = 255 } of pixels) {
        const progress = rowProgress(time, y / height), behind = rowProgress(time, (y + 1) / height);
        if (progress >= 1 || alpha < 100) continue;
        const at = path(progress), next = path(limit(progress + .02)), tail = path(behind), far = Math.hypot(next.x - at.x, next.y - at.y) || 1;
        const lean = limit(progress * LEAN), wide = (x - width / 2) * mix(WIDEST, THINNEST, progress), upright = (y - height / 2) * (1 - lean), heat = limit((progress - .6) * 1.6) * .6;
        const across = { x: wide * mix(1, (at.y - next.y) / far, lean), y: wide * mix(0, (next.x - at.x) / far, lean) + upright };
        brush.fillStyle = `rgb(${color.map((part, index) => Math.round(mix(part, EMBER[index], heat))).join()})`;
        const parts = Math.max(1, Math.ceil(Math.hypot(tail.x - at.x, tail.y - at.y) / 2));
        for (let part = 0; part < parts; part++) dot({ x: mix(at.x, tail.x, part / parts) + across.x, y: mix(at.y, tail.y, part / parts) + across.y });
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
