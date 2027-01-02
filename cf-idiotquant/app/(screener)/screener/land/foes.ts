import type { ExpeditionLocation } from '@/lib/staminaExpedition';
import type { Picture } from './drawing';
import type { Color } from './pixels';

type Point = [number, number];
type Shape =
    | { kind: 'oval'; center: Point; radius: Point; color: Color; flat: boolean }
    | { kind: 'polygon'; points: Point[]; color: Color };

const SIZE = 44;
const INK: Color = [24, 14, 20];
const WHITE: Color = [255, 250, 235];
const GOBLIN: Color = [104, 176, 72];
const STONE: Color = [132, 138, 158];
const SCALE: Color = [206, 62, 48];

const oval = (x: number, y: number, rx: number, ry: number, color: Color): Shape => ({ kind: 'oval', center: [x, y], radius: [rx, ry], color, flat: false });
const dot = (x: number, y: number, rx: number, ry: number, color: Color): Shape => ({ kind: 'oval', center: [x, y], radius: [rx, ry], color, flat: true });
const polygon = (color: Color, ...points: Point[]): Shape => ({ kind: 'polygon', points, color });

const FOES: Record<ExpeditionLocation, Shape[]> = {
    forest: [
        oval(22, 32, 16, 10, [92, 196, 120]),
        oval(22, 25, 12, 12, [104, 212, 130]),
        dot(17, 19, 4, 3, [220, 255, 226]),
        dot(16, 28, 2.2, 3, INK),
        dot(25, 28, 2.2, 3, INK),
        dot(15.5, 27, .9, 1, WHITE),
        dot(24.5, 27, .9, 1, WHITE),
        polygon(INK, [18, 33], [23, 33], [22, 35], [19, 35]),
        polygon([70, 150, 64], [22, 13], [27, 6], [31, 8], [26, 14]),
    ],
    camp: [
        polygon([126, 82, 44], [3, 12], [8, 10], [12, 26], [9, 28]),
        oval(6, 11, 4.5, 5.5, [150, 100, 54]),
        oval(16, 40, 4, 3, [92, 60, 40]),
        oval(27, 40, 4, 3, [92, 60, 40]),
        oval(22, 32, 9, 8.5, [150, 92, 50]),
        polygon([92, 54, 32], [13, 32], [31, 32], [31, 35], [13, 35]),
        oval(12, 28, 3.4, 4.5, GOBLIN),
        oval(32, 30, 3.4, 5, GOBLIN),
        polygon(GOBLIN, [12, 16], [1, 12], [11, 23]),
        polygon(GOBLIN, [32, 16], [43, 12], [33, 23]),
        oval(22, 18, 11.5, 9.5, GOBLIN),
        dot(17, 17, 2.6, 2.4, [255, 226, 90]),
        dot(26, 17, 2.6, 2.4, [255, 226, 90]),
        dot(16.5, 17, 1, 1.6, INK),
        dot(25.5, 17, 1, 1.6, INK),
        oval(20, 21, 2.4, 2, [88, 156, 60]),
        polygon(INK, [15, 24], [27, 24], [25, 26], [17, 26]),
        polygon(WHITE, [17, 24], [19, 24], [18, 26]),
        polygon(WHITE, [23, 24], [25, 24], [24, 26]),
    ],
    mine: [
        oval(14, 39, 5.5, 4, STONE),
        oval(29, 39, 5.5, 4, STONE),
        oval(22, 26, 12.5, 11, STONE),
        oval(7, 28, 5, 7.5, [118, 122, 144]),
        oval(37, 28, 5, 7.5, [118, 122, 144]),
        oval(6, 36, 4.5, 4, STONE),
        oval(38, 36, 4.5, 4, STONE),
        oval(22, 12, 8, 7, [148, 152, 172]),
        dot(18.5, 12, 1.8, 1.4, [255, 190, 60]),
        dot(25, 12, 1.8, 1.4, [255, 190, 60]),
        polygon([84, 214, 232], [13, 19], [17, 13], [19, 21]),
        polygon([84, 214, 232], [29, 20], [33, 12], [35, 21]),
        polygon([84, 214, 232], [20, 24], [24, 22], [26, 29], [21, 31]),
        polygon([70, 72, 92], [14, 29], [19, 32], [18, 33], [13, 30]),
    ],
    castle: [
        oval(17, 41, 4, 2.6, [60, 40, 40]),
        oval(27, 41, 4, 2.6, [60, 40, 40]),
        polygon([92, 44, 72], [12, 20], [32, 20], [38, 40], [7, 40]),
        oval(22, 29, 8, 10, [122, 62, 90]),
        polygon([64, 40, 48], [14, 32], [30, 32], [30, 35], [14, 35]),
        oval(22, 33.5, 2, 2, [248, 200, 80]),
        oval(22, 15, 10, 10, [100, 48, 80]),
        polygon([100, 48, 80], [20, 8], [30, 1], [31, 12]),
        oval(20, 17, 6.5, 6, [240, 190, 150]),
        polygon([56, 40, 60], [13, 18], [27, 18], [26, 24], [15, 24]),
        dot(17, 15.5, 1.3, 1.6, INK),
        dot(23, 15.5, 1.3, 1.6, INK),
        oval(10, 29, 3, 3, [240, 190, 150]),
        polygon([214, 226, 240], [2, 15], [5, 14], [11, 27], [9, 29]),
        polygon([180, 130, 50], [7, 28], [12, 25], [13, 27], [8, 30]),
    ],
    dragon: [
        polygon([150, 36, 44], [24, 22], [40, 2], [43, 20], [38, 18], [36, 26], [31, 23]),
        polygon([178, 46, 50], [18, 22], [20, 1], [31, 10], [29, 15], [34, 20], [26, 26]),
        polygon(SCALE, [30, 34], [42, 30], [43, 25], [43, 36], [32, 41]),
        oval(25, 31, 11, 9.5, SCALE),
        oval(19, 32, 6, 8, [248, 204, 120]),
        oval(18, 40, 4.5, 3, SCALE),
        oval(30, 40, 5, 3, SCALE),
        oval(16, 22, 6, 8, SCALE),
        polygon([250, 226, 160], [15, 8], [20, 0], [19, 10]),
        polygon([250, 226, 160], [20, 9], [26, 3], [23, 12]),
        oval(14, 13, 8.5, 6.5, [220, 72, 54]),
        oval(6.5, 15, 5, 3.8, [220, 72, 54]),
        dot(12, 11, 2, 2, [255, 232, 90]),
        dot(11.5, 11, .8, 1.8, INK),
        dot(3.5, 13.5, .9, .8, INK),
        polygon(WHITE, [4, 18], [6, 18], [5, 21]),
        polygon(WHITE, [9, 18], [11, 18], [10, 21]),
    ],
};

