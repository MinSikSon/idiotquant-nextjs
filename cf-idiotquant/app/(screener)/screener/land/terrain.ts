import {
    CASTLE_CELLS, CELL_HEIGHT, CELL_WIDTH, COLUMNS, LAND_CELLS, LAND_HEIGHT, LAND_IDS, LAND_LINKS, LAND_WIDTH, OFFSET_X, OFFSET_Y, ROWS,
    cellCenter, landCenter, type LandId, type Point,
} from './grid';
import { buildingSprite, landFamily, type LandFamily } from './buildings';
import { hash, hex, noise, randomFrom, shade, type Color } from './pixels';

type Terrain = 'grass' | 'lava' | 'desert' | 'snow' | 'swamp' | 'waste' | 'dirt' | 'beach';

const GROUND: Record<Terrain, readonly Color[]> = {
    grass: ['#1f7a24', '#2a8c2c', '#37a035', '#176420'].map(hex),
    lava: ['#4a2c26', '#5a342b', '#3a221f', '#d8551c'].map(hex),
    desert: ['#d3a95f', '#dfb970', '#c79a50', '#ecca85'].map(hex),
    snow: ['#cfdcec', '#e2ebf6', '#b9cae0', '#f5f9ff'].map(hex),
    swamp: ['#3f5f58', '#4b7065', '#34504c', '#5d8a72'].map(hex),
    waste: ['#b2502c', '#c25f36', '#9d4325', '#d5774a'].map(hex),
    dirt: ['#7c4a22', '#8d572b', '#6b3e1b', '#9d6636'].map(hex),
    beach: ['#cdbb93', '#dccca6', '#bba67c', '#eadcb9'].map(hex),
};
const HILL: Record<Terrain, Color> = {
    grass: hex('#2f9133'), lava: hex('#6b4a42'), desert: hex('#c08f4e'), snow: hex('#dfe8f4'),
    swamp: hex('#4f7a5e'), waste: hex('#a9512f'), dirt: hex('#8f6136'), beach: hex('#a98f63'),
};
const TERRAIN: Partial<Record<LandFamily, Terrain>> = {
    root: 'grass', per: 'grass', pbr: 'lava', graham: 'lava', roe: 'desert', profit: 'desert', cash: 'desert', tax: 'desert',
    mktcap: 'snow', liquid: 'swamp', w52: 'waste', ncav: 'dirt', key: 'dirt',
};
export const terrainOf = (id: LandId): Terrain => TERRAIN[landFamily(id)] ?? 'beach';

const SEA: Color = [13, 14, 18];
const TRUNK: Color = [70, 42, 20];
const ROAD = hex('#b98250');
const SNOW: Color = [240, 246, 255];
const BUILDING_BASE = 7;
const CASTLE_BASE = 14;

export type Road = { line: readonly Point[]; paving: ReadonlyMap<number, Color> };
export type LandArt = {
    owner: Int16Array;
    color: Uint8ClampedArray;
    distance: Float32Array;
    standingOn: Uint8Array;
    roads: ReadonlyMap<string, Road>;
};
export const roadKey = (from: LandId, to: LandId) => `${from}>${to}`;

