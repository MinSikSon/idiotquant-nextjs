import { starNode, type StarNodeId } from '../starBuild';
import { CASTLE_CELLS, CELL_HEIGHT, CELL_WIDTH, LAND_CELLS, LANDMARK_CELLS, cellCenter, landCenter, neighborCells, type LandId, type Point } from './grid';
import type { MapSprite } from './mapSprites';

export type DrawnPicture = 'contrarian' | 'deepValue' | 'quality' | 'smallCap' | 'volcano';
export type Put = { name: MapSprite | DrawnPicture | 'explorer'; x: number; y: number; size: number };

export const DETAIL = 2.9;
export const HEX_WIDTH = CELL_WIDTH * DETAIL;
export const HEX_HEIGHT = CELL_HEIGHT * DETAIL;
export const HEX_RADIUS = HEX_WIDTH / Math.sqrt(3);
export const HARBOR: LandId = 'liquid.1';
const SEA_GATES: readonly LandId[] = ['liquid.8', 'mktcap.5'];
const TOP = 70;
const SEA_CAPS: ReadonlySet<number> = new Set([5, 6, 7, 8, 9, 14, 15, 16]);
const ISLAND_CAPS: ReadonlySet<number> = new Set([10, 11, 12, 17, 18, 19]);
const DUNGEON_STEPS = 3;
const GLOOM = { from: 185, over: 300 };
const LANE_STEP = 4;
const VEIN_BELOW = 40;
const LANE_BENDS: Partial<Record<LandId, Point>> = {
    'liquid.2': { x: -74, y: -14 }, 'liquid.4': { x: 8, y: 78 }, 'liquid.8': { x: 0, y: -34 }, 'mktcap.6': { x: -14, y: 96 }, 'mktcap.5': { x: 0, y: -10 },
};

export const toMap = ({ x, y }: Point): Point => ({ x: x * DETAIL, y: y * DETAIL + TOP });
export const toLand = ({ x, y }: Point): Point => ({ x: x / DETAIL, y: (y - TOP) / DETAIL });
export const mapCell = (cell: number) => toMap(cellCenter(cell));
const castleCells = CASTLE_CELLS.slice(0, 2).map(mapCell);
export const CASTLE: Point = { x: (castleCells[0].x + castleCells[1].x) / 2, y: castleCells[0].y };
export const landMiddle = (id: LandId) => id === 'root' ? CASTLE : toMap(landCenter(id));

export const landCells = (id: LandId): readonly number[] => id === 'root' ? CASTLE_CELLS
    : [LAND_CELLS[id], ...LANDMARK_CELLS[id] ?? []];
export const isSpecial = (id: LandId) => id.startsWith('key.') || id in LANDMARK_CELLS;
const landsByCell = new Map<number, LandId>([...CASTLE_CELLS.map(cell => [cell, 'root'] as const), ...(Object.keys(LAND_CELLS) as LandId[]).flatMap(id => landCells(id).map(cell => [cell, id] as const))]);
export const landOn = (cell: number) => landsByCell.get(cell);

export const isStar = (id: LandId): id is StarNodeId => id !== 'root' && !id.startsWith('key.');
export const conditionOf = (id: LandId) => isStar(id) ? starNode(id).condition : undefined;
const levelOf = (id: LandId) => isStar(id) ? starNode(id).level : 0;
export const isSea = (id: LandId) => conditionOf(id) === 'liquid' || conditionOf(id) === 'mktcap' && SEA_CAPS.has(levelOf(id));
export const isIsland = (id: LandId) => conditionOf(id) === 'mktcap' && ISLAND_CAPS.has(levelOf(id));

const cellSteps = new Map<number, number>(CASTLE_CELLS.map(cell => [cell, 0]));
for (const cell of cellSteps.keys()) for (const next of neighborCells(cell)) if (!cellSteps.has(next)) cellSteps.set(next, cellSteps.get(cell)! + 1);
export const castleSteps = (id: LandId) => cellSteps.get(landCells(id)[0])!;
export const gloomAt = ({ x, y }: Point) => {
    const far = Math.min(1, Math.max(0, (Math.hypot((x - CASTLE.x) * .93, y - CASTLE.y - 20) - GLOOM.from) / GLOOM.over));
    return far * far * (3 - 2 * far);
};

