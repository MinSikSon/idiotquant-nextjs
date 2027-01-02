import type { Picture } from './drawing';
import { hex } from './pixels';

const SIZE = { width: 20, height: 34 };
const OUTER = { x: 1, y: 17, radius: 17 };
const INNER = { x: -4, y: 18, radius: 17 };
const EDGE = 2;
const [LIGHT, GOLD] = ['#fffad2', '#ffd65a'].map(hex);

export function slashPicture(): Picture {
    const pixels = Array.from({ length: SIZE.width * SIZE.height }, (_, index) => ({ x: index % SIZE.width, y: Math.floor(index / SIZE.width) })).flatMap(({ x, y }) => {
        const inside = OUTER.radius - Math.hypot(x - OUTER.x, y - OUTER.y);
        if (inside < 0 || Math.hypot(x - INNER.x, y - INNER.y) < INNER.radius) return [];
        return [{ x, y, color: inside < EDGE ? LIGHT : GOLD }];
    });
    return { ...SIZE, pixels };
}
