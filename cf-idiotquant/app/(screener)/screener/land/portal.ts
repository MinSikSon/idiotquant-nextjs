import { landMiddle } from './realm';
import type { LandId } from './grid';

const PIXEL = 2.9;
const PLACE = { x: 32, y: 24 };
const RINGS = [[6.6, 9.6, '#1d2340'], [5.6, 8.6, '#d9e6ff'], [4.6, 7.6, '#4f8dff'], [3.4, 6, '#7fd4ff'], [1.9, 3.8, '#f2fdff']] as const;
const GLOW = { reach: 62, color: '120 190 255' };
const SPARKS = 4;

export function drawPortals(paint: CanvasRenderingContext2D, lands: readonly LandId[], now: number) {
    for (const land of lands) {
        const middle = landMiddle(land), x = middle.x + PLACE.x, y = middle.y + PLACE.y, pulse = Math.sin(now / 520 + middle.x);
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
            paint.fillRect(x + Math.sin(spark * 2.4 + age * 2) * 22, y + 16 - age * 54, PIXEL, PIXEL);
        }
        paint.globalAlpha = 1;
    }
}
