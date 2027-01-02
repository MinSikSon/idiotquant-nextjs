import type { Point } from './grid';
import { canvasOf, type MapArt } from './mapArt';
import { hash, noise } from './pixels';
import { CASTLE, HEX_RADIUS, HEX_WIDTH, type VeinKind } from './realm';

type Paint = CanvasRenderingContext2D;
export type Vein = { kind: VeinKind; course: readonly Point[]; middles: readonly Point[] };
type Show = Vein & { share: number; since: number; now: number; within: (draw: () => void) => void };

const OPENS_MS = 2400;
const FLASH_MS = 900;
const SEASONS = ['spring', 'spring', 'summer', 'autumn', 'autumn', 'winter'] as const;
type Season = typeof SEASONS[number];
const seasonOf = (index: number, count: number) => SEASONS[Math.round(index / (count - 1) * (SEASONS.length - 1))];

const dot = (paint: Paint, x: number, y: number, wide: number, high: number, color: string) => {
    paint.fillStyle = color;
    paint.fillRect(Math.round(x), Math.round(y), wide, high);
};
const disc = (paint: Paint, x: number, y: number, reach: number, color: string) => {
    paint.fillStyle = color;
    paint.beginPath();
    paint.arc(x, y, reach, 0, Math.PI * 2);
    paint.fill();
};
const stroke = (paint: Paint, line: readonly Point[], width: number, color: string) => {
    paint.beginPath();
    line.forEach(({ x, y }, index) => index ? paint.lineTo(x, y) : paint.moveTo(x, y));
    paint.lineWidth = width;
    paint.strokeStyle = color;
    paint.stroke();
};
const light = (paint: Paint, { x, y }: Point, reach: number, color: string, power: number) => {
    const shine = paint.createRadialGradient(x, y, 0, x, y, reach);
    shine.addColorStop(0, `rgb(${color} / ${power})`);
    shine.addColorStop(1, `rgb(${color} / 0)`);
    paint.fillStyle = shine;
    paint.fillRect(x - reach, y - reach, reach * 2, reach * 2);
};
const glowing = (paint: Paint, draw: () => void) => {
    paint.save();
    paint.globalCompositeOperation = 'lighter';
    draw();
    paint.restore();
};
const at = (course: readonly Point[], step: number) => course[Math.max(0, Math.min(course.length - 1, Math.round(step)))];
const beside = (course: readonly Point[], step: number, side: number): Point => {
    const from = at(course, step - 2), to = at(course, step + 2), far = Math.hypot(to.x - from.x, to.y - from.y) || 1, here = at(course, step);
    return { x: here.x - (to.y - from.y) / far * side, y: here.y + (to.x - from.x) / far * side };
};

const GRAIN = 2;
const grain = (paint: Paint, x: number, y: number, color: string) => dot(paint, x, y, GRAIN, GRAIN, color);
const eachGrain = ({ x: middleX, y: middleY }: Point, draw: (x: number, y: number) => void) => {
    for (let y = -HEX_RADIUS; y < HEX_RADIUS; y += GRAIN) for (let x = -HEX_WIDTH / 2; x < HEX_WIDTH / 2; x += GRAIN) {
        if (Math.abs(y) + Math.abs(x) / Math.sqrt(3) < HEX_RADIUS) draw(Math.floor((middleX + x) / GRAIN) * GRAIN, Math.floor((middleY + y) / GRAIN) * GRAIN);
    }
};
const pick = (colors: readonly string[], share: number) => colors[Math.floor(share * colors.length)];

