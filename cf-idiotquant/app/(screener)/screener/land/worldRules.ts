import type { ConditionId } from '../build';
import { COLUMNS, ROWS, LAND_IDS, type LandId } from './grid';
import type { HeroGear } from './heroes';
import { conditionOf, isSea, landCells, type GrowthStage } from './realm';
import type { HeroForm } from './skills';

export const VILLAGE_GROWS_AT = [20, 100] as const;
export const GREETINGS = ['hello', 'together', 'cheer', 'newHere'] as const;
export type Greeting = typeof GREETINGS[number];
export type WorldHero = { name: string | null; land: LandId; form: HeroForm; gear: HeroGear; level: number; lands: number; best: ConditionId | null; greeting: Greeting | null };
export type WorldMe = WorldHero & { owned: LandId[]; isNamed: boolean; hasName: boolean };
export type WorldView = { members: number; lands: Partial<Record<LandId, number>>; heroes: WorldHero[]; me: WorldMe };

const isRim = (cell: number) => {
    const row = Math.floor(cell / COLUMNS), column = cell % COLUMNS;
    return row === 0 || row === ROWS - 1 || column === 0 || column === COLUMNS - 1;
};
const edges: ReadonlySet<LandId> = new Set(LAND_IDS.filter(id => id !== 'root' && !id.startsWith('key.') && landCells(id).some(isRim)));
export const isMapEnd = (id: LandId) => edges.has(id);
export const reachesMapEnd = (lands: Iterable<LandId>) => [...lands].some(isMapEnd);

export const VILLAGES = [
    { condition: 'pbr', land: 'pbr.1' }, { condition: 'per', land: 'per.1' }, { condition: 'ncav', land: 'ncav.1' }, { condition: 'roe', land: 'roe.1' },
    { condition: 'mktcap', land: 'mktcap.1' }, { condition: 'liquid', land: 'liquid.1' }, { condition: 'w52', land: 'w52.1' },
] as const satisfies readonly { condition: ConditionId; land: LandId }[];
export type VillageId = typeof VILLAGES[number]['condition'];

export const landsOf = (lands: WorldView['lands'], condition: ConditionId) =>
    Object.entries(lands).reduce((sum, [land, count]) => conditionOf(land as LandId) === condition ? sum + count : sum, 0);
export const villageStage = (count: number): GrowthStage => count >= VILLAGE_GROWS_AT[1] ? 2 : count >= VILLAGE_GROWS_AT[0] ? 1 : 0;

export const standsOn = (lands: readonly LandId[]): LandId => lands.findLast(land => !isSea(land)) ?? 'root';

export function bestCondition(lands: readonly LandId[]): ConditionId | null {
    const counts = new Map<ConditionId, number>();
    for (const land of lands) { const condition = conditionOf(land); if (condition) counts.set(condition, (counts.get(condition) ?? 0) + 1); }
    return [...counts].reduce<[ConditionId, number] | null>((best, next) => !best || next[1] > best[1] ? next : best, null)?.[0] ?? null;
}
