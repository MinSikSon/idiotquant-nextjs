import type { StarNodeId } from '../starBuild';
import { isArmored, isLucky, isShielded, lessCost, moreLogs, moreMain, moreRate, moreSwordSaving, soonerHours, soonerPast, type Holder, type Relics } from './relicEffects';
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

export type OwnedForge = ForgeState & { lands: StarNodeId[]; relics: Relics };

export const isPlus = (value: unknown): value is Plus => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= MAX_PLUS;
export const successRate = (target: number, relics?: Relics) => Math.min(100, SUCCESS_RATES[target - 1] + moreRate(relics, target));
export const enhanceCost = (target: number, relics?: Relics) => Math.max(1, target - lessCost(relics));
export const failRefund = (target: number, relics?: Relics) => isShielded(relics) ? Math.floor(enhanceCost(target, relics) / 2) : 0;
export const losesLevel = (target: number, relics?: Relics) => target > SAFE_PLUS && !isArmored(relics, target);
export const tripCooldown = (plus: Plus | undefined, sooner = 0) => (BASE_HOURS - HOURS_PER_PLUS * (plus ?? 0) - sooner) * HOUR;
export const gearCooldown = ({ gear: plus, relics }: Pick<ForgeState, 'gear'> & Holder, gear: HeroSkillId) => tripCooldown(plus[gear], soonerHours(relics, gear));

export const swordSaving = (sword: number, relics?: Relics) => (sword - 1) * (PAST_PER_PLUS + moreSwordSaving(relics));

export function pastCooldown({ gear, sword, relics }: Pick<ForgeState, 'gear' | 'sword'> & Holder) {
    const enhanced = Object.values(gear).reduce<number>((sum, plus) => sum + plus, 0);
    return Math.max(0, PAST_BASE - enhanced * PAST_PER_PLUS - swordSaving(sword, relics) - soonerPast(relics));
}

export const pastReadyAt = (state: Pick<ForgeState, 'gear' | 'past' | 'sword'> & Holder) => state.past && state.past + pastCooldown(state);

export function enhanceResult(plus: Plus, roll: number, relics?: Relics): Enhanced {
    const target = plus + 1;
    if (roll * 100 < successRate(target, relics)) return { kind: 'success', plus: target as Plus };
    return losesLevel(target, relics) ? { kind: 'dropped', plus: plus - 1 as Plus } : { kind: 'kept', plus };
}

export const gearLands = (lands: readonly StarNodeId[], gear: HeroSkillId) => lands.filter(land => landSkill(land) === gear);

export function gearReadyAt(state: Pick<OwnedForge, 'gear' | 'trips' | 'lands'> & Holder, gear: HeroSkillId) {
    const picked = Math.max(0, ...gearLands(state.lands, gear).map(land => state.trips[land] ?? 0));
    return picked && picked + gearCooldown(state, gear);
}

export const gearMain = (trips: ForgeState['trips'], lands: readonly StarNodeId[], gear: HeroSkillId, relics?: Relics) => {
    const own = gearLands(lands, gear);
    return own.reduce((sum, land) => sum + tripMain(land, trips[land] ?? 0, relics), moreMain(relics, gear, own.length));
};

export const readyLands = (state: OwnedForge, gears: readonly HeroSkillId[], now: number) =>
    [...new Set(gears)].filter(gear => gearReadyAt(state, gear) <= now).flatMap(gear => gearLands(state.lands, gear));

export const mainRange = (relics?: Relics) => isLucky(relics) ? [MAIN_RANGE[1], MAIN_RANGE[1]] as const : MAIN_RANGE;

export function tripMain(land: StarNodeId, readyFrom: number, relics?: Relics) {
    const hash = [...`${land}:${readyFrom}`].reduce((sum, char) => Math.imul(sum ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261);
    return mainRange(relics)[hash >>> 16 & 1];
}

export const finds = (state: OwnedForge, gears: readonly HeroSkillId[], now: number) => readyLands(state, gears, now).map((land, index, lands) => {
    const gear = landSkill(land)!, isFirst = lands.findIndex(other => landSkill(other) === gear) === index;
    return {
        land, gear,
        main: tripMain(land, state.trips[land] ?? 0, state.relics) + (isFirst ? moreMain(state.relics, gear, gearLands(lands, gear).length) : 0),
        log: TRIP_LOG + (isFirst ? moreLogs(state.relics) : 0),
    };
});

export function pickGears<State extends OwnedForge>(state: State, gears: readonly HeroSkillId[], now: number): State {
    const next = { ...state, materials: { ...state.materials }, trips: { ...state.trips } };
    for (const { land, gear, main, log } of finds(state, gears, now)) {
        next.materials[LAND_MATERIALS[gear]] += main;
        next.materials[LOG] += log;
        next.trips[land] = now;
    }
    return next;
}

export function makeGear<State extends ForgeState>(state: State, gear: HeroSkillId): State {
    if (!craftable(state, gear)) return state;
    const main = LAND_MATERIALS[gear];
    return { ...state, gear: { ...state.gear, [gear]: 0 }, materials: { ...state.materials, [main]: state.materials[main] - RECIPE.main, [LOG]: state.materials[LOG] - RECIPE.log } };
}

export const enhanceable = (state: Pick<ForgeState, 'gear' | 'materials'> & Holder, gear: HeroSkillId) => {
    const plus = state.gear[gear];
    return plus !== undefined && plus < MAX_PLUS && state.materials[LAND_MATERIALS[gear]] >= enhanceCost(plus + 1, state.relics);
};

export const craftable = (state: Pick<ForgeState, 'gear' | 'materials'>, gear: HeroSkillId) =>
    !(gear in state.gear) && state.materials[LAND_MATERIALS[gear]] >= RECIPE.main && state.materials[LOG] >= RECIPE.log;

export const emptyMaterials = () => Object.fromEntries(MATERIALS.map(material => [material, 0])) as Record<Material, number>;
