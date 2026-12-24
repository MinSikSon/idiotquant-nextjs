import {
    CASTLE_CELLS, CELL_HEIGHT, CELL_WIDTH, COLUMNS, LAND_CELLS, LAND_HEIGHT, LAND_IDS, LAND_LINKS, LAND_WIDTH, OFFSET_X, OFFSET_Y, ROWS,
    cellCenter, landCenter, type LandId, type Point,
} from './grid';
import { biomeOf, groundColor } from './biomes';
import { buildingSprite } from './buildings';
import { hash, hex, noise, randomFrom, shade, type Color } from './pixels';
import { sceneryBrush } from './scenery';

const SEA: Color = [13, 14, 18];
const ROAD = hex('#b98250');
const BUILDING_BASE = 7;
const CASTLE_BASE = 14;
const LANDMARK_SPREAD = 40;
const CORNER = { above: -23, below: 30 };
const CORNER_GROWTH = .6;

type Scenery = ReturnType<typeof sceneryBrush>;
type Landmark = { land: LandId; cells: readonly number[]; base: number; draw: (scenery: Scenery) => void };
export const LANDMARKS: readonly Landmark[] = [
    { land: 'pbr.9', cells: [1, 2], base: 64, draw: scenery => scenery.volcano(98, 64, 92, 54) },
    { land: 'liquid.7', cells: [110, 111, 121, 122], base: 0, draw: scenery => scenery.lotusLake(66, 440, 31, 27) },
];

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

    for (const { land, cells } of LANDMARKS) for (const cell of cells) landAt.set(cell, LAND_IDS.indexOf(land));
    const landmarkCells = new Set(LANDMARKS.flatMap(({ cells }) => cells));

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
        const center = landCenter(LAND_IDS[land]), fromCenter = Math.hypot(x - center.x, y - center.y);
        put(x, y, groundColor(biomeOf(LAND_IDS[land]), x, y, fromCenter - (land === 0 ? CASTLE_BASE : 0)), land);
        distance[y * LAND_WIDTH + x] = Math.min(fromCenter, LANDMARK_SPREAD) + hash(x, y, 11) * (fromCenter > LANDMARK_SPREAD ? 5 : 7);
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

    const scenery = sceneryBrush(plant);
    const standing: { base: number; draw: () => void }[] = [];
    for (let cell = 0; cell < COLUMNS * ROWS; cell++) {
        const here = landAt.get(cell);
        if (here === undefined || landmarkCells.has(cell)) continue;
        const row = Math.floor(cell / COLUMNS), column = cell % COLUMNS, shift = row & 1, from = cellCenter(cell);
        for (const [dx, dy] of [[1, 0], [shift, 1], [shift - 1, 1]]) {
            const nextColumn = column + dx, nextRow = row + dy;
            if (nextColumn < 0 || nextColumn >= COLUMNS || nextRow >= ROWS) continue;
            const there = landAt.get(nextRow * COLUMNS + nextColumn);
            if (there === undefined || landmarkCells.has(nextRow * COLUMNS + nextColumn) || there === here || roads.has(roadKey(LAND_IDS[here], LAND_IDS[there]))) continue;
            const to = cellCenter(nextRow * COLUMNS + nextColumn), length = Math.hypot(to.x - from.x, to.y - from.y);
            const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }, ux = -(to.y - from.y) / length, uy = (to.x - from.x) / length;
            const biome = biomeOf(LAND_IDS[random() < .5 ? here : there]);
            if (random() < .5) for (const offset of [-6, 6]) {
                const x = middle.x + ux * offset, y = middle.y + uy * offset + 6;
                standing.push({ base: y, draw: () => scenery.hill(Math.round(x), Math.round(y), 21 + hash(x, y, 1) * 5, 11 + hash(x, y, 2) * 6, biome) });
            } else for (let i = 0; i < 6; i++) {
                const offset = (i - 2.5) * 4.2, x = middle.x + ux * offset + (random() - .5) * 6, y = middle.y + uy * offset + 6 + (random() - .5) * 5;
                const pick = random();
                standing.push({ base: y, draw: () => scenery.grow(biome, x, y, pick) });
            }
        }
    }
    for (const id of LAND_IDS) for (const corner of [CORNER.above, CORNER.below]) {
        if (id === 'root' || random() > CORNER_GROWTH) continue;
        const { x, y } = landCenter(id), base = y + corner, left = x + (random() - .5) * 8, pick = random(), land = owner[base * LAND_WIDTH + Math.round(left)] ?? -1;
        if (land >= 0) standing.push({ base, draw: () => scenery.grow(biomeOf(LAND_IDS[land]), left, base, pick) });
    }
    for (const { land, base, draw } of LANDMARKS) standing.push({ base, draw: () => draw(sceneryBrush((x, y, value) => put(x, y, value, LAND_IDS.indexOf(land)))) });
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
