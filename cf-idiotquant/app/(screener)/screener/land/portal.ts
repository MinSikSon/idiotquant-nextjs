import type { Point } from './grid';
import { landMiddle, toMap } from './realm';
import type { Portal } from './worldRules';

const PIXEL = 4.4;
const RINGS = [[7.6, 9.8, '#1d2340'], [6.7, 8.9, '#d9e6ff'], [5.6, 7.8, '#4f8dff'], [4.2, 6.2, '#7fd4ff'], [2.4, 4, '#f2fdff']] as const;
const GLOW = { reach: 104, color: '120 190 255' };
const SPARKS = 6;
const STEPS = [.4, .52, .64];

export function drawPortal(paint: CanvasRenderingContext2D, { x, y }: Point, now: number) {
    const pulse = Math.sin(now / 520 + x);
    const light = paint.createRadialGradient(x, y, 4, x, y, GLOW.reach);
    light.addColorStop(0, `rgb(${GLOW.color} / ${.5 + pulse * .12})`);
    light.addColorStop(1, `rgb(${GLOW.color} / 0)`);
    paint.fillStyle = light;
    paint.fillRect(x - GLOW.reach, y - GLOW.reach, GLOW.reach * 2, GLOW.reach * 2);
    RINGS.forEach(([wide, tall, color], ring) => {
        const swell = ring > 2 ? pulse * .5 : 0;
        paint.fillStyle = color;
        for (let row = -Math.ceil(tall); row <= tall; row++) {
            const half = Math.round((wide + swell) * Math.sqrt(Math.max(0, 1 - (row / tall) ** 2)));
            if (half) paint.fillRect(x - half * PIXEL, y + row * PIXEL, half * 2 * PIXEL, PIXEL + .5);
        }
    });
    paint.fillStyle = '#e8f8ff';
    for (let spark = 0; spark < SPARKS; spark++) {
        const age = (now / 2200 + spark / SPARKS) % 1;
        paint.globalAlpha = Math.sin(age * Math.PI);
        paint.fillRect(x + Math.sin(spark * 2.4 + age * 2) * 40, y + 26 - age * 84, PIXEL, PIXEL);
    }
    paint.globalAlpha = 1;
}

export function drawPortals(paint: CanvasRenderingContext2D, portals: readonly Portal[], now: number) {
    for (const { land, at } of portals) {
        const from = landMiddle(land), { x, y } = toMap(at);
        STEPS.forEach((way, step) => {
            paint.globalAlpha = .55 + Math.sin(now / 260 - step * 1.1) * .4;
            paint.fillStyle = '#4f8dff';
            paint.fillRect(from.x + (x - from.x) * way - PIXEL * 1.5, from.y + (y - from.y) * way - PIXEL, PIXEL * 3, PIXEL * 2);
            paint.fillStyle = '#f2fdff';
            paint.fillRect(from.x + (x - from.x) * way - PIXEL / 2, from.y + (y - from.y) * way - PIXEL / 2, PIXEL, PIXEL);
        });
        paint.globalAlpha = 1;
        drawPortal(paint, { x, y }, now);
    }
}
