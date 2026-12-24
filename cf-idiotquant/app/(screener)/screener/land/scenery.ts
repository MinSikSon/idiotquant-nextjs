import { BIOMES, type Biome } from './biomes';
import { hash, hex, noise, shade, type Color } from './pixels';

type Plant = (x: number, y: number, color: Color) => void;

const TRUNK: Color = [70, 42, 20];
const SNOW: Color = [240, 246, 255];
const PALM_LIGHT: Color = [96, 178, 70];
const PALM_DARK: Color = [48, 128, 54];
const FLAT_HILLS: ReadonlySet<Biome> = new Set(['mesa', 'canyon']);
const SNOWCAPS: ReadonlySet<Biome> = new Set(['taiga', 'snow']);
const FRONDS = [[0, 0], [-1, -1], [-2, -1], [-3, 0], [-4, 1], [1, -1], [2, -1], [3, 0], [4, 1], [-1, 1], [-2, 2], [1, 1], [2, 2], [0, -2], [-1, -3], [1, -3]] as const;
const MUSHROOM_CAP = [2, 4, 5, 5, 5, 4];
const BOULDER = [2, 3, 4, 5, 5, 6, 6, 5];
const VOLCANO_ROCK = hex('#5b4340');
const LAVA = ['#ffd24a', '#ff8a1e', '#e2491a'].map(hex);
const LAVA_STREAMS = [{ lane: 0, width: 3.6, from: 4 }, { lane: -15, width: 2.4, from: 12 }, { lane: 17, width: 2.6, from: 12 }];
const CRATER = .2;
const LAKE = { deep: hex('#2f7f8c'), light: hex('#8cd2d0'), shore: hex('#3c5a40') };
const LILY_PADS = [[-14, -10, 6, true], [8, -14, 5, false], [14, 2, 7, true], [-6, 6, 7, false], [-17, 8, 4, false], [4, 17, 6, true], [-8, 19, 4, false]] as const;
const LOTUS = [[0, -3], [-1, -2], [0, -2], [1, -2], [-3, -1], [-2, -1], [-1, -1], [0, -1], [1, -1], [2, -1], [3, -1], [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0]] as const;