function paintLand(): LandArt {
    const owner = new Int16Array(LAND_WIDTH * LAND_HEIGHT).fill(-1);
    const color = new Uint8ClampedArray(LAND_WIDTH * LAND_HEIGHT * 3);
    const distance = new Float32Array(LAND_WIDTH * LAND_HEIGHT);
    const roads = new Map<string, Road>();
    const standingOn = new Uint8Array(LAND_WIDTH * LAND_HEIGHT);
    let building = false;
    const random = randomFrom(7);

    const put = (px: number, py: number, value: Color, land?: number) => {
        const x = px | 0, y = py | 0;
        if (x < 0 || y < 0 || x >= LAND_WIDTH || y >= LAND_HEIGHT) return;
        const index = y * LAND_WIDTH + x;
        color.set(value, index * 3);
        if (building) standingOn[index] = 1;
        if (land !== undefined) owner[index] = land;
    };
    const plant = (px: number, py: number, value: Color) => {
        const x = px | 0, y = py | 0;
        if (x >= 0 && y >= 0 && x < LAND_WIDTH && y < LAND_HEIGHT && owner[y * LAND_WIDTH + x] >= 0) put(x, y, value);
    };

    const landAt = new Map<number, number>(CASTLE_CELLS.map(cell => [cell, 0]));
    LAND_IDS.forEach((id, index) => { if (id !== 'root') landAt.set(LAND_CELLS[id], index); });

    const nearestLand = (x: number, y: number) => {
        let best = Infinity, land = -1;
        const middle = Math.round((y - OFFSET_Y) / CELL_HEIGHT), column = Math.round((x - OFFSET_X) / CELL_WIDTH);
        for (let row = middle - 1; row <= middle + 1; row++) for (let near = column - 2; near <= column + 1; near++) {
            const cx = OFFSET_X + near * CELL_WIDTH + (row & 1) * CELL_WIDTH / 2, cy = OFFSET_Y + row * CELL_HEIGHT;
            const far = (cx - x) ** 2 + (cy - y) ** 2 * 1.12;
            if (far >= best) continue;
            best = far;
            land = row < 0 || near < 0 || row >= ROWS || near >= COLUMNS ? -1 : landAt.get(row * COLUMNS + near) ?? -1;
        }
        return land;
    };

    for (let y = 0; y < LAND_HEIGHT; y++) for (let x = 0; x < LAND_WIDTH; x++) {
        const land = nearestLand(
            x + (noise(x / 9, y / 9, 1) - .5) * 13 + (hash(x, y, 5) - .5) * 4,
            y + (noise(x / 9, y / 9, 2) - .5) * 13 + (hash(x, y, 6) - .5) * 4);
        if (land < 0) { put(x, y, SEA, land); continue; }
        const terrain = terrainOf(LAND_IDS[land]), ground = GROUND[terrain], grain = hash(x, y, 3);
        const crack = terrain === 'lava' && Math.abs(noise(x / 6, y / 6, 8) - .5) < .035;
        put(x, y, crack ? shade(ground[3], grain * .3 - .1)
            : shade(ground[grain < .5 ? 0 : grain < .78 ? 1 : 2], (noise(x / 7, y / 7, 4) - .5) * .34 + (grain > .93 && terrain !== 'lava' ? .14 : 0)), land);
        const center = landCenter(LAND_IDS[land]);
        distance[y * LAND_WIDTH + x] = Math.hypot(x - center.x, y - center.y) + hash(x, y, 11) * 7;
    }

    for (const [from, to] of LAND_LINKS) {
        const a = landCenter(from), b = landCenter(to), steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y));
        const bend = from.length * 7 + to.length * 13 + b.x, nx = -(b.y - a.y) / steps, ny = (b.x - a.x) / steps;
        const line = Array.from({ length: steps + 1 }, (_, step) => {
            const t = step / steps, sway = Math.sin(t * Math.PI * 2 + bend) * 3.4 * Math.sin(t * Math.PI);
            return { x: a.x + (b.x - a.x) * t + nx * sway, y: a.y + (b.y - a.y) * t + ny * sway + 5 };
        });
        const paving = new Map<number, Color>();
        for (const verge of [true, false]) for (const { x, y } of line) for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
            const reach = Math.hypot(i, j * 1.15), px = (x + i) | 0, py = (y + j) | 0, grain = hash(px, py, 12);
            if (verge ? reach < 3.2 && grain > .25 : reach < 2.1) paving.set(py * LAND_WIDTH + px, verge ? shade(ROAD, -.45) : shade(ROAD, (grain - .5) * .3 - (j > 1 ? .12 : 0)));
        }
        roads.set(roadKey(from, to), { line, paving });
        roads.set(roadKey(to, from), { line: [...line].reverse(), paving });
    }

    const hill = (cx: number, base: number, width: number, height: number, terrain: Terrain) => {
        const seed = (cx * 31 + base) | 0, depth = width * .5;
        const rise = (u: number, v: number) => {
            const slope = 1 - Math.sqrt((2 * u / width) ** 2 + (2 * v / depth) ** 2);
            return slope <= 0 ? 0 : height * slope ** .75 * (.55 + .7 * Math.abs(noise(u / 4.2 + 9, v / 5 + u / 9, seed) * 2 - 1));
        };
        for (let v = -depth / 2; v <= depth / 2; v++) for (let u = -width / 2; u <= width / 2; u++) {
            const top = rise(u, v);
            if (top <= .4) continue;
            const slant = (rise(u + 1, v) - rise(u - 1, v)) * .17 + (rise(u, v + 1) - rise(u, v - 1)) * .07;
            const light = Math.max(-.62, Math.min(.5, slant)) + (hash(u | 0, v | 0, seed) - .5) * .16;
            for (let y = base + v - top; y <= base + v; y++) plant(cx + u, y, shade(terrain === 'snow' && top > height * .55 ? SNOW : HILL[terrain], light - .05));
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
    const tree = (px: number, py: number, terrain: Terrain) => {
        const pick = random(), x = Math.round(px), y = Math.round(py);
        switch (terrain) {
            case 'grass': return pick < .3 ? pine(x, y, [38, 92, 110]) : oak(x, y, pick < .55 ? [236, 122, 34] : pick < .75 ? [226, 178, 48] : [58, 146, 52]);
            case 'snow': return pine(x, y, [48, 96, 104], [238, 246, 255]);
            case 'swamp': return pick < .5 ? oak(x, y, [76, 118, 66]) : deadTree(x, y, [44, 40, 34]);
            case 'lava': return deadTree(x, y, [26, 20, 20]);
            case 'desert': return cactus(x, y);
            case 'waste': return pick < .5 ? cactus(x, y) : deadTree(x, y, [84, 40, 24]);
            case 'dirt': return pine(x, y, pick < .6 ? [36, 104, 56] : [38, 92, 110]);
            case 'beach': return oak(x, y, pick < .5 ? [118, 160, 62] : [84, 142, 60]);
        }
    };

    const standing: { base: number; draw: () => void }[] = [];
    for (let cell = 0; cell < COLUMNS * ROWS; cell++) {
        const here = landAt.get(cell);
        if (here === undefined) continue;
        const row = Math.floor(cell / COLUMNS), column = cell % COLUMNS, shift = row & 1, from = cellCenter(cell);
        for (const [dx, dy] of [[1, 0], [shift, 1], [shift - 1, 1]]) {
            const nextColumn = column + dx, nextRow = row + dy;
            if (nextColumn < 0 || nextColumn >= COLUMNS || nextRow >= ROWS) continue;
            const there = landAt.get(nextRow * COLUMNS + nextColumn);
            if (there === undefined || there === here || roads.has(roadKey(LAND_IDS[here], LAND_IDS[there]))) continue;
            const to = cellCenter(nextRow * COLUMNS + nextColumn), length = Math.hypot(to.x - from.x, to.y - from.y);
            const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }, ux = -(to.y - from.y) / length, uy = (to.x - from.x) / length;
            const terrain = terrainOf(LAND_IDS[random() < .5 ? here : there]);
            if (random() < .5) for (const offset of [-6, 6]) {
                const x = middle.x + ux * offset, y = middle.y + uy * offset + 6;
                standing.push({ base: y, draw: () => hill(Math.round(x), Math.round(y), 21 + hash(x, y, 1) * 5, 11 + hash(x, y, 2) * 6, terrain) });
            } else for (let i = 0; i < 6; i++) {
                const offset = (i - 2.5) * 4.2, x = middle.x + ux * offset + (random() - .5) * 6, y = middle.y + uy * offset + 6 + (random() - .5) * 5;
                standing.push({ base: y, draw: () => tree(x, y, terrain) });
            }
        }
    }
    LAND_IDS.forEach((id, index) => {
        const { x, y } = landCenter(id), base = y + (id === 'root' ? CASTLE_BASE : BUILDING_BASE);
        standing.push({ base, draw: () => { for (const pixel of buildingSprite(id)) put(x + pixel.x, base + pixel.y, pixel.color, index); } });
    });
    building = true;
    standing.sort((a, b) => a.base - b.base).forEach(item => item.draw());

    return { owner, color, distance, roads, standingOn };
}

let painted: LandArt | undefined;
export const landArt = () => painted ??= paintLand();
