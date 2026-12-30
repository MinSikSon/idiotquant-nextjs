import type { StarNodeId } from '../starBuild';
import { landSkill, type HeroSkillId } from './skills';

export const LAND_MATERIALS = {
    pbr: 'yarn', per: 'ingot', ncav: 'gem', w52: 'feather', roe: 'coins', mktcap: 'leather', liquid: 'cloth', clean: 'shell',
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
export const MAIN_RANGE = [2, 3] as const;

const SUCCESS_RATES = [100, 95, 90, 85, 80, 60, 50, 40, 30] as const;
const BASE_HOURS = 24;
const HOURS_PER_PLUS = 2;
const PAST_BASE = 10 * 60_000;
const PAST_PER_PLUS = 10_000;
const HOUR = 3_600_000;

export type Enhanced = { kind: 'success' | 'kept' | 'dropped'; plus: Plus };
export type ForgeState = {
    materials: Record<Material, number>;
    gear: Partial<Record<HeroSkillId, Plus>>;
    trips: Partial<Record<StarNodeId, number>>;
    past: number;
    sword: number;
    now: number;
};

export type OwnedForge = ForgeState & { lands: StarNodeId[] };

export const isPlus = (value: unknown): value is Plus => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= MAX_PLUS;
export const successRate = (target: number) => SUCCESS_RATES[target - 1];
export const enhanceCost = (target: number) => target;
export const losesLevel = (target: number) => target > SAFE_PLUS;
export const tripCooldown = (plus: Plus | undefined) => (BASE_HOURS - HOURS_PER_PLUS * (plus ?? 0)) * HOUR;

export const swordSaving = (sword: number) => (sword - 1) * PAST_PER_PLUS;

export function pastCooldown({ gear, sword }: Pick<ForgeState, 'gear' | 'sword'>) {
    const enhanced = Object.values(gear).reduce<number>((sum, plus) => sum + plus, 0);
    return Math.max(0, PAST_BASE - enhanced * PAST_PER_PLUS - swordSaving(sword));
}

export const pastReadyAt = (state: Pick<ForgeState, 'gear' | 'past' | 'sword'>) => state.past && state.past + pastCooldown(state);

export function enhanceResult(plus: Plus, roll: number): Enhanced {
    const target = plus + 1;
    if (roll * 100 < successRate(target)) return { kind: 'success', plus: target as Plus };
    return losesLevel(target) ? { kind: 'dropped', plus: plus - 1 as Plus } : { kind: 'kept', plus };
}

export const gearLands = (lands: readonly StarNodeId[], gear: HeroSkillId) => lands.filter(land => landSkill(land) === gear);

export function gearReadyAt(state: Pick<OwnedForge, 'gear' | 'trips' | 'lands'>, gear: HeroSkillId) {
    const picked = Math.max(0, ...gearLands(state.lands, gear).map(land => state.trips[land] ?? 0));
    return picked && picked + tripCooldown(state.gear[gear]);
}

export const gearMain = (trips: ForgeState['trips'], lands: readonly StarNodeId[], gear: HeroSkillId) =>
    gearLands(lands, gear).reduce((sum, land) => sum + tripMain(land, trips[land] ?? 0), 0);

export const readyLands = (state: OwnedForge, gears: readonly HeroSkillId[], now: number) =>
    [...new Set(gears)].filter(gear => gearReadyAt(state, gear) <= now).flatMap(gear => gearLands(state.lands, gear));

export function tripMain(land: StarNodeId, readyFrom: number) {
    const hash = [...`${land}:${readyFrom}`].reduce((sum, char) => Math.imul(sum ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261);
    return MAIN_RANGE[hash >>> 16 & 1];
}

export function pickGears<State extends OwnedForge>(state: State, gears: readonly HeroSkillId[], now: number): State {
    const next = { ...state, materials: { ...state.materials }, trips: { ...state.trips } };
    for (const land of readyLands(state, gears, now)) {
        next.materials[LAND_MATERIALS[landSkill(land)!]] += tripMain(land, next.trips[land] ?? 0);
        next.materials[LOG] += TRIP_LOG;
        next.trips[land] = now;
    }
    return next;
}

export function makeGear<State extends ForgeState>(state: State, gear: HeroSkillId): State {
    if (!craftable(state, gear)) return state;
    const main = LAND_MATERIALS[gear];
    return { ...state, gear: { ...state.gear, [gear]: 0 }, materials: { ...state.materials, [main]: state.materials[main] - RECIPE.main, [LOG]: state.materials[LOG] - RECIPE.log } };
}

export const enhanceable = (state: Pick<ForgeState, 'gear' | 'materials'>, gear: HeroSkillId) => {
    const plus = state.gear[gear];
    return plus !== undefined && plus < MAX_PLUS && state.materials[LAND_MATERIALS[gear]] >= enhanceCost(plus + 1);
};

export const craftable = (state: Pick<ForgeState, 'gear' | 'materials'>, gear: HeroSkillId) =>
    !(gear in state.gear) && state.materials[LAND_MATERIALS[gear]] >= RECIPE.main && state.materials[LOG] >= RECIPE.log;

export const emptyMaterials = () => Object.fromEntries(MATERIALS.map(material => [material, 0])) as Record<Material, number>;
