import type { StarNodeId } from '../starBuild';
import type { HeroSkillId, SkillTier } from './skills';

export const LAND_MATERIALS = {
    pbr: 'iron', per: 'hide', ncav: 'coin', w52: 'feather', roe: 'gold', mktcap: 'fur', liquid: 'reed', clean: 'shell',
} as const satisfies Record<HeroSkillId, string>;
export const LOG = 'log';
export type LandMaterial = typeof LAND_MATERIALS[HeroSkillId];
export type Material = LandMaterial | typeof LOG;
export const GEARS = Object.keys(LAND_MATERIALS) as HeroSkillId[];
export const MATERIALS: readonly Material[] = [...GEARS.map(gear => LAND_MATERIALS[gear]), LOG];

export type Plus = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
export const MAX_PLUS = 9;
export const SAFE_PLUS = 5;
export const RECIPE = { main: 3, log: 2 } as const;
export const TRIP_LOG = 1;

const SUCCESS_RATES = [100, 95, 90, 85, 80, 60, 50, 40, 30] as const;
const BASE_HOURS = 24;
const HOURS_PER_PLUS = 2;
const HOUR = 3_600_000;

export type Enhanced = { kind: 'success' | 'kept' | 'dropped'; plus: Plus };
export type ForgeState = {
    materials: Record<Material, number>;
    gear: Partial<Record<HeroSkillId, Plus>>;
    trips: Partial<Record<StarNodeId, number>>;
    now: number;
};

export const isPlus = (value: unknown): value is Plus => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= MAX_PLUS;
export const successRate = (target: number) => SUCCESS_RATES[target - 1];
export const enhanceCost = (target: number) => target;
export const losesLevel = (target: number) => target > SAFE_PLUS;
export const tripCooldown = (plus: Plus | undefined) => (BASE_HOURS - HOURS_PER_PLUS * (plus ?? 0)) * HOUR;
export const tripMain = (roll: number) => roll < .5 ? 2 : 3;
export const gearTier = (plus: Plus): Exclude<SkillTier, 0> => plus >= 6 ? 3 : plus >= 3 ? 2 : 1;

export function enhanceResult(plus: Plus, roll: number): Enhanced {
    const target = plus + 1;
    if (roll * 100 < successRate(target)) return { kind: 'success', plus: target as Plus };
    return losesLevel(target) ? { kind: 'dropped', plus: plus - 1 as Plus } : { kind: 'kept', plus };
}

export function tripReadyAt(state: Pick<ForgeState, 'gear' | 'trips'>, land: StarNodeId, gear: HeroSkillId) {
    const sent = state.trips[land];
    return sent === undefined ? 0 : sent + tripCooldown(state.gear[gear]);
}

export const craftable = (state: Pick<ForgeState, 'gear' | 'materials'>, gear: HeroSkillId) =>
    !(gear in state.gear) && state.materials[LAND_MATERIALS[gear]] >= RECIPE.main && state.materials[LOG] >= RECIPE.log;

export const emptyMaterials = () => Object.fromEntries(MATERIALS.map(material => [material, 0])) as Record<Material, number>;
