import { hash, hex, type Color, type Sprite } from './pixels';

const TONES = {
    red: '#3a0c18 #7c1418 #a82818 #cc4420 #f48048', orange: '#48140c #943410 #c85c18 #ec902c #fcc868', gold: '#5c200c #ac5810 #e49420 #fccc38 #fff498',
    green: '#0c2820 #1c5030 #347c38 #5ca440 #acd860', leaf: '#0c3018 #1c6424 #38943c #6cc044 #c0e868', teal: '#08283c #105460 #20807c #44b09c #a0e4c4',
    blue: '#181840 #2c3c78 #3c62a8 #5890cc #98cce8', ice: '#103068 #2c70b4 #4cace0 #94e0f8 #f4ffff', water: '#103068 #2060a8 #3890d8 #68c8f0 #d8f8ff',
    purple: '#280c3c #542468 #803c94 #ac60b8 #e09cdc', pink: '#4c1034 #94305c #cc5880 #f090a8 #fcd0d4', fire: '#7c1c10 #dc4810 #fc8c1c #fcd040 #fffca8',
    wood: '#441c14 #8c5024 #b87834 #e0a450 #fcd088', dark: '#2c1010 #50280f #784020 #9c602c #c49048', earth: '#2c140c #54301c #7c5030 #a07440 #c8a064',
    cream: '#5c3430 #b88c6c #dcc098 #f4e4bc #fffcec', sand: '#382420 #6c5840 #988460 #c0a880 #e8dcac', stone: '#2c2438 #58546c #84848c #acacb0 #dcdcd0',
    bone: '#38284c #847898 #b8b0c0 #e4e0dc #ffffff', white: '#4c4068 #a49cc0 #d0d0e4 #f0f0f8 #ffffff', night: '#1c1030 #1c1030 #301c40 #6c88b8 #c8e8f8',
} as const;

export type Material = keyof typeof TONES;
type Surface = 'plank' | 'board' | 'stone' | 'plain';
type Point = readonly [number, number];
type Stroke = { x: number; y: number; material: Material; tone: number };
type Layer = Map<string, Stroke>;
type HouseOptions = { over?: number; base?: number; posts?: Material };

