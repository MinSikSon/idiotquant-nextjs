import type { ConditionId } from '../build';
import type { LandId } from './grid';
import { hash, hex, noise, outlined, shade, type Color, type Sprite, type SpritePixel } from './pixels';

const OUTLINE: Color = [14, 12, 14];
const DOORWAY: Color = [16, 14, 18];
const STONE = hex('#c9cbd2');
const WALL = hex('#e6e8ee');
const WOOD = hex('#9a6232');
const BLUE = hex('#4b5f9e');
const RED = hex('#c0392b');
const GOLD = hex('#ffc928');
const DARK = hex('#2a2024');
const WATER = hex('#4fb4ff');

function builder() {
    const pixels = new Map<string, SpritePixel>();
    const dot = (px: number, py: number, color: Color) => {
        const x = Math.round(px), y = Math.round(py);
        pixels.set(`${x},${y}`, { x, y, color });
    };
    return {
        dot,
        box(x: number, y: number, width: number, height: number, color: Color, bricks = false) {
            for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
                const seam = bricks && (j % 3 === 2 || (i + (Math.floor(j / 3) & 1) * 2) % 5 === 4) ? .16 : 0;
                dot(x + i, y + j, shade(color, .16 - .5 * i / width + (hash(x + i, y + j, 21) - .5) * .12 - seam));
            }
        },
        roof(x: number, y: number, width: number, height: number, color: Color) {
            for (let j = 0; j < height; j++) {
                const half = (j + 1) / height * width / 2;
                for (let i = -half; i < half; i++) dot(x + width / 2 + i, y + j, shade(color, (i < 0 ? .22 : -.3) + (j % 2 ? -.1 : 0) + (hash(i | 0, j, 22) - .5) * .1));
            }
        },
        door(x: number, y: number, width: number, height: number, color: Color = DOORWAY) {
            for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) if (j > 1 || (i > 0 && i < width - 1)) dot(x + i, y + j, color);
        },
        pile(x: number, y: number, width: number, height: number, color: Color) {
            for (let j = 0; j < height; j++) {
                const half = Math.sqrt((j + 1) / height) * width / 2;
                for (let i = -half; i < half; i++) dot(x + i, y + j, shade(color, (hash((x + i) | 0, y + j, 23) - .45) * .9 - (i > 0 ? .15 : 0)));
            }
        },
        done: () => outlined(pixels, OUTLINE),
    };
}
type Builder = ReturnType<typeof builder>;
type Draw = (b: Builder) => void;

function mine(b: Builder, ore: Color, rock: Color) {
    for (let j = 0; j < 14; j++) {
        const half = Math.sqrt((j + 1) / 14) * 13;
        for (let i = -half; i < half; i++) b.dot(i - 2, j - 14, shade(rock, (noise(i / 3 + 20, j / 3, 31) - .5) * 1.3 - i * .014));
    }
    b.box(-6, -10, 9, 2, WOOD); b.box(-6, -9, 2, 9, WOOD); b.box(1, -9, 2, 9, WOOD); b.door(-4, -8, 5, 8);
    b.box(5, -5, 9, 4, hex('#777d8a')); b.pile(9.5, -8, 9, 3, ore); b.dot(6, -1, DARK); b.dot(12, -1, DARK);
}

const goldMine: Draw = b => { mine(b, GOLD, hex('#a87b45')); b.pile(-12, -6, 9, 6, GOLD); };

const market: Draw = b => {
    b.box(-12, -11, 2, 11, WOOD); b.box(10, -11, 2, 11, WOOD); b.box(-10, -11, 20, 6, hex('#5b3a22'));
    for (let i = 0; i < 26; i++) for (let j = 0; j < 7 - (Math.floor(i / 4) % 2 ? 0 : 1); j++) b.dot(-13 + i, -18 + j, shade(Math.floor(i / 4) % 2 ? RED : hex('#f3f0ea'), -j * .05));
    b.box(-11, -5, 22, 5, WOOD, true); b.pile(-6, -8, 7, 3, GOLD); b.pile(1, -8, 6, 3, hex('#d8552c')); b.pile(7, -8, 6, 3, hex('#4f9a3a'));
};

const well: Draw = b => {
    b.box(-9, -17, 2, 12, WOOD); b.box(7, -17, 2, 12, WOOD); b.roof(-13, -25, 26, 9, hex('#4a78a8'));
    b.box(-1, -16, 1, 7, hex('#d9cba6')); b.box(-3, -10, 5, 4, hex('#8a5a2c'));
    b.box(-11, -7, 22, 7, STONE, true); b.box(-9, -7, 18, 2, WATER);
};

const townHall: Draw = b => {
    b.box(-12, -13, 24, 13, hex('#e3d6b8'), true); b.roof(-14, -21, 28, 8, hex('#7a3f8f')); b.door(-3, -8, 6, 8);
    b.box(-10, -10, 4, 5, DARK); b.box(6, -10, 4, 5, DARK);
    b.box(-1, -31, 2, 11, hex('#5b3a22'));
    for (let j = 0; j < 6; j++) for (let i = 0; i < 9; i++) b.dot(1 + i, -31 + j, shade(GOLD, i > 5 ? -.25 : 0));
    b.dot(4, -29, DARK); b.dot(5, -28, DARK); b.dot(6, -27, DARK);
};

const crystals: Draw = b => {
    b.pile(0, -7, 24, 7, hex('#6d4a2c'));
    for (const [x, height, width] of [[-7, 11, 4], [-2, 18, 5], [4, 14, 4], [8, 8, 3]]) for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
        if (j > 1 || i === Math.floor(width / 2) || (j > 0 && Math.abs(i - width / 2 + .5) < 1.2)) b.dot(x + i, -4 - height + j, shade(WATER, i < width / 2 ? .45 - j * .015 : -.25));
    }
};