const inside = (points: Point[], x: number, y: number) => points.reduce((within, [ax, ay], index) => {
    const [bx, by] = points[(index + points.length - 1) % points.length];
    return ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax ? !within : within;
}, false);

const lit = (light: number) => light > .86 ? 1.28 : light > .62 ? 1.1 : light > .34 ? .92 : .72;

function toneAt(shape: Shape, x: number, y: number): number | null {
    if (shape.kind === 'polygon') return inside(shape.points, x, y) ? lit(.68 - (y - Math.min(...shape.points.map(point => point[1]))) / SIZE * .7) : null;
    const u = (x - shape.center[0]) / shape.radius[0], v = (y - shape.center[1]) / shape.radius[1], reach = u * u + v * v;
    if (reach > 1) return null;
    if (shape.flat) return 1;
    return reach > .78 && u + v > .5 ? .58 : lit(Math.sqrt(1 - reach) * .6 - u * .5 - v * .62);
}

const shade = (color: Color, tone: number): Color => color.map((value, channel) => Math.round(Math.min(255,
    tone > 1 ? value + (255 - value) * (tone - 1) * 1.5 : value * tone * (channel === 2 && tone < 1 ? 1.06 : 1))));

export function foePicture(location: ExpeditionLocation): Picture {
    const painted = new Map<number, Color>();
    for (const shape of FOES[location]) for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
        const tone = toneAt(shape, x + .5, y + .5);
        if (tone !== null) painted.set(y * SIZE + x, shade(shape.color, tone));
    }
    const has = (x: number, y: number) => x >= 0 && x < SIZE && painted.has(y * SIZE + x);
    return { width: SIZE, height: SIZE, pixels: Array.from({ length: SIZE ** 2 }, (_, index) => ({ x: index % SIZE, y: Math.floor(index / SIZE) })).flatMap(({ x, y }) => {
        const color = painted.get(y * SIZE + x) ?? (has(x - 1, y) || has(x + 1, y) || has(x, y - 1) || has(x, y + 1) ? INK : null);
        return color ? [{ x, y, color }] : [];
    }) };
}