const OUTLINE = 0;
const BRIGHTEST = 4;
const SIDES: readonly Point[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const palette = Object.fromEntries(Object.entries(TONES).map(([name, tones]) => [name, tones.split(' ').map(hex)])) as unknown as Record<Material, readonly Color[]>;
const keyOf = (x: number, y: number) => `${x},${y}`;

function wallTone(surface: Surface, x: number, y: number) {
    if (surface === 'plank') return y % 3 === 0 ? 1 : y % 3 === 2 ? 3 : hash(x, y, 1) > .8 ? 3 : 2;
    if (surface === 'board') return [1, 3, 2][x % 3];
    if (surface === 'plain') return 3;
    const row = Math.floor(y / 3), across = x + (row & 1) * 2;
    return y % 3 === 0 || across % 5 === 0 ? 1 : hash(Math.floor(across / 5), row, 1) > .5 ? 3 : 2;
}

function shingleTone(across: number, down: number, tone: number) {
    const row = Math.floor(down / 4), depth = down - row * 4, column = ((Math.floor(across) + (row & 1) * 2) % 4 + 4) % 4;
    if (depth >= 3) return column === 0 ? tone : tone - 1;
    if (column === 0 && depth >= 1) return tone - 1;
    return depth >= 2 && column === 2 ? tone + 1 : tone;
}

export function buildingBrush() {
    const painted: Layer = new Map();
    let layer: Layer = new Map();
    const dot = (px: number, py: number, material: Material, tone: number) => {
        const x = Math.round(px), y = Math.round(py);
        layer.set(keyOf(x, y), { x, y, material, tone: Math.max(OUTLINE, Math.min(BRIGHTEST, tone)) });
    };
    const shape = (draw: () => void, outline = true) => {
        layer = new Map();
        draw();
        if (outline) for (const { x, y, material } of layer.values()) for (const [dx, dy] of SIDES) {
            const key = keyOf(x + dx, y + dy);
            if (!layer.has(key)) painted.set(key, { x: x + dx, y: y + dy, material, tone: OUTLINE });
        }
        for (const [key, stroke] of layer) painted.set(key, stroke);
    };
    const wall = (left: number, width: number, height: number, material: Material, surface: Surface = 'plank', base = 0) => shape(() => {
        for (let i = 0; i < width; i++) for (let j = 0; j < height; j++) {
            const tone = j === height - 1 ? 1 : wallTone(surface, i + 20, j + 1);
            dot(left + i, base - j - 1, material, i === width - 1 ? Math.min(tone, 2) : tone);
        }
    });
    const gable = (cx: number, base: number, half: number, slope: number, thickness: number, material: Material) => shape(() => {
        for (let i = -half; i <= half; i++) {
            const away = Math.abs(i), under = Math.round(base - (half - away) * slope);
            for (let down = 0; down < thickness; down++) {
                const tiled = away < 1 ? (down % 4 === 3 ? 2 : 4) : shingleTone(away, down, i < 0 ? 3 : 2), tone = down === thickness - 1 ? 1 : tiled;
                dot(cx + i, under - thickness + down + 1, material, away === half ? Math.min(tone, 2) : tone);
            }
        }
    });
    const house = (cx: number, width: number, height: number, slope: number, thickness: number, roof: Material, walls: Material, surface: Surface = 'plank',
        { over = 2, base = 0, posts }: HouseOptions = {}) => {
        const half = (width - 1) / 2;
        shape(() => {
            for (let i = -half; i <= half; i++) {
                const top = Math.round(base - height - (half - Math.abs(i)) * slope);
                for (let y = top; y < base; y++) {
                    const tone = y <= top + 1 || y === base - 1 ? 1 : wallTone(surface, i + 40, base - y);
                    dot(cx + i, y, walls, Math.abs(i) === half ? Math.min(tone, 2) : tone);
                }
            }
        });
        if (posts) shape(() => { for (const i of [-half, half]) for (let y = base - height; y < base; y++) dot(cx + i, y, posts, 2); }, false);
        gable(cx, Math.round(base - height + over * slope), half + over, slope, thickness, roof);
    };
    const hip = (left: number, width: number, top: number, height: number, material: Material, inset = 3) => shape(() => {
        for (let j = 0; j < height; j++) {
            const cut = Math.round(inset * (1 - j / (height - 1)));
            for (let i = cut; i < width - cut; i++) dot(left + i, top + j, material, j === 0 ? 4 : j === height - 1 ? 1 : shingleTone(i, j, i < width * .55 ? 3 : 2));
        }
    });
    const drum = (cx: number, base: number, radius: number, height: number, material: Material, surface: Surface = 'stone', taper = 0, bow = 1.5,
        stripe?: (j: number, across: number) => Material) => shape(() => {
        for (let j = 0; j < height; j++) {
            const half = Math.round(radius - taper * j / height);
            for (let i = -half; i <= half; i++) {
                const across = i / (half + .5), sag = Math.round(Math.sqrt(1 - across * across) * bow) - Math.round(bow);
                const light = across < -.75 ? -1 : across < .2 ? 0 : across < .65 ? -.6 : -1;
                const tone = j === height - 1 ? 1 : wallTone(surface, Math.round(Math.asin(across) * radius) + 40, j + 1) + light;
                dot(cx + i, base - j - 1 + sag, stripe?.(j, across) ?? material, Math.max(1, Math.round(tone)));
            }
        }
    });
    const cone = (cx: number, base: number, radius: number, height: number, material: Material, stripe?: (across: number) => Material) => shape(() => {
        for (let j = 0; j <= height; j++) {
            const half = Math.round(radius * Math.pow(j / height, 1.15));
            for (let i = -half; i <= half; i++) {
                const across = i / (half + .5), y = base - height + j + Math.round(Math.sqrt(1 - across * across) * 1.6 * j / height) - 1;
                let tone = shingleTone(Math.round(Math.asin(across) * (half + 1)) + 40, j, across < -.7 ? 2 : across < .05 ? 3 : 2);
                if (across > .6) tone = Math.min(tone, 1);
                if (across > -.45 && across < -.1 && j % 4 < 2) tone = 4;
                if (j === height) tone = 1;
                if (stripe) tone = across < -.7 ? 2 : across < .1 ? 3 : across < .6 ? 2 : 1;
                const paint = stripe?.(across) ?? material;
                dot(cx + i, y, paint, tone);
                if (j) dot(cx + i, y - 1, paint, tone);
            }
        }
    });
    const ball = (cx: number, cy: number, rx: number, ry: number, material: Material, floor = Infinity) => shape(() => {
        for (let y = -Math.ceil(ry); y <= ry; y++) for (let x = -Math.ceil(rx); x <= rx; x++) {
            if ((x / (rx + .3)) ** 2 + (y / (ry + .3)) ** 2 > 1 || cy + y >= floor) continue;
            const light = -(x / rx) * .55 - (y / ry) * .75;
            dot(cx + x, cy + y, material, light > .75 ? 4 : light > .2 ? 3 : light > -.45 ? 2 : 1);
        }
    });
    const box = (left: number, top: number, width: number, height: number, material: Material, tone = 2, outline = true) => shape(() => {
        for (let i = 0; i < width; i++) for (let j = 0; j < height; j++) {
            const shaded = width <= 2 && height <= 2 ? tone : j === 0 ? tone + 1 : i === width - 1 && width > 2 ? tone - 1 : tone;
            dot(left + i, top + j, material, shaded);
        }
    }, outline);
    const dots = (places: readonly Point[], material: Material, tone = 3, outline = false) => shape(() => places.forEach(([x, y]) => dot(x, y, material, tone)), outline);
    const line = (x0: number, y0: number, x1: number, y1: number, material: Material, tone = 2, outline = true) => shape(() => {
        const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1;
        for (let step = 0; step <= steps; step++) dot(x0 + (x1 - x0) * step / steps, y0 + (y1 - y0) * step / steps, material, tone);
    }, outline);
    const polygon = (corners: readonly Point[], material: Material, tone: number | ((x: number, y: number) => number), outline = true) => shape(() => {
        const xs = corners.map(corner => corner[0]), ys = corners.map(corner => corner[1]);
        for (let y = Math.min(...ys); y <= Math.max(...ys); y++) for (let x = Math.min(...xs); x <= Math.max(...xs); x++) {
            const inside = corners.reduce((odd, [ax, ay], index) => {
                const [bx, by] = corners[(index || corners.length) - 1];
                return (ay > y + .01) !== (by > y + .01) && x < (bx - ax) * (y + .01 - ay) / (by - ay) + ax + .5 ? !odd : odd;
            }, false);
            if (inside) dot(x, y, material, typeof tone === 'function' ? tone(x, y) : tone);
        }
    }, outline);
    const window = (left: number, top: number, width = 3, height = 3, frame: Material = 'wood', pane: Material = 'night') => {
        shape(() => { for (let i = -1; i <= width; i++) for (let j = -1; j <= height; j++) dot(left + i, top + j, frame, j === -1 ? 4 : i === width || j === height ? 2 : 3); });
        shape(() => {
            for (let i = 0; i < width; i++) for (let j = 0; j < height; j++) dot(left + i, top + j, pane, pane === 'night' ? (i || j ? 1 : 3) : j ? 3 : 4);
        }, false);
    };
    const opening = (cx: number, base: number, width: number, height: number, draw: (x: number, y: number, i: number, j: number) => void) => shape(() => {
        for (let i = 0; i < width; i++) for (let j = 0; j < height; j++) {
            if (j < height - 1 || (i > 0 && i < width - 1) || width < 4) draw(cx - (width >> 1) + i, base - 1 - j, i, j);
        }
    }, false);
    const doorFrame = (cx: number, base: number, width: number, height: number, tone: (i: number, j: number) => number, frame: Material) => shape(() => {
        for (let i = -1; i <= width; i++) for (let j = 0; j <= height; j++) {
            if (j < height || (i >= 0 && i < width)) dot(cx - (width >> 1) + i, base - 1 - j, frame, tone(i, j));
        }
    });
    const door = (cx: number, base: number, width: number, height: number, material: Material = 'red', frame: Material = 'wood') => {
        doorFrame(cx, base, width, height, i => i === width ? 2 : 3, frame);
        opening(cx, base, width, height, (x, y, i) => dot(x, y, material, i === 0 ? 3 : i === width - 1 ? 1 : 2));
        dots([[cx - (width >> 1) + width - 1, base - 1 - Math.floor(height * .4)]], 'gold');
    };
    const hole = (cx: number, base: number, width: number, height: number, frame: Material) => {
        doorFrame(cx, base, width, height, (i, j) => (i + j) % 3 ? 3 : 2, frame);
        opening(cx, base, width, height, (x, y) => dot(x, y, 'night', OUTLINE));
    };
    const furnace = (cx: number, base: number, width: number, height: number) => {
        doorFrame(cx, base, width, height, (i, j) => (i + j) % 3 ? 3 : 2, 'stone');
        opening(cx, base, width, height, (x, y, _, j) => dot(x, y, 'fire', j < height * .35 ? 4 : j < height * .7 ? 2 : 1));
    };
    const chimney = (left: number, top: number, width: number, height: number) => {
        shape(() => {
            for (let i = 0; i < width; i++) for (let j = 0; j < height; j++) {
                dot(left + i, top + j, 'stone', j % 2 === 0 && (i + (j >> 1)) % 2 ? 1 : i === width - 1 ? 2 : 3);
            }
        });
        box(left - 1, top - 1, width + 2, 1, 'stone', 3);
    };
    const smoke = (x: number, y: number) => { ball(x, y - 2, 1.4, 1.2, 'white'); ball(x + 2, y - 5, 2, 1.5, 'white'); };
    const flag = (x: number, base: number, material: Material, height: number) => {
        line(x, base, x, base - height, 'dark', 2, false);
        polygon([[x + 1, base - height], [x + 5, base - height + 1], [x + 1, base - height + 3]], material, 3);
    };
    const pile = (cx: number, base: number, width: number, height: number) => shape(() => {
        for (let j = 0; j < height; j++) {
            const half = Math.sqrt((j + 1) / height) * width / 2;
            for (let i = -half; i < half; i++) dot(cx + i, base - height + j, 'gold', 1 + Math.floor(hash(Math.round(cx + i), j, 7) * 3.9));
        }
    });
    const crystal = (cx: number, base: number, width: number, height: number) => shape(() => {
        const half = (width - 1) / 2;
        for (let j = 0; j < height; j++) {
            const reach = Math.min(half, (j + .6) * .8);
            for (let i = -Math.floor(reach); i <= reach; i++) {
                const across = i / half;
                dot(cx + i, base - height + j, 'ice', across < -.5 ? 3 : across < .15 ? (j < height * .55 ? 4 : 3) : across < .6 ? 2 : 1);
            }
        }
    });
    const bush = (x: number, base: number) => ball(x, base - 2, 3, 2, 'leaf');
    return {
        dot, shape, wall, gable, house, hip, drum, cone, ball, box, dots, line, polygon, window, door, hole, furnace, chimney, smoke, flag, pile, crystal, bush,
        done: (): Sprite => [...painted.values()].map(({ x, y, material, tone }) => ({ x, y, color: palette[material][Math.round(tone)] })),
    };
}

export type BuildingBrush = ReturnType<typeof buildingBrush>;
