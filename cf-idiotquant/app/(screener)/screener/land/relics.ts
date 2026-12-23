import type { CollectionStrategy } from '../discovery';
import { iconPicture, type Picture } from './drawing';
import { hex, outlined, shade, type Color, type SpritePixel } from './pixels';
import { RELIC_DRAWINGS } from './relicDrawings';

type Corners = readonly (readonly [number, number])[];

const OUTLINE: Color = [22, 13, 12];
const GOLD = '#f2b61c', WOOD = '#8a5226';
const step = (value: number) => Math.round(value * 5) / 5;

function brush(width: number, height = width) {
    const pixels = new Map<string, SpritePixel>();
    const dot = (px: number, py: number, color: Color) => {
        const x = Math.floor(px), y = Math.floor(py);
        if (x > 0 && y > 0 && x < width - 1 && y < height - 1) pixels.set(`${x},${y}`, { x, y, color });
    };
    return {
        ring(cx: number, cy: number, radius: number, thick: number, color: string) {
            for (let y = -radius; y <= radius; y++) for (let x = -radius; x <= radius; x++) {
                const reach = Math.hypot(x, y);
                if (reach <= radius + .2 && reach > radius - thick) dot(cx + x, cy + y, shade(hex(color), step((-x - y) / radius * .3 + (reach > radius - thick / 2 ? .1 : -.12))));
            }
        },
        fill(corners: Corners, color: string, light = .4) {
            const xs = corners.map(corner => corner[0]), ys = corners.map(corner => corner[1]);
            const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
            for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) {
                const inside = corners.reduce((odd, [ax, ay], index) => {
                    const [bx, by] = corners[(index || corners.length) - 1];
                    return (ay > y + .01) !== (by > y + .01) && x < (bx - ax) * (y + .01 - ay) / (by - ay) + ax + .5 ? !odd : odd;
                }, false);
                if (inside) dot(x, y, shade(hex(color), step(light * (1 - ((x - left) / (right - left || 1) * 1.3 + (y - top) / (bottom - top || 1) * .7)))));
            }
        },
        gem(x: number, y: number, radius: number, color: string) {
            for (let j = -radius; j <= radius; j++) for (let i = -radius; i <= radius; i++) {
                if (Math.abs(i) + Math.abs(j) <= radius) dot(x + i, y + j, shade(hex(color), i + j < -radius / 2 ? .65 : i + j < 0 ? .2 : i + j > radius / 2 ? -.45 : -.15));
            }
        },
        done: (): Picture => ({ width, height, pixels: outlined(pixels, OUTLINE) }),
    };
}

export const relicPicture = (id: CollectionStrategy) => iconPicture(RELIC_DRAWINGS[id]);

export function bagPicture(): Picture {
    const b = brush(22);
    b.ring(11, 5, 4, 2, WOOD); b.fill([[4, 6], [18, 6], [20, 11], [20, 20], [2, 20], [2, 11]], '#b06c30', .5);
    b.fill([[3, 7], [19, 7], [19, 12], [11, 14], [3, 12]], '#8a4e1e', .3); b.gem(11, 13, 2, GOLD);
    return b.done();
}
