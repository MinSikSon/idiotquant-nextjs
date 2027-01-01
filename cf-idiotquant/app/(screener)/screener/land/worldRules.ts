import { CASTLE_CELLS, COLUMNS, ISLE_CELL, LAND_CELLS, LAND_IDS, LANDMARK_CELLS, ROWS, aroundCell, landCenter, spotCenter, type LandId, type Point } from './grid';
import type { HeroGear } from './heroes';
import { landCells } from './realm';
import type { HeroForm, HeroSkillId } from './skills';

export const BOARDS = ['level', 'lands', 'gear'] as const;
export type BoardId = typeof BOARDS[number];
export type WorldHero = { name: string | null; form: HeroForm; gear: HeroGear };
export type WorldLands = Record<HeroSkillId, number>;
export type WorldMe = WorldHero & { isNamed: boolean; hasName: boolean; lands: WorldLands };
export type RankRow = WorldHero & { rank: number; score: number; isMe: boolean };
export type Ranking = { top: RankRow[]; mine: RankRow };

const isRim = (cell: number) => {
    const row = Math.floor(cell / COLUMNS), column = cell % COLUMNS;
    return row === 0 || row === ROWS - 1 || column === 0 || column === COLUMNS - 1;
};
const edges: ReadonlySet<LandId> = new Set(LAND_IDS.filter(id => id !== 'root' && !id.startsWith('key.') && landCells(id).some(isRim)));
export const isMapEnd = (id: LandId) => edges.has(id);
export const reachesMapEnd = (lands: Iterable<LandId>) => [...lands].some(isMapEnd);

const filled: ReadonlySet<number> = new Set([...CASTLE_CELLS, ...Object.values(LAND_CELLS), ...Object.values(LANDMARK_CELLS).flat(), ISLE_CELL]);
const castleAway = ({ x, y }: Point) => Math.hypot(x - landCenter('root').x, y - landCenter('root').y);
const isVoid = ({ column, row }: { column: number; row: number }) =>
    column < 0 || column >= COLUMNS || row < 0 || row >= ROWS || !filled.has(row * COLUMNS + column);
export type Portal = { land: LandId; at: Point };
const portalBeyond = (land: LandId): Point => landCells(land).flatMap(aroundCell).filter(isVoid).map(spotCenter)
    .reduce((far, spot) => castleAway(spot) > castleAway(far) ? spot : far);
export function portalsOf(lands: Iterable<LandId>): Portal[] {
    const portals = new Map<string, Portal>();
    for (const land of lands) if (isMapEnd(land)) {
        const at = portalBeyond(land);
        portals.set(`${at.x},${at.y}`, { land, at });
    }
    return [...portals.values()];
}