const isOwnedAbove = (id: LandId, owned: ReadonlySet<LandId>) => neighborCells(landCells(id)[0])
    .some(cell => cellCenter(cell).y < landCenter(id).y - 1 && (landOn(cell) === 'root' || owned.has(landOn(cell)!)));
export const tileTextShift = (id: LandId, owned: ReadonlySet<LandId>) => id === 'pbr.1' ? -9 : isOwnedAbove(id, owned) ? 4.5 : 0;

export const standing = (id: LandId): Point => {
    const { x, y } = landMiddle(id);
    return id === 'root' ? { x: x + 2, y: y + 108 } : id === 'liquid.6' ? { x: x + 52, y: y + 8 } : { x, y: y + 42 };
};

export function pathBetween(from: LandId, to: LandId, isOpen: (id: LandId) => boolean) {
    const cameFrom = new Map<LandId, LandId | null>([[from, null]]), queue = [from];
    for (const id of queue) {
        if (id === to) {
            const path: LandId[] = [];
            for (let step: LandId | null = id; step; step = cameFrom.get(step)!) path.unshift(step);
            return path;
        }
        for (const cell of landCells(id).flatMap(neighborCells)) {
            const next = landOn(cell);
            if (next && isOpen(next) && !cameFrom.has(next)) { cameFrom.set(next, id); queue.push(next); }
        }
    }
    return [];
}

export function seaLane(owned: ReadonlySet<LandId>): LandId[] {
    if (!owned.has(HARBOR)) return [];
    const lanes = SEA_GATES.filter(gate => owned.has(gate)).map(gate => pathBetween(HARBOR, gate, id => owned.has(id) && isSea(id))).filter(lane => lane.length);
    return lanes.reduce((short, lane) => !short.length || lane.length < short.length ? lane : short, []);
}

export const VEINS = {
    lava: { from: 'pbr.1', to: 'pbr.9' }, ghosts: { from: 'per.1', to: 'per.11' }, crystal: { from: 'ncav.1', to: 'ncav.9' },
    railway: { from: 'roe.1', to: 'roe.16' }, seasons: { from: 'w52.1', to: 'w52.9' },
} as const satisfies Record<string, { from: LandId; to: LandId }>;
export type VeinKind = keyof typeof VEINS;
export const veinLands = (kind: VeinKind, owned: ReadonlySet<LandId>) => {
    const { from, to } = VEINS[kind];
    return owned.has(from) && owned.has(to) ? pathBetween(from, to, id => owned.has(id) && conditionOf(id) === conditionOf(from)) : [];
};
export const openVeins = (owned: ReadonlySet<LandId>) => (Object.keys(VEINS) as VeinKind[]).filter(kind => veinLands(kind, owned).length);
export const newVeins = (before: ReadonlySet<LandId>, owned: ReadonlySet<LandId>) => {
    const known = openVeins(before);
    return openVeins(owned).filter(kind => !known.includes(kind));
};

export const isAfloat = ({ name }: Put) => name === 'explorer' || name === 'buoy';

export function curve(from: Point, pull: Point, to: Point, steps: number): Point[] {
    return Array.from({ length: steps + 1 }, (_, step) => {
        const t = step / steps, rest = 1 - t;
        return { x: rest * rest * from.x + 2 * rest * t * pull.x + t * t * to.x, y: rest * rest * from.y + 2 * rest * t * pull.y + t * t * to.y };
    });
}

