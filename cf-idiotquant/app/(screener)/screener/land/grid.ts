import type { KeystoneId } from '../discovery';

export type Point = { x: number; y: number };

export const COLUMNS = 11;
export const ROWS = 12;
export const CELL_WIDTH = 44;
export const CELL_HEIGHT = 38;
export const OFFSET_X = 34;
export const OFFSET_Y = 40;
export const TILE_LIFT = 3;
export const LAND_WIDTH = OFFSET_X + CELL_WIDTH * COLUMNS + 12;
export const LAND_HEIGHT = OFFSET_Y + CELL_HEIGHT * ROWS + 8;

export const CASTLE_CELLS: readonly number[] = [59, 60, 71];
export const LAND_CELLS = {
    'pbr.1': 49, 'pbr.2': 37, 'pbr.3': 38, 'pbr.4': 26, 'pbr.5': 27, 'pbr.6': 14, 'pbr.7': 15, 'pbr.8': 16, 'pbr.9': 3, 'pbr.10': 4,
    'per.1': 50, 'per.2': 51, 'per.3': 62, 'per.4': 40, 'per.5': 29, 'per.6': 28, 'per.7': 17, 'per.8': 18, 'per.9': 30, 'per.10': 6, 'per.11': 7,
    'ncav.1': 48, 'ncav.2': 47, 'ncav.3': 35, 'ncav.4': 36, 'ncav.5': 25, 'ncav.6': 24, 'ncav.7': 13, 'ncav.8': 23, 'ncav.9': 12,
    'profit.1': 61,
    'roe.1': 73, 'roe.2': 74, 'roe.3': 63, 'roe.4': 84, 'roe.5': 52, 'roe.6': 53, 'roe.7': 41, 'roe.8': 42, 'roe.9': 31, 'roe.10': 19, 'roe.11': 54, 'roe.12': 96, 'roe.13': 97, 'roe.14': 86, 'roe.15': 76, 'roe.16': 65,
    'cash.1': 75,
    'clean.1': 70,
    'mktcap.1': 72, 'mktcap.2': 83, 'mktcap.3': 94, 'mktcap.4': 95, 'mktcap.5': 105, 'mktcap.6': 104, 'mktcap.7': 103, 'mktcap.8': 106, 'mktcap.9': 117, 'mktcap.10': 116, 'mktcap.11': 115, 'mktcap.12': 114, 'mktcap.13': 107, 'mktcap.14': 118, 'mktcap.15': 128, 'mktcap.16': 127, 'mktcap.17': 126, 'mktcap.18': 125, 'mktcap.19': 124,
    'liquid.1': 82, 'liquid.2': 93, 'liquid.3': 92, 'liquid.4': 102, 'liquid.5': 101, 'liquid.6': 113, 'liquid.7': 112, 'liquid.8': 123, 'liquid.9': 100, 'liquid.10': 89,
    'w52.1': 81, 'w52.2': 80, 'w52.3': 91, 'w52.4': 79, 'w52.5': 78, 'w52.6': 67, 'w52.7': 77, 'w52.8': 66, 'w52.9': 55,
    'outlier.1': 69,
    'preferred.1': 58,
    'holding.1': 57,
    'adr.1': 56,
    'china.1': 46, 'china.2': 45,
    'graham.1': 39,
    'tax.1': 85,
    'equity.1': 88,
    'price.1': 44, 'price.2': 33,
    'ratio.1': 20, 'operating.1': 87, 'revenue.1': 8, 'revenue.2': 9, 'impaired.1': 99,
    'key.contrarian': 90, 'key.deepValue': 34, 'key.quality': 64, 'key.smallCap': 68,
} as const;

export const LANDMARK_CELLS: Partial<Record<LandId, readonly number[]>> = { 'pbr.9': [1, 2], 'liquid.7': [110, 111, 121, 122] };
export const ISLE_CELL = 120;

export type KeystoneLand = `key.${KeystoneId}`;
export type LandId = 'root' | keyof typeof LAND_CELLS;
export type StarNodeId = Exclude<LandId, 'root' | KeystoneLand>;

export const KEYSTONE_ANCHORS = {
    contrarian: 'w52.3', deepValue: 'ncav.3', quality: 'roe.3', smallCap: 'outlier.1',
} as const satisfies Record<KeystoneId, StarNodeId>;

export function aroundCell(cell: number) {
    const row = Math.floor(cell / COLUMNS), column = cell % COLUMNS, shift = row & 1;
    return [[1, 0], [-1, 0], [shift, 1], [shift - 1, 1], [shift, -1], [shift - 1, -1]]
        .map(([dx, dy]) => ({ column: column + dx, row: row + dy }));
}

export function neighborCells(cell: number) {
    return aroundCell(cell)
        .filter(next => next.column >= 0 && next.column < COLUMNS && next.row >= 0 && next.row < ROWS)
        .map(next => next.row * COLUMNS + next.column);
}

const isKeystoneLand = (id: LandId): id is KeystoneLand => id.startsWith('key.');
export const LAND_IDS = ['root', ...Object.keys(LAND_CELLS)] as readonly LandId[];
export const STAR_IDS = LAND_IDS.filter((id): id is StarNodeId => id !== 'root' && !isKeystoneLand(id));
const cellsOf = (id: LandId) => id === 'root' ? CASTLE_CELLS : [LAND_CELLS[id]];
const starLands: readonly ('root' | StarNodeId)[] = ['root', ...STAR_IDS];
export const STAR_LINKS = starLands.flatMap((from, index) => {
    const near = new Set(cellsOf(from).flatMap(neighborCells));
    return starLands.slice(index + 1).filter(to => cellsOf(to).some(cell => near.has(cell))).map(to => [from, to] as const);
});
export const LAND_LINKS: readonly (readonly [LandId, LandId])[] = [
    ...STAR_LINKS, ...Object.entries(KEYSTONE_ANCHORS).map(([id, anchor]) => [anchor, `key.${id as KeystoneId}`] as const),
];
export const keystoneLand = (id: KeystoneId): KeystoneLand => `key.${id}`;

export const spotCenter = ({ column, row }: { column: number; row: number }): Point =>
    ({ x: OFFSET_X + column * CELL_WIDTH + (row & 1) * CELL_WIDTH / 2, y: OFFSET_Y + row * CELL_HEIGHT });
export const cellCenter = (cell: number): Point => spotCenter({ column: cell % COLUMNS, row: Math.floor(cell / COLUMNS) });

const HEX_RADIUS = CELL_WIDTH / Math.sqrt(3);
export const tileCorners = (cell: number, inset: number): Point[] => {
    const center = cellCenter(cell);
    return Array.from({ length: 6 }, (_, corner) => {
        const angle = Math.PI / 6 + corner * Math.PI / 3;
        return { x: center.x + Math.cos(angle) * (HEX_RADIUS - inset), y: center.y + Math.sin(angle) * (HEX_RADIUS - inset) };
    });
};

const average = (values: number[]) => Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
const castleCenters = CASTLE_CELLS.map(cellCenter);
const CASTLE: Point = { x: average(castleCenters.map(point => point.x)), y: average(castleCenters.map(point => point.y)) };

export const landCenter = (id: LandId): Point => id === 'root' ? CASTLE : cellCenter(LAND_CELLS[id]);
