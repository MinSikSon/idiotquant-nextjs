import { hash, hex, outlined, shade, type Color, type Sprite, type SpritePixel } from './pixels';

const OUTLINE: Color = [14, 12, 14];
const SIZE = .86;
const PALETTE = { stone: '#c9cbd2', wood: '#9a6232', ink: '#16121a', water: '#4fb4ff', white: '#f6f3ea' } as const;

type Paint = keyof typeof PALETTE | `#${string}`;
type Surface = 'brick' | 'plain';

const paintColor = (paint: Paint) => hex(paint in PALETTE ? PALETTE[paint as keyof typeof PALETTE] : paint);
const stepped = (value: number) => Math.round(value * 6) / 6;
const bow = (across: number, depth: number) => Math.round(Math.sqrt(1 - across * across) * depth);
const mortar = (x: number, y: number) => y % 3 === 2 || (x + (Math.floor(y / 3) & 1) * 2) % 5 === 4;

function shrunk(pixels: ReadonlyMap<string, SpritePixel>, size: number) {
    const small = new Map<string, SpritePixel>();
    const xs = [...pixels.values()].map(pixel => pixel.x), ys = [...pixels.values()].map(pixel => pixel.y);
    for (let y = Math.floor(Math.min(...ys) * size); y <= Math.ceil(Math.max(...ys) * size); y++) {
        for (let x = Math.floor(Math.min(...xs) * size); x <= Math.ceil(Math.max(...xs) * size); x++) {
            const source = pixels.get(`${Math.round(x / size)},${Math.round(y / size)}`);
            if (source) small.set(`${x},${y}`, { x, y, color: source.color });
        }
    }
    return small;
}

function crystalBrush() {
    const pixels = new Map<string, SpritePixel>();
    const dot = (px: number, py: number, paint: Paint, light = 0) => {
        const x = Math.round(px), y = Math.round(py);
        pixels.set(`${x},${y}`, { x, y, color: shade(paintColor(paint), light) });
    };
    const box = (x: number, y: number, width: number, height: number, paint: Paint, bricks = false) => {
        for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
            dot(x + i, y + j, paint, .16 - .5 * i / width + (hash(x + i, y + j, 21) - .5) * .12 - (bricks && mortar(i, j) ? .16 : 0));
        }
    };
    const door = (x: number, y: number, width: number, height: number, paint: Paint = 'ink') => {
        for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) if (j > 1 || (i > 0 && i < width - 1)) dot(x + i, y + j, paint);
    };
    const disc = (cx: number, cy: number, rx: number, ry: number, paint: Paint, relief = 1) => {
        for (let y = -Math.ceil(ry); y <= ry; y++) for (let x = -Math.ceil(rx); x <= rx; x++) {
            if ((x / (rx + .3)) ** 2 + (y / (ry + .3)) ** 2 <= 1) dot(cx + x, cy + y, paint, stepped((-(x / rx) * .3 - (y / ry) * .36 + .04) * relief));
        }
    };
    const drum = (cx: number, base: number, radius: number, height: number, paint: Paint, surface: Surface = 'brick', taper = 0) => {
        for (let j = 0; j < height; j++) {
            const half = radius - taper * (1 - j / height);
            for (let i = -Math.floor(half); i <= half; i++) {
                const across = i / (half + .5), light = across < -.75 ? .02 : across < -.15 ? .28 : across < .35 ? .04 : across < .75 ? -.22 : -.42;
                dot(cx + i, base - height + j + bow(across, 1.6) - 1, paint, light - (surface === 'brick' && mortar(Math.round(Math.asin(across) * radius) + 40, j) ? .16 : 0));
            }
        }
    };
    const crown = (cx: number, base: number, radius: number, paint: Paint) => {
        drum(cx, base, radius, 4, paint, 'plain');
        for (let i = -radius; i <= radius; i += 3) box(cx + i - (i > 0 ? 1 : 0), base - 6, 2, 3, paint);
    };
    const arch = (cx: number, base: number, width: number, height: number, paint: Paint = 'ink') => {
        for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) if (j > 0 || (i > 0 && i < width - 1)) dot(cx - width / 2 + i, base - height + j, paint);
        for (let j = 1; j < height; j++) { dot(cx - width / 2 - 1, base - height + j, 'stone', .1); dot(cx + width / 2, base - height + j, 'stone', -.3); }
        for (let i = 0; i < width; i++) dot(cx - width / 2 + i, base - height - 1, 'stone', .1);
    };
    const crystal = (x: number, base: number, width: number, height: number) => {
        const half = width / 2;
        for (let j = 0; j < height; j++) {
            const reach = j < half * 1.4 ? (j + 1) / 1.4 : half;
            for (let i = -Math.floor(reach); i <= reach; i++) {
                const across = i / half;
                dot(x + i, base - height + j, 'water', across < -.45 ? .12 : across < .1 ? .62 - j * .008 : across < .55 ? -.12 : -.42);
            }
        }
        dot(x - 1, base - height + Math.ceil(half) + 2, 'white');
    };
    const rocks = (places: readonly (readonly [number, number, number])[], paint: Paint) => {
        for (const [x, y, radius] of places) disc(x, y, radius, radius * .7, paint);
    };
    return { dot, box, door, disc, drum, crown, arch, crystal, rocks, done: () => outlined(shrunk(pixels, SIZE), OUTLINE) };
}

const STAGES: readonly ((b: ReturnType<typeof crystalBrush>) => void)[] = [
    b => {
        b.rocks([[-7, -2, 4], [6, -2, 5], [0, -2, 5]], '#8c7a74'); b.crystal(-5, -3, 5, 9); b.crystal(5, -3, 4, 7); b.crystal(0, -2, 7, 15);
    },
    b => {
        b.crystal(-9, -4, 6, 17); b.crystal(8, -4, 6, 20); b.crystal(0, -8, 8, 22); b.disc(0, -6, 13, 7, '#8c7a74');
        for (let i = 0; i < 9; i++) b.dot(-10 + i * 2.4, -9 + ((i * 7) % 5), '#6b5a55');
        b.box(-6, -10, 12, 2, 'wood'); b.box(-6, -9, 2, 9, 'wood'); b.box(4, -9, 2, 9, 'wood'); b.door(-4, -8, 8, 8); b.dot(-1, -3, 'water');
        b.dot(2, -2, 'water', .4); b.box(-13, 0, 26, 1, '#5a4a44');
    },
    b => {
        b.crystal(-11, -3, 6, 21); b.crystal(11, -3, 6, 18); b.crystal(0, -9, 11, 30); b.drum(0, 0, 10, 13, '#d8d3e6');
        b.crown(0, -12, 10, '#ece8f6'); b.arch(0, 0, 7, 9, '#2b63b8'); b.box(-2, -6, 4, 5, '#8fe0ff'); b.crystal(-7, 0, 5, 8);
        b.crystal(7, 0, 5, 9);
    },
];

export function crystalMine(stage: number): Sprite {
    const b = crystalBrush();
    STAGES[stage](b);
    return b.done();
}