const LAVA_HEATS = [[1, '#ffe37a'], [.68, '#ffb531'], [.36, '#f5741a'], [.1, '#c93a10'], [0, '#6d1a0c'], [-.28, '#1d100e']] as const;
const lavaDepth = (x: number, y: number, strength: number) => {
    const crack = Math.min(Math.abs(noise(x / 30, y / 24, 71) - .5), Math.abs(noise(x / 26 + 9, y / 30, 72) - .5) * 1.25);
    return Math.max((.012 + strength * .05 - crack) * 22, (noise(x / 34, y / 26, 73) - .84 + strength * .2) * 9);
};
const SEASON_GROUND: Record<Season, (patch: number, roll: number) => string | undefined> = {
    spring: (patch, roll) => patch > .44 ? pick(['#7cc35a', '#f7b6d0', '#ffd6e6', '#f090b8'], roll) : roll > .5 ? '#79bf58' : '#69b04c',
    summer: (patch, roll) => roll > .93 ? '#ffe45a' : pick(['#2f9b34', '#3bb03c', '#57c64a'], Math.min(.99, patch)),
    autumn: (patch, roll) => patch > .36 ? pick(['#8a4517', '#b8601c', '#d9822b', '#e8a53a', '#a63a1c'], roll) : undefined,
    winter: (patch, roll) => patch < .3 ? '#a9bdd6' : roll > .8 ? '#ffffff' : roll > .3 ? '#eaf2fb' : '#d3e1f0',
};

const GROUND: Record<VeinKind, (paint: Paint, vein: Vein) => void> = {
    lava(paint, { middles }) {
        const end = middles.at(-1)!, volcano = [1, 2].map(step => ({ x: end.x - HEX_WIDTH * step, y: end.y }));
        [...middles, ...volcano].forEach((middle, index) => eachGrain(middle, (x, y) => {
            const strength = Math.min(1, (CASTLE.y - 40 - y) / 420);
            if (strength < .1) return;
            const depth = lavaDepth(x, y, strength), heat = LAVA_HEATS.find(([from]) => depth > from);
            if (heat) grain(paint, x, y, heat[1]);
            else if (index && hash(x, y, 4) > .5) grain(paint, x, y, 'rgb(40 18 14 / 40%)');
        }));
    },
    railway(paint, { course, middles }) {
        for (const middle of middles) eachGrain(middle, (x, y) => {
            if (Math.abs(noise(x / 24, y / 15, 81) - .5) < .026 && hash(x, y, 5) > .28) grain(paint, x, y, pick(['#8a5a10', '#d9951a', '#ffc933', '#fff0a0'], hash(x, y, 6)));
        });
        const across = (step: number, reach: number) => [beside(course, step, -reach), beside(course, step, reach)];
        for (let step = 0; step < course.length; step++) stroke(paint, across(step, 16), 6, '#6a5a48');
        for (let step = 0; step < course.length; step += 3) {
            stroke(paint, across(step, 14), 7, '#2b1a0e');
            stroke(paint, across(step, 13), 4.5, '#8f5a2b');
        }
        for (const side of [-8, 8]) {
            const rail = course.map((_, step) => beside(course, step, side));
            for (const [width, color] of [[6, '#23262e'], [3.6, '#8b97a8'], [1.4, '#eef4fb']] as const) stroke(paint, rail, width, color);
        }
    },
    crystal(paint, { middles }) {
        for (const middle of middles) eachGrain(middle, (x, y) => {
            if (Math.abs(noise(x / 20 + y / 34, y / 20, 91) - .5) < .022) grain(paint, x, y, hash(x, y, 2) > .5 ? '#7fe9ff' : '#a06bff');
            else if (hash(x, y, 3) > .62) grain(paint, x, y, 'rgb(74 44 150 / 42%)');
        });
    },
    ghosts(paint, { middles }) {
        for (const middle of middles) eachGrain(middle, (x, y) => {
            if (noise(x / 40, y / 18, 95) > .52 && hash(x, y, 3) > .5) grain(paint, x, y, 'rgb(40 120 132 / 34%)');
        });
    },
    seasons(paint, { middles }) {
        middles.forEach((middle, index) => eachGrain(middle, (x, y) => {
            const color = SEASON_GROUND[seasonOf(index, middles.length)](noise(x / 16, y / 12, 96), hash(x, y, 7));
            if (color) grain(paint, x, y, color);
        }));
    },
};

export function paintVeinGround(paint: Paint, vein: Vein) {
    paint.save();
    paint.lineCap = 'butt';
    GROUND[vein.kind](paint, vein);
    paint.restore();
}