export function laneCourse(lane: readonly LandId[]): Point[] {
    if (!lane.length) return [];
    const harbor = landMiddle(lane[0]), turns: Point[] = [];
    let at: Point = { x: harbor.x + 14, y: harbor.y + 52 };
    lane.forEach((id, index) => {
        const middle = landMiddle(id), next = lane[index + 1] && landMiddle(lane[index + 1]);
        const bend = LANE_BENDS[id] ?? { x: 0, y: buildingOn(id).every(isAfloat) ? 0 : HEX_RADIUS - 3 };
        const pull = index ? { x: middle.x + bend.x, y: middle.y + bend.y } : { x: middle.x - 8, y: middle.y + 58 };
        const out = next ? { x: (middle.x + next.x) / 2, y: (middle.y + next.y) / 2 } : { x: middle.x, y: middle.y + 60 };
        turns.push(...curve(at, pull, out, 24));
        at = out;
    });
    const course = [turns[0]];
    let run = 0;
    for (const [index, to] of turns.slice(1).entries()) {
        const from = turns[index], far = Math.hypot(to.x - from.x, to.y - from.y);
        for (let along = LANE_STEP - run; along <= far; along += LANE_STEP) course.push({ x: from.x + (to.x - from.x) * along / far, y: from.y + (to.y - from.y) * along / far });
        run = (run + far) % LANE_STEP;
    }
    return course;
}

function evenly(line: readonly Point[], gap: number) {
    const even = [line[0]];
    for (const point of line) {
        const last = even.at(-1)!, far = Math.hypot(point.x - last.x, point.y - last.y);
        for (let gone = gap; gone <= far; gone += gap) even.push({ x: last.x + (point.x - last.x) * gone / far, y: last.y + (point.y - last.y) * gone / far });
    }
    return even;
}

export function veinCourse(lands: readonly LandId[]): Point[] {
    const stops = lands.map(landMiddle).map(({ x, y }) => ({ x, y: y + VEIN_BELOW }));
    const half = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    const turns = stops.slice(1, -1).flatMap((stop, index) => curve(half(stops[index], stop), stop, half(stop, stops[index + 2]), 24));
    return evenly([stops[0], ...turns, stops.at(-1)!], LANE_STEP);
}

