import { hash, hex, outlined, shade, type Color, type Sprite, type SpritePixel } from './pixels';

const OUTLINE: Color = [14, 12, 14];
const PALETTE = {
    stone: '#c9cbd2', wall: '#e6e8ee', wood: '#9a6232', blue: '#4b5f9e', red: '#c0392b', gold: '#ffc928',
    dark: '#2a2024', ink: '#16121a', water: '#4fb4ff', white: '#f6f3ea', green: '#3f9d43', grey: '#777d8a',
} as const;

export type Paint = keyof typeof PALETTE | `#${string}`;
type Surface = 'brick' | 'log' | 'plain' | 'frame';
type Corners = readonly (readonly [number, number])[];

const BEAM: Paint = '#6b4022';
const paintColor = (paint: Paint) => hex(paint in PALETTE ? PALETTE[paint as keyof typeof PALETTE] : paint);
const stepped = (value: number) => Math.round(value * 6) / 6;
const bow = (across: number, depth: number) => Math.round(Math.sqrt(1 - across * across) * depth);
const mortar = (x: number, y: number) => y % 3 === 2 || (x + (Math.floor(y / 3) & 1) * 2) % 5 === 4;

function seam(surface: Surface, x: number, y: number) {
    if (surface === 'brick') return mortar(x, y) ? -.2 : 0;
    if (surface === 'log') return y % 3 === 2 ? -.34 : y % 3 === 0 ? .12 : 0;
    return 0;
}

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