const STAMP = { width: 88, height: 84 };
const stamps = new Map<string, HTMLCanvasElement>();
function stampOf(key: string, draw: (paint: Paint) => void) {
    const known = stamps.get(key);
    if (known) return known;
    const [canvas, paint] = canvasOf(STAMP.width, STAMP.height);
    paint.translate(STAMP.width / 2, STAMP.height - 6);
    draw(paint);
    stamps.set(key, canvas);
    return canvas;
}
const putStamp = (paint: Paint, stamp: HTMLCanvasElement, { x, y }: Point, grown = 1) =>
    paint.drawImage(stamp, Math.round(x) - STAMP.width / 2, Math.round(y) + 6 * grown - STAMP.height * grown, STAMP.width, STAMP.height * grown);

const PRISMS = [['#5a2fb0', '#8d5cf0', '#c6a2ff'], ['#1c6fa8', '#38b6e6', '#9cf0ff'], ['#a02c8a', '#e65cc6', '#ffb0ea']] as const;
const PRISM_LIGHTS = ['150 90 255', '60 190 255', '255 90 210'];
function prism(paint: Paint, x: number, foot: number, wide: number, tall: number, lean: number, [dark, mid, bright]: readonly string[]) {
    for (let up = 0; up < tall; up += 2) {
        const tip = Math.max(0, (up - tall * .72) / (tall * .28)), half = wide / 2 * (1 - tip) * (.84 + Math.min(1, up / tall * 2) * .16), left = x + lean * up - half, y = foot - up;
        if (half < 1) continue;
        dot(paint, left - 2, y, half * 2 + 4, 2, '#1c1038');
        dot(paint, left, y, half * .7, 2, bright);
        dot(paint, left + half * .7, y, half * .6, 2, mid);
        dot(paint, left + half * 1.3, y, half * .7, 2, dark);
        dot(paint, left + half * .26, y, 2, 2, '#ffffff');
    }
}
const crystalStamp = (tall: number, hue: number) => stampOf(`crystal-${tall}-${hue}`, paint => {
    prism(paint, -11, -2, 13, tall * .6, -.22, PRISMS[(hue + 1) % PRISMS.length]);
    prism(paint, 12, -1, 12, tall * .5, .28, PRISMS[hue]);
    prism(paint, 0, 0, tall > 60 ? 21 : 15, tall, .03, PRISMS[hue]);
});
const crystalSpots = (middles: readonly Point[]) => middles.flatMap(({ x, y }, index) => {
    const side = index % 2 ? 1 : -1;
    return [
        { x: x + side * 43, y: y + 30, tall: 74, hue: index % PRISMS.length, isMirror: true },
        { x: x - side * 46, y: y + 20, tall: 42, hue: (index + 1) % PRISMS.length, isMirror: false },
    ];
});
const RAINBOW = ['255 80 80', '255 170 50', '255 240 80', '90 240 120', '80 170 255', '180 100 255'];
const RAY = 190;

const LEAVES: Record<Season, readonly string[]> = {
    spring: ['#a8436e', '#e57aa8', '#f8aecb', '#ffe2ee'], summer: ['#14531f', '#24842f', '#3fae3c', '#8be05a'],
    autumn: ['#7c2610', '#c44a16', '#ec8526', '#ffc84a'], winter: ['#7189a6', '#c5d6e8', '#eaf3fc', '#ffffff'],
};
const SEASON_LIGHTS: Record<Season, string> = { spring: '255 140 190', summer: '255 230 90', autumn: '255 130 30', winter: '150 200 255' };
const FALLING: Record<Exclude<Season, 'summer'>, readonly string[]> = { spring: ['#ffd0e2', '#f58ab4'], autumn: ['#ffb13a', '#d9481c'], winter: ['#ffffff', '#ffffff'] };
const CROWN = [[0, -39, 16], [-11, -30, 11], [11, -31, 11], [0, -27, 13]] as const;
const treeStamp = (season: Season) => stampOf(`tree-${season}`, paint => {
    dot(paint, -4, -23, 8, 25, '#2e1a12');
    dot(paint, -2, -23, 4, 24, '#7a4a2c');
    for (const [middleX, middleY, reach] of CROWN) for (let down = -reach; down < reach; down += 2) for (let right = -reach; right < reach; right += 2) {
        const far = Math.hypot(right, down);
        if (far >= reach) continue;
        const isEdge = far > reach - 2.6 && down > 0, tone = 1 + Math.floor(hash(right + middleX, down + middleY, 3) * 1.6 + (down + right < -4 ? 1.3 : 0));
        dot(paint, middleX + right, middleY + down, 2, 2, LEAVES[season][isEdge ? 0 : Math.min(3, tone)]);
    }
});
const snowmanStamp = () => stampOf('snowman', paint => {
    for (const [y, reach] of [[-8, 11], [-24, 8]]) {
        disc(paint, 0, y, reach + 2, '#5d7390');
        disc(paint, 0, y, reach, '#fbfdff');
    }
    for (const [x, y, wide, high, color] of [[-4, -27, 2, 3, '#1b1f28'], [2, -27, 2, 3, '#1b1f28'], [-1, -23, 8, 3, '#ff8a2a'], [-8, -17, 16, 4, '#d23b3b']] as const) dot(paint, x, y, wide, high, color);
});