type Spot = readonly [name: Put['name'], x: number, y: number, size: number];
const TORCH_LEFT: Spot = ['torch', -50, 36, .72];
const SEA_BUILDINGS: readonly (readonly Spot[])[] = [
    [['harbor', 0, 42, .62]], [['fisher', 24, 26, .44]], [['explorer', -14, 22, .74], ['buoy', 34, 34, .7]], [['seaLight', -6, 26, .58]], [['tide', 0, 42, .6]],
    [['buoy', -42, 8, .62]], [['weather', 0, 44, .6]], [['seaGate', 0, 42, .62]], [['fisher', 0, 42, .6]], [['seaLight', 0, 40, .62]],
];
const SEA_CAP_BUILDINGS: Record<number, readonly Spot[]> = {
    5: [['seaGate', 0, 42, .62]], 6: [['seaLight', 0, 40, .62]], 7: [['explorer', 0, 22, .74], ['buoy', 38, 34, .7]], 8: [['buoy', -20, 18, .8]],
    9: [['explorer', 0, 22, .74], ['buoy', 38, 34, .7]], 14: [['weather', 0, 44, .6]], 15: [['seaLight', 0, 40, .62]], 16: [['buoy', -20, 18, .8]],
};
const ISLAND_BUILDINGS: Record<number, readonly Spot[]> = {
    10: [['gateA', -6, 28, .88], ['torch', 42, 32, .72]], 11: [['caveA', 0, 38, .86], ['skull', 42, 38, .8]], 12: [['vault', 0, 32, .6], TORCH_LEFT, ['torch', 50, 36, .72]],
    17: [['pillar', -32, 26, .8], ['cartA', 14, 32, .95]], 18: [['witch', 0, 34, .76], ['crystalP', 44, 30, 1]], 19: [['caveB', 0, 36, .9], ['gold', 44, 32, 1]],
};
const KEYSTONE_BUILDINGS: Partial<Record<LandId, Spot>> = {
    'key.contrarian': ['contrarian', 0, 36, 2.6], 'key.deepValue': ['deepValue', 0, 36, 2.6], 'key.quality': ['quality', 0, 36, 2.6], 'key.smallCap': ['smallCap', 0, 36, 2.6],
};
type Stages = readonly (readonly Spot[])[];
const DUNGEON: Partial<Record<string, Stages>> = {
    pbr: [[['caveA', 0, 40, .9], ['skull', 40, 40, .8]], [['mossrock', 0, 28, .6], ['crystalP', -30, 38, 1], ['torch', 42, 34, .72]], [['gateB', -6, 30, .88], TORCH_LEFT, ['spikes', 42, 34, .7]]],
    ncav: [[['pillar', -32, 30, .8], ['spikes', 24, 20, .8], ['skull', 2, 38, .8]], [['caveB', 0, 36, .9], ['crystalP', 44, 26, 1]], [['vault', 0, 32, .6], ['torch', -50, 38, .72], ['torch', 50, 38, .72]]],
    per: [[['dead', -20, 24, .78], ['grave', 20, 20, .9], ['grave', 42, 34, .9]], [['witch', 0, 34, .76], ['shroom', 44, 34, .8]], [['pillar', -36, 26, .8], ['pillar', 30, 20, .8], ['skull', 0, 34, .9]]],
    roe: [[['caveB', 0, 36, .92], ['torch', -52, 36, .72]], [['forge', 0, 36, .62], ['torch', 54, 38, .7]], [['spikes', -30, 22, .9], ['cartA', 10, 34, .95], ['crystalP', 42, 20, 1]]],
    mktcap: [[['gateA', 0, 30, .88], ['torch', -46, 34, .72], ['torch', 46, 34, .72]], [['pillar', -34, 30, .85], ['grave', 0, 24, .9], ['pillar', 34, 24, .85]], [['caveA', 0, 40, .88]]],
    w52: [[['observatory', 0, 36, .62], ['torch', 54, 38, .7]], [['witch', -4, 36, .78], ['shroom', 44, 32, .8]], [['deadB', -24, 24, .78], ['grave', 20, 22, .9], ['skull', 42, 36, .8]]],
    cash: [[['watermill', 0, 40, .62], ['torch', -54, 30, .7]]],
    equity: [[['gateB', -4, 30, .88], ['pillar', -46, 34, .72], ['pillar', 46, 34, .72]]],
    price: [[['grave', -26, 24, .9], ['gold', 18, 36, 1]], [['caveB', 0, 36, .9], ['gold', 44, 34, 1]]],
    ratio: [[['watermill', 0, 40, .62], ['crystalP', 48, 34, .9]]],
    operating: [[['forge', 0, 36, .62], ['torch', -52, 38, .7]]],
    revenue: [[['cartA', -18, 24, .95], ['gold', 30, 36, 1]], [['warehouse', 0, 34, .62], ['gold', 50, 38, .9]]],
    impaired: [[['deadB', -24, 24, .78], ['pillar', 26, 26, .8], ['skull', 2, 38, .8]]],
};
const VILLAGE: Partial<Record<string, Stages>> = {
    pbr: [[['mossrock', 0, 34, .66]], [['warehouse', 0, 34, .62]], [['hutA', -8, 24, .8], ['cartA', 38, 38, .72]]],
    ncav: [[['vault', 0, 34, .62]], [['vault', 0, 34, .62]], [['mossrock', 0, 32, .6], ['gold', 24, 38, .8]]],
    per: [[['cottageA', -14, 26, .8], ['apple', 38, 20, .72]], [['cottageB', -14, 26, .8], ['apple', 38, 20, .72]], [['birch', 0, 38, .62]]],
    roe: [[['mineA', 0, 40, .9]], [['forge', 0, 36, .62]], [['mineB', 0, 40, .9]]],
    mktcap: [[['gateA', -4, 30, .88], ['flag', 42, 28, .7]], [['gateB', -4, 30, .88], ['flag', 42, 28, .7]], [['rocks', -12, 16, 1], ['pine', 30, 30, .8]]],
    w52: [[['observatory', 0, 36, .62]], [['tower', 0, 36, .78]], [['roses', -20, 20, .9], ['oakB', 26, 14, .9]]],
    profit: [[['market', 0, 38, .62]]], cash: [[['watermill', 0, 40, .62]]], tax: [[['gateB', -6, 30, .88], ['cart', 34, 36, .8]]],
    graham: [[['library', 0, 36, .62]]], clean: [[['arch', 0, 42, .58]]], outlier: [[['lighthouse', 0, 36, .66], ['daisies', -38, 30, .6]]],
};
const OWN_BUILDINGS: Partial<Record<LandId, readonly Spot[]>> = {
    root: [['castle', 0, 88, .61], ['daisies', -38, 92, .7], ['pinks', 38, 92, .7]],
    'pbr.1': [['warehouse', -22, 2, .5], ['cartA', 40, 4, .66]],
    'pbr.9': [['volcano', -197, 62, 2.75], ['caveA', 0, 40, .9], ['skull', 40, 40, .8]],
    'per.3': [['mill', -4, 34, .8]],
};
const COTTAGE: readonly Spot[] = [['cottageC', 0, 28, .82]];

