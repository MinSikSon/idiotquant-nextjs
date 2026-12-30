import { BIOMES, biomeOf, groundColor } from './biomes';
import { buildingSprite } from './buildings';
import { CASTLE_CELLS, CELL_HEIGHT, CELL_WIDTH, LAND_CELLS, LAND_HEIGHT, LAND_IDS, LAND_LINKS, LAND_RISE, LAND_WIDTH, cellCenter, landCenter, type LandId } from './grid';
import { hash, scale, type Color } from './pixels';
import { LANDMARKS, buildingBase, landArt, roadKey } from './terrain';

type Box = { left: number; top: number; right: number; bottom: number };
type Survey = { hexOf: Int16Array; building: Int16Array; height: Float32Array; clump: Int32Array; clumps: readonly ReadonlySet<number>[] };
export type Sprouting = { lands: ReadonlySet<LandId>; distance: Float32Array; reach: number; progress: number };

const WALL_LIGHT = { left: 1, right: .64 };
const TURF = { least: 2, most: 5, rim: 1.1, light: .92 };
const STRATUM = 6;
const MEADOW_EARTH: Color = [146, 100, 60];
const SCENERY_FOOT = 4;
const HEX_SIDE = 23;
const HEX_REACH = 27;
const LANDMARK_HEIGHT = 6;
const LANDMARK_REACH = 40;
const TALLEST = 62;
const BUILDING_FROM = .45;
const BUILDING_FOR = .4;
const SCENERY_FROM = .6;
const FLAG_FROM = .85;
const WHOLE: Box = { left: 0, top: 0, right: LAND_WIDTH, bottom: LAND_HEIGHT };
const RIM: Color = [255, 196, 40];
const FLAG = { pole: [92, 60, 34], poleShade: [44, 28, 20], cloth: [255, 160, 16], hem: [214, 120, 0] } satisfies Record<string, Color>;
const BESIDE = [1, -1, LAND_WIDTH, -LAND_WIDTH];
const AROUND = [...BESIDE, LAND_WIDTH + 1, LAND_WIDTH - 1, 1 - LAND_WIDTH, -1 - LAND_WIDTH];

export const landCells = (id: LandId): readonly number[] => id === 'root' ? CASTLE_CELLS
    : [LAND_CELLS[id], ...LANDMARKS.filter(mark => mark.land === id).flatMap(mark => mark.cells)];
export const isSpecial = (id: LandId) => id.startsWith('key.') || LANDMARKS.some(mark => mark.land === id);

function surveyLand(): Survey {
    const { owner, standingOn } = landArt();
    const hexOf = new Int16Array(LAND_WIDTH * LAND_HEIGHT).fill(-1), building = new Int16Array(hexOf.length).fill(-1), height = new Float32Array(hexOf.length);
    const spots = LAND_IDS.flatMap((id, land) => landCells(id).map(cell => ({ ...cellCenter(cell), land })));
    for (let y = 0; y < LAND_HEIGHT; y++) {
        const row = spots.filter(spot => Math.abs(spot.y - y) <= HEX_REACH);
        for (let x = 0; x < LAND_WIDTH; x++) {
            let nearest = HEX_REACH ** 2;
            for (const spot of row) {
                const far = (spot.x - x) ** 2 + (spot.y - y) ** 2;
                if (far >= nearest) continue;
                nearest = far;
                const across = Math.abs(spot.x - x), down = Math.abs(spot.y - y);
                hexOf[y * LAND_WIDTH + x] = across < HEX_SIDE && across / 2 + down * .87 < HEX_SIDE ? spot.land : -1;
            }
        }
    }
    LAND_IDS.forEach((id, land) => {
        const center = landCenter(id), base = buildingBase(id);
        for (const pixel of buildingSprite(id)) {
            const index = (base + pixel.y | 0) * LAND_WIDTH + (center.x + pixel.x | 0);
            if (owner[index] === land) { building[index] = land; height[index] = -pixel.y; }
        }
    });
    for (const mark of LANDMARKS) {
        const land = LAND_IDS.indexOf(mark.land), centers = mark.cells.map(cellCenter);
        owner.forEach((id, index) => {
            if (id !== land || !standingOn[index] || building[index] >= 0) return;
            if (!centers.some(({ x, y }) => Math.hypot(x - index % LAND_WIDTH, y - index / LAND_WIDTH) < LANDMARK_REACH)) return;
            building[index] = land;
            height[index] = LANDMARK_HEIGHT;
        });
    }
    const clump = new Int32Array(hexOf.length).fill(-1), clumps: Set<number>[] = [];
    const isScenery = (index: number) => !!standingOn[index] && building[index] < 0 && clump[index] < 0;
    for (let start = 0; start < hexOf.length; start++) {
        if (!isScenery(start)) continue;
        const touched = new Set<number>(), queue = [start];
        clump[start] = clumps.length;
        for (const index of queue) {
            touched.add(hexOf[index]).add(hexOf[index + SCENERY_FOOT * LAND_WIDTH] ?? -1);
            for (const step of AROUND) if (isScenery(index + step)) { clump[index + step] = clumps.length; queue.push(index + step); }
        }
        clumps.push(touched);
    }
    return { hexOf, building, height, clump, clumps };
}

let surveyed: Survey | undefined;
export const landSurvey = () => surveyed ??= surveyLand();