export function buildingBrush() {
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
    const roof = (x: number, y: number, width: number, height: number, paint: Paint) => {
        for (let j = 0; j < height; j++) {
            const half = (j + 1) / height * width / 2;
            for (let i = -half; i < half; i++) dot(x + width / 2 + i, y + j, paint, (i < 0 ? .22 : -.3) + (j % 2 ? -.1 : 0) + (hash(i | 0, j, 22) - .5) * .1);
        }
    };
    const door = (x: number, y: number, width: number, height: number, paint: Paint = 'ink') => {
        for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) if (j > 1 || (i > 0 && i < width - 1)) dot(x + i, y + j, paint);
    };
    const pile = (x: number, y: number, width: number, height: number, paint: Paint) => {
        for (let j = 0; j < height; j++) {
            const half = Math.sqrt((j + 1) / height) * width / 2;
            for (let i = -half; i < half; i++) dot(x + i, y + j, paint, (hash((x + i) | 0, y + j, 23) - .45) * .9 - (i > 0 ? .15 : 0));
        }
    };
    const disc = (cx: number, cy: number, rx: number, ry: number, paint: Paint, relief = 1) => {
        for (let y = -Math.ceil(ry); y <= ry; y++) for (let x = -Math.ceil(rx); x <= rx; x++) {
            if ((x / (rx + .3)) ** 2 + (y / (ry + .3)) ** 2 <= 1) dot(cx + x, cy + y, paint, stepped((-(x / rx) * .3 - (y / ry) * .36 + .04) * relief));
        }
    };
    const line = (x0: number, y0: number, x1: number, y1: number, width: number, paint: Paint) => {
        const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2) || 1, middle = (width - 1) / 2;
        for (let step = 0; step <= steps; step++) for (let i = 0; i < width; i++) for (let j = 0; j < width; j++) {
            dot(x0 + (x1 - x0) * step / steps + i - middle, y0 + (y1 - y0) * step / steps + j - middle, paint, width > 1 ? .2 - .4 * i / (width - 1) : 0);
        }
    };
    const polygon = (corners: Corners, paint: Paint, light = .3) => {
        const xs = corners.map(corner => corner[0]), ys = corners.map(corner => corner[1]);
        const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
        for (let y = Math.floor(top); y <= bottom; y++) for (let x = Math.floor(left); x <= right; x++) {
            const inside = corners.reduce((odd, [ax, ay], index) => {
                const [bx, by] = corners[(index || corners.length) - 1];
                return (ay > y + .01) !== (by > y + .01) && x < (bx - ax) * (y + .01 - ay) / (by - ay) + ax + .5 ? !odd : odd;
            }, false);
            if (inside) dot(x, y, paint, stepped(light * (1 - ((x - left) / (right - left || 1) * 1.4 + (y - top) / (bottom - top || 1) * .6))));
        }
    };
    const gem = (x: number, y: number, radius: number, paint: Paint) => {
        for (let j = -radius; j <= radius; j++) for (let i = -radius; i <= radius; i++) {
            if (Math.abs(i) + Math.abs(j) <= radius) dot(x + i, y + j, paint, i + j < -radius / 2 ? .6 : i + j < 0 ? .2 : i + j > radius / 2 ? -.4 : -.12);
        }
    };
    const face = (x: number, base: number, width: number, height: number, paint: Paint, surface: Surface, light = 0, slope = 0) => {
        for (let i = 0; i < width; i++) for (let j = 0; j < height; j++) {
            const beam = surface === 'frame' && (i === 0 || i === width - 1 || j === 0 || j === height - 1 || (width > 7 && i === width >> 1));
            dot(x + i, base - height + j - Math.floor(i * slope), beam ? BEAM : paint, (beam ? 0 : seam(surface, i, j)) + light + (hash(x + i, base + j, 9) - .5) * .07);
        }
    };
    const house = (x: number, base: number, width: number, height: number, depth: number, rise: number, wall: Paint, tiles: Paint, surface: Surface = 'brick') => {
        const ridge = x + (width - 1) / 2, top = base - height - rise;
        face(x + width, base, depth, height, wall, surface, -.34, .5);
        face(x, base, width, height, wall, surface, .1);
        for (let j = 0; j <= rise; j++) {
            const half = j / rise * (width / 2);
            for (let i = -half; i <= half; i++) dot(ridge + i, top + j, wall, .02 + seam(surface, Math.round(i + 20), j));
        }
        for (let back = 0; back <= depth + 1; back++) for (let j = 0; j <= rise + 1; j++) {
            const across = ridge + j / rise * (width / 2) + back, y = top + j - Math.floor(back * .5), light = -.12 - (j % 3 === 2 ? .18 : 0);
            dot(across, y, tiles, light - (back === depth + 1 ? .15 : 0));
            dot(across + 1, y, tiles, light);
            if (width / 2 > rise) dot(across + 2, y, tiles, light);
        }
        for (let j = 0; j <= rise + 1; j++) {
            const half = j / rise * (width / 2);
            dot(ridge - half - 1, top + j, tiles, .3); dot(ridge - half, top + j, tiles, .12);
            dot(ridge + half, top + j, tiles, -.05); dot(ridge + half + 1, top + j, tiles, -.2);
        }
    };
    const drum = (cx: number, base: number, radius: number, height: number, paint: Paint, surface: Surface = 'brick', taper = 0) => {
        for (let j = 0; j < height; j++) {
            const half = radius - taper * (1 - j / height);
            for (let i = -Math.floor(half); i <= half; i++) {
                const across = i / (half + .5), light = across < -.75 ? .02 : across < -.15 ? .28 : across < .35 ? .04 : across < .75 ? -.22 : -.42;
                dot(cx + i, base - height + j + bow(across, 1.6) - 1, paint, light + seam(surface, Math.round(Math.asin(across) * radius) + 40, j) * .8);
            }
        }
    };
    const turned = (cx: number, top: number, height: number, half: (j: number) => number, paint: (across: number, j: number) => Paint,
        [rim, left, middle, right]: readonly [number, number, number, number], depth: (j: number) => number) => {
        for (let j = 0; j < height; j++) for (let i = -Math.floor(half(j)); i <= half(j); i++) {
            const across = i / (half(j) + .5);
            dot(cx + i, top + j + bow(across, depth(j)), paint(across, j), across < -.7 ? rim : across < -.1 ? left : across < .4 ? middle : right);
        }
    };
    const cone = (cx: number, base: number, radius: number, height: number, paint: Paint) => {
        for (let j = 0; j <= height; j++) {
            const half = j / height * radius;
            for (let i = -Math.floor(half); i <= half; i++) {
                const across = i / (half + .5), light = (across < -.7 ? .05 : across < -.1 ? .38 : across < .4 ? 0 : -.32) - (j % 4 === 3 ? .14 : 0);
                const y = base - height + j + bow(across, 1.8 * j / height);
                if (j) dot(cx + i, y - 1, paint, light);
                dot(cx + i, y, paint, light);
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
    const litWindow = (x: number, y: number, width = 2, height = 3) => {
        box(x - 1, y - 1, width + 2, height + 2, '#4a2f1c');
        for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) dot(x + i, y + j, j ? '#ffd24a' : '#fff3b0');
    };
    const flag = (x: number, base: number, paint: Paint, height = 6) => {
        for (let j = 0; j < height; j++) dot(x, base - j, '#4a3020');
        for (let j = 0; j < 3; j++) for (let i = 0; i < (j === 2 ? 3 : 4); i++) dot(x + 1 + i, base - height + 1 + j, paint, i > 2 ? -.25 : .1);
    };
    const flame = (x: number, base: number, size: number) => {
        const tongue = (corners: Corners): Corners => corners.map(([dx, dy]) => [x + dx * size, base + dy * size]);
        polygon(tongue([[-3, 0], [-3, -4], [-1, -7], [0, -11], [2, -6], [3, -3], [3, 0]]), '#ff7a1c', .2);
        polygon(tongue([[-1.5, 0], [-1.5, -3], [0, -6], [1.5, -3], [1.5, 0]]), '#ffe066', .2);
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
    const sail = (cx: number, cy: number, dx: number, dy: number, length: number, width: number, frame: Paint) => {
        const span = Math.hypot(dx, dy), reach = length + width;
        for (let y = -reach; y <= reach; y++) for (let x = -reach; x <= reach; x++) {
            const along = (x * dx + y * dy) / span, across = (y * dx - x * dy) / span;
            if (along >= 0 && along < 3 && Math.abs(across) <= .6) dot(cx + x, cy + y, '#5a3a20');
            if (along < 3 || along > length || across < -.5 || across > width) continue;
            const edge = along > length - 1 || along < 4 || across > width - 1 || across < .6;
            dot(cx + x, cy + y, edge ? frame : '#fffaf0', !edge && Math.floor(along) % 4 === 0 ? -.16 : 0);
        }
    };
    const rocks = (places: readonly (readonly [number, number, number])[], paint: Paint) => {
        for (const [x, y, radius] of places) disc(x, y, radius, radius * .7, paint);
    };
    const smoke = (x: number, y: number) => { disc(x, y - 2, 1.6, 1.2, '#c9c6cc'); disc(x + 2, y - 5, 2.2, 1.6, '#e2e0e6'); };
    const coin = (x: number, y: number) => { disc(x, y, 2.6, 1.6, 'gold'); dot(x - 1, y - 1, 'gold', .7); dot(x, y + 2, '#b87408'); };
    const bush = (x: number, base: number) => { disc(x, base - 2, 3, 2, '#3f8f3a'); dot(x - 1, base - 3, '#3f8f3a', .5); };
    const anvil = (x: number, base: number) => { box(x - 1, base - 2, 4, 2, '#4b515e'); box(x - 3, base - 4, 8, 2, '#9aa3b4'); };
    const logEnd = (x: number, y: number) => {
        for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if (i % 3 || j % 3) dot(x + i, y + j, i % 3 && j % 3 ? '#e8bd80' : '#7a4a22');
    };
    return {
        dot, box, roof, door, pile, disc, line, polygon, gem, face, house, drum, turned, cone, crown, arch, litWindow, flag, flame, crystal, sail, rocks, smoke, coin, bush, anvil, logEnd,
        done: (size = 1): Sprite => outlined(size === 1 ? pixels : shrunk(pixels, size), OUTLINE),
    };
}

export type BuildingBrush = ReturnType<typeof buildingBrush>;
