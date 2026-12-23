import type { KeystoneId } from '../discovery';
import type { StarNodeId } from '../starBuild';
import { STAR_GRAPH } from '../starGraph';

export type KeystoneLand = `key.${KeystoneId}`;
export type LandId = 'root' | StarNodeId | KeystoneLand;
export type Point = { x: number; y: number };

export const COLUMNS = 11;
export const ROWS = 12;
export const CELL_WIDTH = 44;
export const CELL_HEIGHT = 38;
export const OFFSET_X = 34;
export const OFFSET_Y = 40;
export const LAND_WIDTH = OFFSET_X + CELL_WIDTH * COLUMNS + 12;
export const LAND_HEIGHT = OFFSET_Y + CELL_HEIGHT * ROWS + 8;

export const CASTLE_CELLS: readonly number[] = [60, 61, 72];
export const LAND_CELLS: Readonly<Record<Exclude<LandId, 'root'>, number>> = {
    'pbr.1': 49, 'pbr.2': 37, 'pbr.3': 27, 'pbr.4': 26, 'pbr.5': 15, 'pbr.6': 5, 'pbr.7': 4, 'pbr.8': 3, 'pbr.9': 13, 'pbr.10': 14, 'pbr.net_net': 84,
    'per.1': 50, 'per.2': 39, 'per.3': 28, 'per.4': 16, 'per.5': 17, 'per.6': 6, 'per.7': 7, 'per.8': 8, 'per.9': 9, 'per.10': 20, 'per.11': 21, 'per.direct_start': 62, 'per.direct_end': 52, 'per.quality_end': 53,
    'ncav.1': 25, 'ncav.2': 35, 'ncav.3': 46, 'ncav.4': 56, 'ncav.5': 45, 'ncav.6': 44, 'ncav.7': 55, 'ncav.8': 67, 'ncav.9': 66, 'ncav.direct_start': 73, 'ncav.direct_end': 74, 'ncav.net_net_mid': 96, 'ncav.net_net_end': 107,
    'profit.1': 51,
    'roe.1': 40, 'roe.2': 41, 'roe.3': 30, 'roe.4': 19, 'roe.5': 31, 'roe.6': 42, 'roe.7': 54, 'roe.8': 65, 'roe.9': 64, 'roe.10': 63, 'roe.11': 75, 'roe.12': 86, 'roe.13': 97, 'roe.14': 98, 'roe.15': 87, 'roe.16': 76,
    'cash.1': 43,
    'clean.1': 71,
    'mktcap.1': 83, 'mktcap.2': 94, 'mktcap.3': 93, 'mktcap.4': 81, 'mktcap.5': 92, 'mktcap.6': 91, 'mktcap.7': 80, 'mktcap.8': 79, 'mktcap.9': 69, 'mktcap.10': 68, 'mktcap.11': 78, 'mktcap.12': 89, 'mktcap.13': 99, 'mktcap.14': 111, 'mktcap.15': 100, 'mktcap.16': 90, 'mktcap.17': 101, 'mktcap.18': 112, 'mktcap.19': 122,
    'liquid.1': 95, 'liquid.2': 105, 'liquid.3': 117, 'liquid.4': 127, 'liquid.5': 126, 'liquid.6': 125, 'liquid.7': 115, 'liquid.8': 103, 'liquid.9': 114, 'liquid.10': 102,
    'w52.1': 106, 'w52.2': 118, 'w52.3': 129, 'w52.4': 130, 'w52.5': 131, 'w52.6': 120, 'w52.7': 109, 'w52.8': 108, 'w52.9': 119,
    'outlier.1': 82,
    'preferred.1': 59,
    'holding.1': 58,
    'adr.1': 48,
    'china.1': 36, 'china.2': 47,
    'graham.1': 38,
    'tax.1': 32,
    'key.contrarian': 128, 'key.deepValue': 34, 'key.quality': 29, 'key.smallCap': 70,
};

export const LAND_IDS = ['root', ...Object.keys(LAND_CELLS)] as readonly LandId[];
export const LAND_LINKS: readonly (readonly [LandId, LandId])[] = [
    ...STAR_GRAPH.edges, ...STAR_GRAPH.keystones.map(({ id, anchor }) => [anchor, `key.${id}`] as const),
];
export const keystoneLand = (id: KeystoneId): KeystoneLand => `key.${id}`;

export const cellCenter = (cell: number): Point => {
    const row = Math.floor(cell / COLUMNS);
    return { x: OFFSET_X + (cell % COLUMNS) * CELL_WIDTH + (row & 1) * CELL_WIDTH / 2, y: OFFSET_Y + row * CELL_HEIGHT };
};

export function neighborCells(cell: number) {
    const row = Math.floor(cell / COLUMNS), column = cell % COLUMNS, shift = row & 1;
    return [[1, 0], [-1, 0], [shift, 1], [shift - 1, 1], [shift, -1], [shift - 1, -1]]
        .map(([dx, dy]) => ({ column: column + dx, row: row + dy }))
        .filter(next => next.column >= 0 && next.column < COLUMNS && next.row >= 0 && next.row < ROWS)
        .map(next => next.row * COLUMNS + next.column);
}

const average = (values: number[]) => Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
const castleCenters = CASTLE_CELLS.map(cellCenter);
const CASTLE: Point = { x: average(castleCenters.map(point => point.x)), y: average(castleCenters.map(point => point.y)) };

export const landCenter = (id: LandId): Point => id === 'root' ? CASTLE : cellCenter(LAND_CELLS[id]);