export function sproutDistance(owned: ReadonlySet<LandId>, fresh: ReadonlySet<LandId>) {
    const { hexOf } = landSurvey(), distance = new Float32Array(hexOf.length);
    const joined = [...new Set<LandId>(['root', ...owned])].filter(id => !fresh.has(id)).flatMap(landCells).map(cellCenter);
    let farthest = 0;
    hexOf.forEach((land, index) => {
        if (land < 0 || !fresh.has(LAND_IDS[land])) return;
        const x = index % LAND_WIDTH, y = Math.floor(index / LAND_WIDTH);
        distance[index] = Math.min(...joined.map(from => Math.hypot(from.x - x, from.y - y))) - CELL_WIDTH / 2 + hash(x >> 1, y >> 1, 4) * 7;
        farthest = Math.max(farthest, distance[index]);
    });
    return { distance, farthest };
}

export function boxAround(lands: Iterable<LandId>): Box {
    const centers = [...lands].flatMap(landCells).map(cellCenter), xs = centers.map(point => point.x), ys = centers.map(point => point.y);
    return {
        left: Math.max(0, Math.min(...xs) - CELL_WIDTH), right: Math.min(LAND_WIDTH, Math.max(...xs) + CELL_WIDTH),
        top: Math.max(0, Math.min(...ys) - TALLEST), bottom: Math.min(LAND_HEIGHT, Math.max(...ys) + CELL_HEIGHT),
    };
}

export const paintSoil = (image: { data: Uint8ClampedArray }, owned: ReadonlySet<LandId>, sprouting?: Sprouting, box = WHOLE) =>
    paintLands(image, new Set<LandId>(['root', ...owned]), sprouting, box);

export function paintLands({ data }: { data: Uint8ClampedArray }, lands: ReadonlySet<LandId>, sprouting?: Sprouting, box = WHOLE) {
    const { color, owner, roads, standingOn } = landArt(), { hexOf, building, height, clump, clumps } = landSurvey();
    const mine = LAND_IDS.map(id => lands.has(id)), fresh = LAND_IDS.map(id => !!sprouting?.lands.has(id));
    const progress = sprouting?.progress ?? 1, built = Math.max(0, (progress - BUILDING_FROM) / BUILDING_FOR) * TALLEST;
    const isShown = (index: number) => {
        const land = hexOf[index];
        return land >= 0 && mine[land] && !(sprouting && fresh[land] && sprouting.distance[index] > sprouting.reach);
    };
    const whole = clumps.map(touched => [...touched].every(land => mine[land] && !(fresh[land] && progress < SCENERY_FROM)));
    const paved = new Map<number, Color>();
    for (const [from, to] of LAND_LINKS) if (mine[LAND_IDS.indexOf(from)] && mine[LAND_IDS.indexOf(to)]) {
        for (const [index, value] of roads.get(roadKey(from, to))!.paving) paved.set(index, value);
    }
    const drawn = (index: number) => color.subarray(index * 3, index * 3 + 3);
    const soil = (land: number, x: number, y: number) => groundColor(biomeOf(LAND_IDS[land]), x, y, CELL_WIDTH / 2);
    const top = (index: number, x: number, y: number): ArrayLike<number> => {
        if (BESIDE.some(step => !isShown(index + step))) return RIM;
        const road = paved.get(index), isBuilding = building[index] >= 0;
        if (road && (isBuilding || !standingOn[index])) return road;
        const isCut = isBuilding || clump[index] >= 0 && !whole[clump[index]];
        return !isCut && mine[owner[index]] ? drawn(index) : soil(mine[owner[index]] ? owner[index] : hexOf[index], x, y);
    };
    const side = (index: number, x: number, y: number): ArrayLike<number> | null => {
        let depth = 1;
        while (depth <= LAND_RISE && !isShown(index - depth * LAND_WIDTH)) depth++;
        if (depth > LAND_RISE) return null;
        const land = LAND_IDS[hexOf[index - depth * LAND_WIDTH]], biome = biomeOf(land), { hill } = BIOMES[biome];
        const middle = landCells(land).map(cellCenter).reduce((a, b) => Math.hypot(a.x - x, a.y - y + depth) <= Math.hypot(b.x - x, b.y - y + depth) ? a : b);
        const light = x < middle.x ? WALL_LIGHT.left : WALL_LIGHT.right;
        if (depth < TURF.least + hash(x >> 1, 7, 5) * (TURF.most - TURF.least)) return scale(hill, light * (depth < 2 ? TURF.rim : TURF.light));
        const layer = (depth + Math.floor(hash(x >> 2, 3, 9) * 2)) % STRATUM ? 0 : .13, foot = depth > LAND_RISE - 2 ? .16 : 0;
        return scale(biome === 'meadow' ? MEADOW_EARTH : hill, light * (.96 - layer - foot) + (hash(x >> 1, y >> 1, 3) - .5) * .1);
    };
    for (let y = box.top; y < box.bottom; y++) for (let x = box.left; x < box.right; x++) {
        const index = y * LAND_WIDTH + x, home = building[index];
        const isStanding = home >= 0 && mine[home] && !(fresh[home] && height[index] > built);
        const value = isStanding ? drawn(index) : isShown(index) ? top(index, x, y) : side(index, x, y);
        if (value) data.set(value, index * 4);
        data[index * 4 + 3] = value ? 255 : 0;
    }
    const dot = (x: number, y: number, value: Color) => data.set([...value, 255], (y * LAND_WIDTH + x) * 4);
    LAND_IDS.forEach((id, land) => {
        if (!mine[land] || id === 'root' || fresh[land] && progress < FLAG_FROM) return;
        const center = landCenter(id), left = center.x + 13, above = center.y - 18;
        for (let j = 0; j < 18; j++) { dot(left, above + j, FLAG.pole); dot(left + 1, above + j, FLAG.poleShade); }
        for (let j = 0; j < 6; j++) for (let i = 0; i < 8; i++) dot(left + 2 + i, above + j + (i > 3 ? land % 2 : 0), j === 5 ? FLAG.hem : FLAG.cloth);
    });
}