const GHOST = ['....aaaaa....', '..aabbbbbaa..', '.abbbbbbbbba.', '.abbkbbbkbba.', 'abbbkbbbkbbba', 'abbbbbbbbbbba', 'abbbbkkbbbbba', 'abbbbkkbbbbba', 'abbbbbbbbbbba', '.abbbbbbbbba.', '.abbabbabbba.', '..aa.aa.aaa..'];
const GHOST_COLORS: Record<string, string> = { a: '#5cc9d8', b: '#e2fffb', k: '#163848' };
const ghostStamp = (size: number) => stampOf(`ghost-${size}`, paint => GHOST.forEach((row, down) => [...row].forEach((key, across) => {
    if (key !== '.') dot(paint, (across - 6) * size, (down - GHOST.length) * size, size, size, GHOST_COLORS[key]);
})));
function drawLantern(paint: Paint, { x, y }: Point) {
    for (const [left, top, wide, high, color] of [[-1, -20, 2, 7, '#2a1c18'], [-7, -14, 14, 15, '#2a1c18'], [-5, -12, 10, 11, '#ff9a2e'], [-3, -10, 6, 7, '#fff0a8']] as const) dot(paint, x + left, y + top, wide, high, color);
}
function drawLamp(paint: Paint, { x, y }: Point, isLit: boolean) {
    for (const [left, top, wide, high, color] of [
        [-4, -18, 8, 20, '#20242c'], [-2, -16, 4, 16, '#7c8794'], [-9, -32, 18, 15, '#20242c'], [-6, -29, 12, 9, isLit ? '#7ffff0' : '#4b555f'], [-12, -37, 24, 6, '#20242c'], [-10, -36, 20, 3, '#98a4b2'],
    ] as const) dot(paint, x + left, y + top, wide, high, color);
}

const ENGINE = [
    [-26, -36, 24, 32, '#1b1512'], [-24, -34, 20, 28, '#b3261e'], [-24, -34, 20, 5, '#e8503c'], [-20, -27, 12, 10, '#ffe08a'], [-30, -40, 32, 6, '#1b1512'], [-28, -39, 28, 3, '#f2b632'],
    [-4, -24, 32, 20, '#1b1512'], [-3, -22, 29, 15, '#2f5f9e'], [-3, -22, 29, 4, '#6fa5dd'], [14, -38, 10, 15, '#1b1512'], [16, -36, 6, 12, '#4a4a55'], [12, -40, 14, 5, '#f2b632'],
    [26, -19, 6, 9, '#ffe98a'], [26, -8, 10, 7, '#1b1512'], [-26, -6, 54, 4, '#f2b632'],
] as const;
const CAR_GAPS = [0, 11, 20, 29, 38];
function drawEngine(paint: Paint, { x, y }: Point, facing: number) {
    paint.save();
    paint.translate(Math.round(x), Math.round(y));
    paint.scale(facing, 1);
    for (const [left, top, wide, high, color] of ENGINE) dot(paint, left, top, wide, high, color);
    for (const wheel of [-18, -2, 14]) {
        disc(paint, wheel, -1, 8, '#1b1512');
        disc(paint, wheel, -1, 5, '#d23b2b');
        dot(paint, wheel - 1, -2, 3, 3, '#ffe08a');
    }
    paint.restore();
}