function spotsOn(id: LandId): readonly Spot[] {
    const level = levelOf(id), stage = (level - 1) % 3, condition = conditionOf(id) ?? '', own = OWN_BUILDINGS[id] ?? (KEYSTONE_BUILDINGS[id] && [KEYSTONE_BUILDINGS[id]]);
    if (own) return own;
    if (isSea(id)) return condition === 'liquid' ? SEA_BUILDINGS[level - 1] : SEA_CAP_BUILDINGS[level];
    if (isIsland(id)) return ISLAND_BUILDINGS[level];
    return (castleSteps(id) >= DUNGEON_STEPS ? DUNGEON[condition] : undefined)?.[stage] ?? VILLAGE[condition]?.[stage] ?? COTTAGE;
}

type GrowingName = 'harbor' | 'tide' | 'warehouse' | 'cottageA' | 'vault' | 'mineA' | 'gateA' | 'observatory';
export type GrowthStage = 0 | 1 | 2;
export const GROWS_AT = [3, 6] as const;
export const GROWING: Partial<Record<LandId, { name: GrowingName; down: number; size: number }>> = {
    'liquid.1': { name: 'harbor', down: 48, size: .57 }, 'liquid.5': { name: 'tide', down: 48, size: .64 }, 'pbr.1': { name: 'warehouse', down: 22, size: .56 }, 'per.1': { name: 'cottageA', down: 32, size: .58 },
    'ncav.1': { name: 'vault', down: 40, size: .56 }, 'roe.1': { name: 'mineA', down: 46, size: .6 }, 'mktcap.1': { name: 'gateA', down: 36, size: .64 }, 'w52.1': { name: 'observatory', down: 42, size: .6 },
};
export function growthStage(owned: ReadonlySet<LandId>, id: LandId): GrowthStage {
    if (!GROWING[id]) return 0;
    const condition = conditionOf(id), count = [...owned].filter(land => conditionOf(land) === condition).length;
    return count >= GROWS_AT[1] ? 2 : count >= GROWS_AT[0] ? 1 : 0;
}
export function grownBetween(before: ReadonlySet<LandId>, after: ReadonlySet<LandId>) {
    const grown = (Object.keys(GROWING) as LandId[]).filter(id => before.has(id) && after.has(id) && growthStage(after, id) > growthStage(before, id));
    return grown.filter((id, index) => grown.findIndex(other => conditionOf(other) === conditionOf(id)) === index);
}

export const buildingOn = (id: LandId, stage: GrowthStage = 0): Put[] => {
    const { x, y } = landMiddle(id), growing = GROWING[id];
    if (stage && growing) return [{ name: `${growing.name}${stage}`, x, y: y + growing.down, size: growing.size }];
    return spotsOn(id).map(([name, right, down, size]) => ({ name, x: x + right, y: y + down, size }));
};