const sawmill: Draw = b => {
    b.box(-10, -10, 15, 10, WOOD, true); b.roof(-13, -20, 21, 10, hex('#8a4a2a')); b.door(-5, -7, 5, 7); b.dot(2, -6, GOLD); b.dot(3, -6, GOLD);
    for (const [x, y] of [[7, -3], [11, -3], [9, -6]]) for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
        if ((i === 0 || i === 3) && (j === 0 || j === 3)) continue;
        b.dot(x + i, y + j - 1, (i === 1 || i === 2) && (j === 1 || j === 2) ? hex('#e8bd80') : hex('#7a4a22'));
    }
};

const tower: Draw = b => {
    b.box(-7, -19, 13, 19, STONE, true); b.box(-9, -23, 17, 5, shade(STONE, .1));
    for (let i = 0; i < 4; i++) b.box(-9 + i * 5, -25, 2, 2, STONE);
    b.roof(-6, -34, 11, 10, BLUE); b.door(-3, -7, 5, 7); b.dot(-1, -14, DARK); b.dot(-1, -13, DARK);
};

const windmill: Draw = b => {
    b.box(-6, -15, 12, 15, hex('#e3d6b8')); b.roof(-8, -23, 16, 8, RED); b.door(-2, -6, 4, 6);
    for (let i = 1; i < 12; i++) for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        b.dot(dx * i, -15 + dy * i, hex('#6b4526'));
        if (i > 3) { b.dot(dx * i + 1, -15 + dy * i, hex('#fbf3dc')); b.dot(dx * i + 2, -15 + dy * i, hex('#d9cba6')); }
    }
    b.box(-1, -16, 3, 3, DARK);
};

const lighthouse: Draw = b => {
    for (let j = 0; j < 22; j++) {
        const half = 4 + j * .13;
        for (let i = -half; i < half; i++) b.dot(i, -22 + j, shade(Math.floor(j / 5) % 2 ? RED : hex('#f3f0ea'), -i * .045));
    }
    b.box(-4, -27, 8, 5, hex('#ffe27a')); b.roof(-6, -32, 12, 5, DARK); b.door(-2, -5, 4, 5); b.pile(0, -2, 20, 2, hex('#777777'));
};

const temple: Draw = b => {
    b.box(-13, -3, 26, 3, STONE);
    for (let i = 0; i < 5; i++) b.box(-11 + i * 5, -14, 3, 11, hex('#ece7da'));
    b.box(-13, -16, 26, 2, STONE); b.roof(-14, -23, 28, 7, hex('#d9d2c0'));
};

const chest: Draw = b => {
    b.box(-9, -8, 18, 8, hex('#a5621f')); b.box(-9, -13, 18, 5, hex('#c47a2a')); b.box(-9, -8, 18, 1, GOLD);
    b.pile(0, -11, 15, 4, hex('#ff5a8a')); b.box(-9, -13, 2, 13, GOLD); b.box(7, -13, 2, 13, GOLD); b.box(-1, -8, 3, 4, GOLD);
};

const watchtower: Draw = b => {
    for (const x of [-6, 4]) b.box(x, -14, 2, 14, WOOD);
    for (let i = 0; i < 9; i++) { b.dot(-5 + i, -2 - i, shade(WOOD, -.2)); b.dot(4 - i, -2 - i, shade(WOOD, -.35)); }
    b.box(-8, -21, 16, 7, hex('#a86d3a'), true); b.box(-5, -19, 3, 3, DARK); b.box(2, -19, 3, 3, DARK); b.roof(-10, -28, 20, 7, hex('#6d7f3f'));
};

const castle: Draw = b => {
    for (const [x, y, width, height] of [[-19, -34, 9, 24], [10, -34, 9, 24], [-10, -40, 8, 26], [3, -40, 8, 26]]) {
        b.box(x, y, width, height, WALL, true); b.box(x - 1, y - 2, width + 2, 3, WALL); b.roof(x - 1, y - 11, width + 2, 9, BLUE);
        b.dot(x + width / 2, y + 7, DARK); b.dot(x + width / 2, y + 8, DARK);
    }
    b.box(-9, -30, 18, 22, shade(WALL, -.06), true); b.door(-4, -25, 8, 10, hex('#3b57c4')); b.box(-27, -14, 54, 13, WALL, true);
    for (let i = 0; i < 14; i++) b.box(-27 + i * 4, -16, 2, 2, WALL);
    for (const x of [-30, 22, -10, 4]) {
        b.box(x, -20, 7, 20, WALL, true); b.box(x - 1, -22, 9, 3, WALL);
        if (x === -10 || x === 4) b.roof(x - 1, -28, 9, 6, BLUE);
    }
    b.door(-3, -11, 6, 11, hex('#5b3a1e'));
};

const BUILDINGS: Record<ConditionId | 'root' | 'key', Draw> = {
    root: castle, key: chest,
    pbr: b => mine(b, hex('#ff8a3c'), hex('#7a5a50')), graham: temple, per: sawmill, ncav: crystals,
    roe: goldMine, profit: market, cash: well, tax: townHall,
    mktcap: tower, liquid: windmill, w52: lighthouse,
    clean: watchtower, outlier: watchtower, preferred: watchtower, holding: watchtower, adr: watchtower, china: watchtower,
};

export type LandFamily = keyof typeof BUILDINGS;
export const landFamily = (id: LandId) => id.split('.')[0] as LandFamily;

const sprites = new Map<LandFamily, Sprite>();
export function buildingSprite(family: LandFamily): Sprite {
    const known = sprites.get(family);
    if (known) return known;
    const b = builder();
    BUILDINGS[family](b);
    const sprite = b.done();
    sprites.set(family, sprite);
    return sprite;
}
