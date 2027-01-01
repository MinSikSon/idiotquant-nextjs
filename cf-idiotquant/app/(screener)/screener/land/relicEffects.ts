import type { CollectionStrategy } from '../discovery';
import type { HeroSkillId } from './skills';

export type Relics = readonly CollectionStrategy[];
export type Holder = { relics?: Relics };

const MORE: Partial<Record<CollectionStrategy, Partial<Record<HeroSkillId, number>>>> = {
    near_ncav: { roe: 1 }, ncav: { roe: 2 }, low_pbr: { per: 1 }, graham_net_net: { ncav: 2 }, extreme_value: { per: 1, ncav: 1 },
};
const CROWN = { lands: 3, more: 2 } as const;
const COMPASS_LOGS = 2;
const HOURGLASS_HOURS = 1;
const FLASK_HOURS = 2;
const FLASK_GEARS: readonly HeroSkillId[] = ['liquid', 'clean'];
const HORSESHOE_MS = 60_000;
const SWORDS_MS = 5_000;
const BALL_RATE = 3;
const STAFF = { from: 6, rate: 5 } as const;
const ARMOR_UP_TO = 7;
const BOOK_XP = 5;
const MEDAL_XP = 1;

const has = (relics: Relics | undefined, id: CollectionStrategy, amount: number) => relics?.includes(id) ? amount : 0;

export const moreMain = (relics: Relics = [], gear: HeroSkillId, lands: number) => lands === 0 ? 0
    : relics.reduce((sum, id) => sum + (MORE[id]?.[gear] ?? 0), lands >= CROWN.lands ? has(relics, 'quality_value', CROWN.more) : 0);
export const moreLogs = (relics?: Relics) => has(relics, 'contrarian_value', COMPASS_LOGS);
export const isLucky = (relics?: Relics) => !!relics?.includes('profitable_bottom');
export const soonerHours = (relics: Relics | undefined, gear: HeroSkillId) => has(relics, 'low_per', HOURGLASS_HOURS) + (FLASK_GEARS.includes(gear) ? has(relics, 'cash_quality', FLASK_HOURS) : 0);
export const soonerPast = (relics?: Relics) => has(relics, 'high_return_value', HORSESHOE_MS);
export const moreSwordSaving = (relics?: Relics) => has(relics, 'balanced_value', SWORDS_MS);
export const moreRate = (relics: Relics | undefined, target: number) => has(relics, 's_rim', BALL_RATE) + (target >= STAFF.from ? has(relics, 'magic_formula', STAFF.rate) : 0);
export const isArmored = (relics: Relics | undefined, target: number) => target <= ARMOR_UP_TO && !!relics?.includes('margin_of_safety');
export const isShielded = (relics?: Relics) => !!relics?.includes('defensive_value');
export const lessCost = (relics?: Relics) => has(relics, 'asset_quality', 1);
export const moreJournalXp = (relics?: Relics) => has(relics, 'graham_number', BOOK_XP);
export const moreAttendanceXp = (relics?: Relics) => has(relics, 'profitable_value', MEDAL_XP);