export function sceneryBrush(plant: Plant) {
    const hill = (cx: number, base: number, width: number, height: number, biome: Biome) => {
        const flat = FLAT_HILLS.has(biome), { hill: color, ground } = BIOMES[biome];
        const seed = (cx * 31 + base) | 0, depth = width * .5;
        const rise = (u: number, v: number) => {
            const slope = 1 - Math.sqrt((2 * u / width) ** 2 + (2 * v / depth) ** 2);
            if (flat) return slope <= .12 ? 0 : height * Math.min(1, slope * 2.6) * (.92 + .1 * noise(u / 5, v / 5, seed));
            return slope <= 0 ? 0 : height * slope ** .75 * (.55 + .7 * Math.abs(noise(u / 4.2 + 9, v / 5 + u / 9, seed) * 2 - 1));
        };
        for (let v = -depth / 2; v <= depth / 2; v++) for (let u = -width / 2; u <= width / 2; u++) {
            const top = rise(u, v);
            if (top <= .4) continue;
            const slant = (rise(u + 1, v) - rise(u - 1, v)) * .17 + (rise(u, v + 1) - rise(u, v - 1)) * .07;
            const light = Math.max(-.62, Math.min(.5, slant)) + (hash(u | 0, v | 0, seed) - .5) * .16;
            const rock = flat ? ground[Math.floor(top / 3) % 4] : SNOWCAPS.has(biome) && top > height * .55 ? SNOW : color;
            for (let y = base + v - top; y <= base + v; y++) plant(cx + u, y, shade(rock, light - .05));
        }
    };
    const pine = (x: number, y: number, leaf: Color, tip?: Color) => {
        for (let i = 0; i < 11; i++) {
            const width = Math.round(i < 1 ? 0 : 1 + ((i % 4) + i / 3.2) * .62);
            for (let u = -width; u <= width; u++) plant(x + u, y - 13 + i, Math.abs(u) === width && i > 1 ? shade(leaf, u < 0 ? -.3 : -.65)
                : tip && hash(x + u, y + i, 4) > .55 && i < 9 ? tip : shade(leaf, (u < 0 ? .25 : -.2) + (hash(x + u, y + i, 3) - .5) * .4));
        }
        plant(x, y - 2, TRUNK); plant(x, y - 1, TRUNK);
    };
    const oak = (x: number, y: number, leaf: Color) => {
        for (let j = -4; j <= 4; j++) for (let u = -4; u <= 4; u++) {
            const reach = u * u + j * j * .95;
            if (reach <= 17) plant(x + u, y - 8 + j, reach > 12.5 ? shade(leaf, u + j < 0 ? -.35 : -.68) : shade(leaf, -(u + j) * .055 + (hash(x + u, y + j, 3) - .5) * .55));
        }
        for (let i = 0; i < 4; i++) { plant(x, y - i, [92, 58, 28]); plant(x + 1, y - i, [58, 36, 18]); }
    };
    const deadTree = (x: number, y: number, bark: Color) => {
        for (let i = 0; i < 9; i++) plant(x + (i > 5 ? i & 1 : 0), y - i, bark);
        for (const [dx, dy] of [[-1, -4], [-2, -5], [-3, -6], [1, -5], [2, -6], [3, -7], [-1, -8], [-2, -9]]) plant(x + dx, y + dy, bark);
    };
    const cactus = (x: number, y: number) => {
        const green: Color = [58, 128, 62];
        for (let i = 0; i < 10; i++) { plant(x, y - i, shade(green, .25)); plant(x + 1, y - i, shade(green, -.3)); }
        for (const [dx, dy] of [[-1, 4], [-2, 4], [-2, 5], [-2, 6], [2, 5], [3, 5], [3, 6], [3, 7]]) plant(x + dx, y - dy, shade(green, dx < 0 ? .15 : -.25));
    };
    const stump = (x: number, y: number) => {
        for (let i = 0; i < 6; i++) for (let u = -1; u <= 2; u++) plant(x + u, y - i, i === 5 ? [120, 92, 74] : u === 2 ? [18, 15, 15] : [48, 38, 36]);
    };
    const palm = (x: number, y: number) => {
        for (let i = 0; i < 10; i++) {
            const lean = Math.round((i / 10) ** 2 * 3);
            plant(x + lean, y - i, [150, 104, 56]); plant(x + lean + 1, y - i, [98, 64, 34]);
        }
        for (const [dx, dy] of FRONDS) { plant(x + 3 + dx, y - 10 + dy, dx < 0 ? PALM_LIGHT : PALM_DARK); plant(x + 3 + dx, y - 9 + dy, shade(PALM_DARK, -.3)); }
    };
    const bamboo = (x: number, y: number) => {
        for (const [dx, tall] of [[-3, 10], [0, 13], [3, 9]]) for (let i = 0; i < tall; i++) {
            plant(x + dx, y - i, i % 4 === 3 ? [58, 104, 40] : [150, 200, 84]); plant(x + dx + 1, y - i, [70, 126, 48]);
            if (i > 5 && i % 3 === 0) { plant(x + dx + (i & 1 ? 2 : -1), y - i, [110, 176, 66]); plant(x + dx + (i & 1 ? 3 : -2), y - i + 1, [64, 128, 48]); }
        }
    };
    const crystal = (x: number, y: number) => {
        for (const [dx, tall, half] of [[-3, 7, 1], [1, 12, 2], [5, 5, 1]]) for (let i = 0; i < tall; i++) {
            const width = Math.min(half, Math.floor((tall - i) / 2));
            for (let u = -width; u <= width; u++) plant(x + dx + u, y - i, u === -width ? [236, 250, 255] : u === width ? [70, 132, 186] : [150, 210, 240]);
        }
    };
    const mushroom = (x: number, y: number) => {
        for (let i = 0; i < 5; i++) { plant(x, y - i, [226, 214, 196]); plant(x + 1, y - i, [160, 146, 150]); }
        MUSHROOM_CAP.forEach((width, j) => {
            for (let u = -width; u <= width; u++) plant(x + u, y - 10 + j, Math.abs(u) === width || j === 5 ? [62, 26, 92] : (u * 3 + j * 5 + 30) % 9 < 2 ? [240, 214, 255] : u < 0 ? [178, 92, 214] : [132, 62, 176]);
        });
    };
    const reeds = (x: number, y: number) => {
        for (const [dx, tall] of [[-4, 7], [-2, 11], [0, 9], [2, 12], [4, 8]]) for (let i = 0; i < tall; i++) {
            plant(x + dx + (i > 6 ? 1 : 0), y - i, i > tall - 4 ? [122, 74, 36] : dx < 0 ? [170, 186, 88] : [112, 136, 58]);
        }
    };
    const boulder = (x: number, y: number) => BOULDER.forEach((width, j) => {
        for (let u = -width; u <= width; u++) plant(x + u, y - 7 + j, Math.abs(u) === width || j === 7 ? [52, 54, 62] : u + j < 1 ? [196, 200, 206] : u > 2 ? [98, 102, 110] : [146, 150, 158]);
    });

    const GROWS: Record<Biome, (x: number, y: number, pick: number) => void> = {
        meadow: (x, y, pick) => pick < .25 ? pine(x, y, [38, 92, 110]) : oak(x, y, [58, 146, 52]),
        maple: (x, y, pick) => oak(x, y, pick < .4 ? [236, 110, 34] : pick < .75 ? [206, 56, 36] : [232, 176, 48]),
        wheat: (x, y) => oak(x, y, [120, 158, 52]),
        ash: (x, y, pick) => pick < .45 ? stump(x, y) : deadTree(x, y, [20, 18, 18]),
        lava: (x, y) => deadTree(x, y, [26, 20, 20]),
        magma: (x, y) => deadTree(x, y, [14, 10, 10]),
        dune: cactus,
        oasis: palm,
        mesa: cactus,
        taiga: (x, y, pick) => pine(x, y, [36, 88, 66], pick < .5 ? [226, 238, 246] : undefined),
        snow: (x, y) => pine(x, y, [48, 96, 104], [238, 246, 255]),
        glacier: crystal,
        reed: reeds,
        swamp: (x, y, pick) => pick < .5 ? oak(x, y, [76, 118, 66]) : deadTree(x, y, [44, 40, 34]),
        gloom: mushroom,
        waste: (x, y, pick) => pick < .5 ? cactus(x, y) : deadTree(x, y, [84, 40, 24]),
        canyon: (x, y) => deadTree(x, y, [84, 40, 24]),
        coast: boulder,
        furrow: (x, y, pick) => pine(x, y, pick < .6 ? [36, 104, 56] : [38, 92, 110]),
        bamboo,
        blossom: (x, y, pick) => oak(x, y, pick < .7 ? [244, 160, 190] : [250, 200, 214]),
        beach: (x, y, pick) => oak(x, y, pick < .5 ? [118, 160, 62] : [84, 142, 60]),
    };

    const volcano = (cx: number, base: number, width: number, height: number) => {
        const side = (up: number, seed: number) => Math.round(width / 2 * (CRATER + (1 - CRATER) * (1 - up / height) ** 1.25) + (noise(up / 5, seed, 12) - .5) * 5);
        for (let up = 0; up <= height; up++) {
            const left = side(up, 3), right = side(up, 8), spread = (1 - up / height) * 1.5;
            for (let u = -left; u <= right; u++) {
                const grain = hash(u + 200, up, 7), lit = u < (noise(up / 6, 1, 12) - .5) * 14 ? .18 : -.27;
                const molten = LAVA_STREAMS.some(stream => up > stream.from && Math.abs(u - stream.lane * spread - (noise(up / 6, stream.lane, 33) - .5) * 9) < stream.width * (.55 + spread * .4));
                const edge = u === -left || u === right || -u >= side(up + 1, 3) || u >= side(up + 1, 8);
                if (up < 5 && grain > up / 5 + .1) continue;
                plant(cx + u, base - up - Math.round(Math.abs(u) / width * 4), edge ? [22, 18, 22] : molten ? LAVA[grain > .7 ? 0 : grain > .3 ? 1 : 2]
                    : shade(VOLCANO_ROCK, lit + (noise(u / 5 + up / 16, up / 13, 12) - .5) * .75 + (grain - .5) * .16));
            }
        }
        for (let v = -4; v <= 4; v++) for (let u = -10; u <= 10; u++) {
            const reach = Math.hypot(u / 10, v / 4);
            if (reach <= 1) plant(cx + u, base - height + v, reach > .78 ? [44, 30, 30] : LAVA[reach > .5 ? 2 : 0]);
        }
    };
    const lotusLake = (cx: number, cy: number, rx: number, ry: number) => {
        for (let v = -ry - 3; v <= ry + 3; v++) for (let u = -rx - 3; u <= rx + 3; u++) {
            const reach = Math.hypot(u / rx, v / ry) + (noise((cx + u) / 6, (cy + v) / 6, 91) - .5) * .32;
            if (reach > 1) continue;
            plant(cx + u, cy + v, reach > .9 ? shade(LAKE.shore, v < 0 ? -.3 : .1) : reach > .8 ? shade(LAKE.deep, v < 0 ? -.35 : .25)
                : noise((cx + u) / 6, (cy + v) / 1.7, 92) > .7 ? LAKE.light : shade(LAKE.deep, (reach - 1) * .22));
        }
        for (const [dx, dy, size, blooming] of LILY_PADS) {
            for (let v = -size; v <= size; v++) for (let u = -size; u <= size; u++) {
                const reach = Math.hypot(u, v * 1.7) / size, notch = u > 0 && Math.abs(v) < u * .35;
                if (reach <= 1 && !notch) plant(cx + dx + u, cy + dy + v, reach > .8 ? [34, 92, 48] : v < 0 ? [122, 196, 88] : [84, 160, 70]);
            }
            if (blooming) for (const [u, v] of LOTUS) plant(cx + dx + u, cy + dy + v - 1, u === 0 && v > -2 ? [255, 226, 110] : u < 0 ? [255, 206, 226] : [240, 140, 184]);
        }
    };

    return { hill, grow: (biome: Biome, x: number, y: number, pick: number) => GROWS[biome](Math.round(x), Math.round(y), pick), volcano, lotusLake };
}
