import type { CollectionStrategy } from '../discovery';
import { hex, outlined, randomFrom, shade, type Color, type Sprite, type SpritePixel } from './pixels';

type Corners = readonly (readonly [number, number])[];
export type Picture = { width: number; height: number; pixels: Sprite };

const OUTLINE: Color = [22, 13, 12];
const GOLD = '#f2b61c', STEEL = '#b9c0cc', WOOD = '#8a5226', RED = '#c62f2b', BLUE = '#3558c9', SILVER = '#eef1f7', GREEN = '#2f9a47', VIOLET = '#8a3fc0', WHITE = '#ffffff';
const step = (value: number) => Math.round(value * 5) / 5;

function brush(width: number, height = width) {
    const pixels = new Map<string, SpritePixel>();
    const dot = (px: number, py: number, color: Color) => {
        const x = Math.floor(px), y = Math.floor(py);
        if (x > 0 && y > 0 && x < width - 1 && y < height - 1) pixels.set(`${x},${y}`, { x, y, color });
    };
    return {
        dot: (x: number, y: number, color: string, light = 0) => dot(x, y, shade(hex(color), light)),
        disc(cx: number, cy: number, rx: number, ry: number, color: string, relief = 1) {
            for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
                if ((x / (rx + .3)) ** 2 + (y / (ry + .3)) ** 2 <= 1) dot(cx + x, cy + y, shade(hex(color), step((-(x / rx) * .32 - (y / ry) * .4 + .04) * relief * (x + y > 0 ? 1.15 : .8))));
            }
        },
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
        line(x0: number, y0: number, x1: number, y1: number, width: number, color: string) {
            const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2), nx = -(y1 - y0) / steps * 2, ny = (x1 - x0) / steps * 2;
            for (let i = 0; i <= steps; i++) for (let k = 0; k < width * 2; k++) {
                const across = k / 2 - (width - .5) / 2;
                dot(x0 + (x1 - x0) * i / steps + nx * across, y0 + (y1 - y0) * i / steps + ny * across, shade(hex(color), step((nx + ny > 0 ? -1 : 1) * across / width * .7)));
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
type Brush = ReturnType<typeof brush>;

const coin = (b: Brush, x: number, y: number) => { b.disc(x, y, 3, 2, GOLD); b.dot(x, y, GOLD, .6); };
const sparkle = (b: Brush, x: number, y: number) => { b.dot(x, y, WHITE); b.dot(x - 1, y, GOLD); b.dot(x + 1, y, GOLD); b.dot(x, y - 1, GOLD); b.dot(x, y + 1, GOLD); };

const RELICS: Record<CollectionStrategy, (b: Brush) => void> = {
    ncav: b => {
        b.fill([[8, 9], [20, 9], [25, 18], [24, 25], [4, 25], [3, 18]], '#a8642c', .5); b.disc(14, 19, 9, 6, '#b8713a', .7);
        b.fill([[9, 4], [19, 4], [18, 9], [10, 9]], '#a8642c'); b.line(8, 9, 20, 9, 2, RED);
        coin(b, 10, 5); coin(b, 14, 3); coin(b, 18, 5); b.disc(14, 18, 4, 4, GOLD); b.line(14, 16, 14, 20, 1, '#8a5a08'); coin(b, 23, 25); coin(b, 5, 25);
    },
    near_ncav: b => {
        b.disc(13, 18, 8, 7, '#7d4b9c'); b.fill([[9, 7], [18, 7], [16, 12], [11, 12]], '#7d4b9c'); b.line(9, 12, 18, 12, 2, GOLD);
        b.line(17, 12, 22, 17, 1, GOLD); b.disc(22, 18, 1, 1, GOLD); coin(b, 22, 24); coin(b, 16, 25);
    },
    graham_net_net: b => {
        b.ring(8, 8, 6, 3, '#c98a3a'); b.line(12, 12, 23, 23, 3, '#c98a3a'); b.line(19, 19, 23, 15, 2, '#c98a3a'); b.line(22, 23, 26, 19, 2, '#c98a3a'); b.gem(8, 8, 2, GREEN);
    },
    low_pbr: b => {
        b.disc(14, 13, 9, 9, STEEL); b.fill([[5, 13], [23, 13], [23, 22], [18, 25], [16, 16], [12, 16], [10, 25], [5, 22]], STEEL, .35);
        b.fill([[7, 15], [21, 15], [20, 18], [15, 17], [15, 23], [13, 23], [13, 17], [8, 18]], '#20202a', .1); b.line(14, 3, 14, 13, 2, GOLD);
        b.fill([[12, 1], [22, 1], [26, 7], [20, 5], [14, 5]], RED);
    },
    low_per: b => {
        b.fill([[7, 5], [21, 5], [15, 14], [21, 23], [7, 23], [13, 14]], '#bfe6f5', .5); b.fill([[9, 8], [19, 8], [14, 14]], GOLD); b.fill([[14, 17], [20, 23], [8, 23]], GOLD);
        b.line(14, 13, 14, 19, 1, GOLD); b.fill([[4, 2], [24, 2], [24, 6], [4, 6]], WOOD); b.fill([[4, 22], [24, 22], [24, 26], [4, 26]], WOOD);
        b.line(5, 5, 5, 23, 2, WOOD); b.line(23, 5, 23, 23, 2, WOOD);
    },
    s_rim: b => {
        b.fill([[7, 20], [21, 20], [25, 26], [3, 26]], GOLD); b.disc(14, 12, 9, 9, '#5a7ff0', 1.3); b.disc(10, 8, 2, 2, WHITE, .2);
        b.line(9, 15, 13, 12, 1, '#dff4ff'); b.line(13, 12, 16, 14, 1, '#dff4ff'); b.line(16, 14, 20, 9, 1, '#dff4ff');
    },
    balanced_value: b => {
        b.line(4, 4, 21, 21, 3, SILVER); b.line(24, 4, 7, 21, 3, SILVER); b.line(16, 23, 23, 16, 2, GOLD); b.line(5, 16, 12, 23, 2, GOLD);
        b.line(21, 21, 25, 25, 2, WOOD); b.line(7, 21, 3, 25, 2, WOOD); b.gem(14, 14, 2, RED);
    },
    graham_number: b => {
        b.fill([[5, 3], [22, 3], [24, 5], [24, 24], [7, 24], [5, 22]], RED, .35); b.fill([[7, 22], [24, 22], [24, 25], [7, 25]], '#f3ead0', .1);
        b.line(7, 4, 7, 22, 1, GOLD); b.gem(21, 5, 1, GOLD); b.gem(21, 20, 1, GOLD); b.gem(15, 12, 5, GOLD); b.gem(15, 12, 2, BLUE);
    },
    magic_formula: b => { b.line(5, 25, 18, 10, 3, WOOD); b.ring(20, 8, 6, 2, GOLD); b.gem(20, 8, 4, VIOLET); sparkle(b, 6, 6); sparkle(b, 11, 3); sparkle(b, 25, 19); },
    quality_value: b => {
        b.fill([[3, 8], [8, 14], [14, 4], [20, 14], [25, 8], [23, 23], [5, 23]], GOLD, .5); b.fill([[5, 20], [23, 20], [23, 24], [5, 24]], '#d8940c');
        b.gem(14, 16, 3, RED); b.gem(8, 18, 1, BLUE); b.gem(20, 18, 1, BLUE); b.disc(3, 7, 1, 1, WHITE, .3); b.disc(14, 4, 1, 1, WHITE, .3); b.disc(25, 7, 1, 1, WHITE, .3);
    },
    extreme_value: b => { b.line(7, 25, 19, 8, 3, WOOD); b.fill([[3, 11], [8, 5], [15, 2], [23, 5], [26, 14], [21, 9], [15, 7], [9, 8]], STEEL, .55); b.disc(18, 7, 2, 2, GOLD); },
    contrarian_value: b => {
        b.disc(14, 15, 10, 10, GOLD); b.disc(14, 15, 8, 8, '#f5ecd2', .25); b.fill([[14, 22], [11, 15], [17, 15]], RED); b.fill([[14, 8], [11, 15], [17, 15]], '#5a6272');
        b.disc(14, 15, 1, 1, GOLD); b.ring(14, 4, 3, 1, GOLD);
    },
    profitable_bottom: b => {
        for (const [x, y] of [[9, 9], [18, 9], [9, 17], [18, 17]]) b.disc(x, y, 5, 5, GREEN);
        b.line(14, 14, 18, 26, 2, '#1f7a34'); b.line(13, 13, 8, 8, 1, '#8be08f'); b.line(14, 13, 19, 8, 1, '#8be08f'); b.line(13, 14, 8, 18, 1, '#8be08f'); b.line(14, 14, 19, 18, 1, '#8be08f');
    },
    cash_quality: b => {
        b.disc(14, 17, 9, 8, '#38b2e8', 1.1); b.fill([[11, 4], [17, 4], [17, 11], [11, 11]], '#a8e0f8'); b.fill([[10, 2], [18, 2], [18, 5], [10, 5]], WOOD);
        b.line(10, 9, 18, 9, 1, GOLD); b.disc(10, 14, 2, 2, WHITE, .2); coin(b, 16, 19);
    },
    high_return_value: b => {
        for (let y = -11; y <= 12; y++) for (let x = -11; x <= 11; x++) {
            const side = Math.abs(x), reach = Math.hypot(x, y), narrow = y * .18;
            const metal = y <= 0 ? reach <= 10.4 && reach > 5.4 : side <= 10.4 - narrow && side > 5.4 - narrow;
            if (metal) b.dot(14 + x, 13 + y, GOLD, step(-x * .025 - y * .02 + (side > 8 || y < -8 ? .12 : -.1)));
        }
        for (const [x, y] of [[-8, 0], [8, 0], [-6, -6], [6, -6], [-7, 7], [7, 7]]) b.dot(14 + x, 13 + y, '#5a3806');
    },
    asset_quality: b => { b.ring(14, 18, 8, 3, GOLD); b.fill([[9, 9], [19, 9], [17, 13], [11, 13]], GOLD); b.gem(14, 7, 6, '#28c8d8'); },
    defensive_value: b => {
        b.fill([[4, 4], [14, 2], [24, 4], [24, 14], [20, 21], [14, 26], [8, 21], [4, 14]], STEEL, .5);
        b.fill([[7, 6], [14, 5], [21, 6], [21, 14], [18, 19], [14, 23], [10, 19], [7, 14]], BLUE, .3); b.line(14, 6, 14, 22, 3, GOLD); b.line(8, 12, 20, 12, 3, GOLD);
    },
    margin_of_safety: b => {
        b.fill([[4, 5], [10, 3], [12, 7], [16, 7], [18, 3], [24, 5], [25, 11], [21, 13], [20, 25], [8, 25], [7, 13], [3, 11]], STEEL, .5);
        b.line(14, 8, 14, 24, 1, '#6b7280'); b.line(8, 19, 20, 19, 1, '#6b7280'); b.line(8, 22, 20, 22, 1, '#6b7280'); b.gem(14, 13, 3, RED); b.line(8, 25, 20, 25, 2, GOLD);
    },
    profitable_value: b => {
        b.fill([[8, 1], [13, 1], [16, 12], [12, 13]], RED); b.fill([[20, 1], [15, 1], [12, 12], [16, 13]], BLUE);
        b.disc(14, 18, 7, 7, GOLD); b.gem(14, 18, 4, '#fff2b0'); b.gem(14, 18, 1, RED);
    },
};

export function relicPicture(id: CollectionStrategy): Picture {
    const b = brush(28);
    RELICS[id](b);
    return b.done();
}

export function heroPicture(): Picture {
    const b = brush(40, 44);
    b.fill([[1, 1], [39, 1], [39, 43], [1, 43]], '#4b6fae', .25); b.fill([[1, 30], [14, 22], [22, 27], [39, 20], [39, 43], [1, 43]], '#2e7a34', .2);
    b.fill([[4, 43], [9, 32], [31, 32], [37, 43]], BLUE, .4); b.disc(20, 21, 9, 11, '#e2a878', .8);
    b.fill([[11, 22], [14, 27], [20, 29], [26, 27], [29, 22], [28, 33], [20, 39], [12, 33]], '#e8e4da', .35); b.line(16, 28, 24, 28, 1, '#9a4a3a');
    b.disc(20, 12, 11, 8, STEEL); b.fill([[9, 13], [31, 13], [31, 17], [9, 17]], GOLD, .4); b.fill([[18, 13], [22, 13], [21, 25], [19, 25]], STEEL, .3);
    for (const x of [14, 24]) {
        b.dot(x, 20, WHITE); b.dot(x + 1, 20, '#1b2a5a'); b.dot(x + 2, 20, WHITE);
        for (let i = 0; i < 3; i++) b.dot(x + i, 18, '#6a4a30');
    }
    b.fill([[18, 1], [24, 1], [30, 6], [22, 6]], RED); b.line(17, 36, 23, 36, 3, GOLD);
    return b.done();
}

export function bagPicture(): Picture {
    const b = brush(22);
    b.ring(11, 5, 4, 2, WOOD); b.fill([[4, 6], [18, 6], [20, 11], [20, 20], [2, 20], [2, 11]], '#b06c30', .5);
    b.fill([[3, 7], [19, 7], [19, 12], [11, 14], [3, 12]], '#8a4e1e', .3); b.gem(11, 13, 2, GOLD);
    return b.done();
}

const PLANK = 96;
export function woodPicture(): Picture {
    const random = randomFrom(11);
    return { width: PLANK, height: PLANK, pixels: Array.from({ length: PLANK * PLANK }, (_, index) => {
        const x = index % PLANK, y = Math.floor(index / PLANK);
        const grain = (random() - .5) * .3 + Math.sin(x / PLANK * Math.PI * 4 + Math.sin(y / PLANK * Math.PI * 2) * 2) * .05;
        return { x, y, color: shade([86, 52, 30], grain) };
    }) };
}