const SHOWS: Record<VeinKind, (paint: Paint, art: MapArt, show: Show) => void> = {
    lava(paint, _, { middles, now, share, since, within }) {
        const end = middles.at(-1)!, crater = { x: end.x - HEX_WIDTH * 1.5, y: end.y - 82 };
        within(() => glowing(paint, () => middles.forEach((middle, index) => {
            if (share * middles.length > index) light(paint, { x: middle.x, y: middle.y + 10 }, 92, '255 84 14', (.2 + index * .05) * (.8 + Math.sin(now / 420 + index) * .2));
        })));
        glowing(paint, () => {
            light(paint, crater, 130, '255 120 20', .6);
            light(paint, { x: crater.x, y: crater.y - 46 }, 58, '255 190 60', .55);
        });
        for (let bomb = 0; bomb < 26; bomb++) {
            const time = now / (900 + hash(bomb, 1, 1) * 700) + hash(bomb, 2, 1), age = time % 1, size = bomb % 4 ? 6 : 10;
            const aim = (hash(bomb, 3, Math.floor(time)) - .5) * 210, high = 70 + hash(bomb, 4, 1) * 90;
            const flown = (part: number) => ({ x: crater.x + aim * part, y: crater.y - high * 4 * part * (1 - part) + part * part * 70 }), { x, y } = flown(age);
            for (const back of [.06, .03]) { const trail = flown(Math.max(0, age - back)); dot(paint, trail.x - 2, trail.y - 2, 5, 5, '#c93a10'); }
            dot(paint, x - size / 2 - 1, y - size / 2 - 1, size + 2, size + 2, '#7a1d0c');
            dot(paint, x - size / 2, y - size / 2, size, size, '#ff8a1e');
            dot(paint, x - 2, y - 2, 4, 4, '#ffe98a');
        }
        for (let up = 0; up < 46; up += 2) {
            const wide = 9 + up * .28 + Math.sin(now / 90 + up / 5) * 3;
            dot(paint, crater.x - wide / 2, crater.y - up, wide, 2, '#ff7a18');
            dot(paint, crater.x - wide / 4, crater.y - up, wide / 2, 2, '#ffe27a');
        }
        for (let puff = 0; puff < 9; puff++) {
            const age = (now / 4200 + puff / 9) % 1, size = Math.round(6 + age * 17) * 2;
            paint.globalAlpha = (1 - age) * .62;
            dot(paint, crater.x + Math.sin(puff * 2) * 16 + age * 36 - size / 2, crater.y - 48 - age * 110 - size / 2, size, size, puff % 2 ? '#4a3b3b' : '#6b5651');
        }
        for (let ember = 0; ember < 46; ember++) {
            const middle = middles[1 + ember % (middles.length - 1)], time = now / 2100 + hash(ember, 5, 1), age = time % 1;
            paint.globalAlpha = 1 - age;
            dot(paint, middle.x + (hash(ember, 6, Math.floor(time)) - .5) * 104, middle.y + 50 - hash(ember, 7, 1) * 60 - age * 60, 4, 4, ember % 3 ? '#ffb13a' : '#ff6a1a');
        }
        paint.globalAlpha = 1;
        if (share === 1 && since < FLASH_MS) glowing(paint, () => light(paint, crater, 340, '255 150 40', .8 * (1 - since / FLASH_MS)));
    },
    railway(paint, art, { course, now, share, since }) {
        const last = course.length - 1, cycle = share < 1 ? share * last : (last + Math.min(since, now) / 95) % (last * 2), isOutward = cycle < last;
        const engineStep = isOutward ? cycle : last * 2 - cycle, heading = isOutward ? 1 : -1;
        const cars = CAR_GAPS.map(gap => ({ gap, step: engineStep - gap * heading })).filter(({ step }) => step >= 0 && step <= last)
            .map(({ gap, step }) => ({ gap, point: at(course, step), facing: (at(course, step + 3).x < at(course, step - 3).x ? -1 : 1) * heading }));
        for (const { gap, point: { x, y }, facing } of cars.sort((a, b) => a.point.y - b.point.y)) {
            const jolt = Math.sin(now / 60 + gap) * .8;
            if (gap) { art.drawPlain(paint, { name: 'cartA', x, y: y + 8 + jolt, size: .8 }); continue; }
            drawEngine(paint, { x, y: y + 2 + jolt }, facing);
            for (let puff = 0; puff < 7; puff++) {
                const age = (now / 1300 + puff / 7) % 1, size = Math.round(3.5 + age * 8.5) * 2;
                paint.globalAlpha = (1 - age) * .85;
                dot(paint, x + facing * (19 - age * 44) - size / 2, y - 42 - age * 40 - size / 2, size, size, puff % 2 ? '#f5f1e8' : '#d8d2c6');
            }
            paint.globalAlpha = 1;
            glowing(paint, () => light(paint, { x: x + facing * 40, y: y - 12 }, 52, '255 226 120', .55));
        }
        for (let spark = 0; spark < 26; spark++) {
            const time = now / 1000 + hash(spark, 1, 4) * 9, turn = Math.floor(time), { x, y } = at(course, hash(spark, 2, turn) * last), size = Math.sin(time % 1 * Math.PI) * 8;
            const middleX = x + (hash(spark, 3, turn) - .5) * 80, middleY = y + (hash(spark, 4, turn) - .7) * 76;
            dot(paint, middleX - size, middleY, size * 2, 2, '#fffbd0');
            dot(paint, middleX, middleY - size, 2, size * 2, '#fffbd0');
        }
    },
    crystal(paint, _, { middles, now, share, within }) {
        const spots = crystalSpots(middles), grownCount = spots.length * share, mirrors = spots.filter(spot => spot.isMirror);
        within(() => glowing(paint, () => spots.forEach((spot, index) => {
            if (index < grownCount) light(paint, { x: spot.x, y: spot.y - spot.tall / 2 }, spot.tall, PRISM_LIGHTS[spot.hue], .38 + Math.sin(now / 600 + index) * .1);
        })));
        for (const [index, spot] of [...spots.entries()].sort(([, a], [, b]) => a.y - b.y)) {
            const grown = Math.min(1, grownCount - index);
            if (grown > 0) putStamp(paint, crystalStamp(spot.tall, spot.hue), spot, 1 - (1 - grown) ** 3);
        }
        const tops = mirrors.slice(0, Math.floor(share * mirrors.length)).map(({ x, y, tall }) => ({ x: x + 2, y: y - tall * .68 })), end = tops.at(-1);
        if (!end) return;
        glowing(paint, () => {
            paint.lineJoin = 'bevel';
            for (const [width, color] of [[17, 'rgb(150 80 255 / 26%)'], [9, 'rgb(90 210 255 / 50%)'], [3.4, 'rgb(255 255 255 / 92%)']] as const) stroke(paint, tops, width, color);
            tops.forEach((top, index) => light(paint, top, 24 + Math.sin(now / 200 + index) * 5, '225 245 255', .9));
            if (share === 1) RAINBOW.forEach((color, ray) => {
                const angle = -2.35 + ray * .17, far = (turn: number) => [end.x + Math.cos(angle + turn) * RAY, end.y + Math.sin(angle + turn) * RAY] as const;
                const fade = paint.createLinearGradient(end.x, end.y, ...far(0));
                fade.addColorStop(0, `rgb(${color} / 85%)`);
                fade.addColorStop(1, `rgb(${color} / 0%)`);
                paint.fillStyle = fade;
                paint.beginPath();
                paint.moveTo(end.x, end.y);
                paint.lineTo(...far(-.085));
                paint.lineTo(...far(.085));
                paint.fill();
            });
        });
    },
    ghosts(paint, _, { course, now, share, since, within }) {
        const last = course.length - 1, lead = share < 1 ? share * last : (Math.min(since, now) / 130 + last) % (last + 72);
        const lamps = Array.from({ length: Math.floor((last - 6) / 15) + 1 }, (_, index) => ({ step: 6 + index * 15, post: beside(course, 6 + index * 15, index % 2 ? 24 : -24) }));
        for (const [index, { step, post }] of lamps.entries()) {
            const isLit = share === 1 || step < lead;
            drawLamp(paint, post, isLit);
            if (isLit) within(() => glowing(paint, () => light(paint, { x: post.x, y: post.y - 24 }, 46, '60 230 220', .5 + Math.sin(now / 260 + index) * .1)));
        }
        const parade = Array.from({ length: 7 }, (_, index) => ({ index, step: lead - index * 12 })).filter(({ step }) => step >= 0 && step <= last)
            .map(({ index, step }) => ({ index, point: at(course, step), facing: at(course, step + 3).x < at(course, step - 3).x ? -1 : 1 })).sort((a, b) => a.point.y - b.point.y);
        for (const { index, point, facing } of parade) {
            const body = { x: point.x, y: point.y - 2 + Math.sin(now / 300 + index * 1.4) * 4 };
            glowing(paint, () => light(paint, { x: body.x, y: body.y - 16 }, 34, '80 220 230', .2));
            paint.globalAlpha = .9;
            putStamp(paint, ghostStamp(index ? 2 : 3), body);
            paint.globalAlpha = 1;
            if (index % 2) continue;
            const lantern = { x: body.x + facing * (index ? 20 : 27), y: body.y - 2 };
            drawLantern(paint, lantern);
            glowing(paint, () => light(paint, { x: lantern.x, y: lantern.y - 7 }, 34, '255 150 50', .7));
        }
        within(() => {
            paint.fillStyle = 'rgb(191 245 245 / 13%)';
            for (let mist = 0; mist < 16; mist++) {
                const { x, y } = at(course, (mist / 16 * last + now / 400) % last);
                paint.beginPath();
                paint.ellipse(x + Math.sin(now / 1900 + mist) * 26, y + 10, 46, 9, 0, 0, Math.PI * 2);
                paint.fill();
            }
        });
    },
    seasons(paint, _, { middles, now, share, within }) {
        middles.forEach(({ x, y }, index) => {
            if (share * middles.length <= index) return;
            const season = seasonOf(index, middles.length), tree = treeStamp(season);
            putStamp(paint, tree, { x: x - 42, y: y + 28 });
            putStamp(paint, tree, { x: x + 43, y: y + 24 });
            if (season === 'winter') putStamp(paint, snowmanStamp(), { x: x + 20, y: y + 54 });
            within(() => {
                glowing(paint, () => light(paint, { x, y }, 84, SEASON_LIGHTS[season], .15));
                if (season === 'summer') for (let fly = 0; fly < 9; fly++) {
                    const time = now / 2600 + hash(fly, index, 1), spot = { x: x + (hash(fly, index, 2 + Math.floor(time)) - .5) * 104, y: y - 30 + hash(fly, index, 9) * 80 + Math.sin(now / 500 + fly) * 7 };
                    paint.globalAlpha = Math.sin(time % 1 * Math.PI);
                    dot(paint, spot.x, spot.y, 4, 4, '#faff9a');
                    glowing(paint, () => light(paint, spot, 13, '230 255 90', .7));
                } else for (let flake = 0; flake < 22; flake++) {
                    const time = now / 3600 + hash(flake, index, 1), age = time % 1, drift = (hash(flake, index, 2 + Math.floor(time)) - .5) * 104 + Math.sin(age * 7 + flake) * 8;
                    paint.globalAlpha = Math.sin(age * Math.PI);
                    dot(paint, x + drift, y - 60 + age * 112, season === 'winter' ? 4 : 5, season === 'winter' ? 4 : 3, FALLING[season][flake % 2]);
                }
            });
        });
    },
};

export function drawVeins(paint: Paint, art: MapArt, { veins, shape }: { veins: readonly Vein[]; shape: Path2D }, now: number, openedAt: ReadonlyMap<VeinKind, number>) {
    const within = (draw: () => void) => {
        paint.save();
        paint.clip(shape);
        draw();
        paint.restore();
    };
    for (const vein of veins) {
        const age = now - (openedAt.get(vein.kind) ?? -Infinity);
        if (age < 0) continue;
        paint.save();
        SHOWS[vein.kind](paint, art, { ...vein, now, within, share: Math.min(1, age / OPENS_MS), since: age - OPENS_MS });
        paint.restore();
    }
}
