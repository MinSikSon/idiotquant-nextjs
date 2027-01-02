import type { ConditionId } from '../build';
import { STAR_NODES, starNode, type StarNodeId } from '../starBuild';
import type { LandId } from './grid';

type HeroSkillGroup = { id: 'pbr' | 'per' | 'roe' | 'ncav' | 'mktcap' | 'liquid' | 'w52' | 'clean'; side: 'attack' | 'defence'; conditions: readonly ConditionId[] };
export type HeroSkillId = HeroSkillGroup['id'];
export type HeroForm = 'rookie' | 'warrior' | 'mage' | 'guardian';
export type HeroStance = { form: HeroForm; attack: number; defence: number };
export type HeroSkill = { id: HeroSkillId; side: HeroSkillGroup['side'] };
export type HeroSword = { level: number; next: number | null };

const GROUPS: readonly HeroSkillGroup[] = [
    { id: 'pbr', side: 'attack', conditions: ['pbr', 'graham'] }, { id: 'per', side: 'attack', conditions: ['per'] },
    { id: 'roe', side: 'defence', conditions: ['roe', 'profit', 'cash', 'tax', 'operating'] }, { id: 'ncav', side: 'attack', conditions: ['ncav'] },
    { id: 'mktcap', side: 'defence', conditions: ['mktcap'] }, { id: 'liquid', side: 'defence', conditions: ['liquid'] }, { id: 'w52', side: 'attack', conditions: ['w52'] },
    { id: 'clean', side: 'defence', conditions: ['clean', 'outlier', 'preferred', 'holding', 'adr', 'china', 'equity', 'price', 'ratio', 'revenue', 'impaired'] },
];
export const SWORD_LEVELS = [1, 3, 5, 7, 10, 13, 16, 20, 25, 30, 35, 40, 45, 50, 55, 60, 70, 80, 90, 99] as const;
export const SWORD_POWERS = [3, 5, 8, 12, 16, 21, 27, 34, 42, 51, 61, 72, 84, 97, 111, 126, 143, 161, 180, 200] as const;
export const SWORD_STEPS = 4;
export const GEAR_STEPS = 2;
export const TIERS = [
    { id: 'common', color: '#c89058' }, { id: 'fine', color: '#58b868' }, { id: 'rare', color: '#48a0f0' }, { id: 'epic', color: '#b468f0' }, { id: 'legend', color: '#ffc020' },
] as const;
const FORMED_LANDS = 3;
export const LEANING_SHARE = .75;

export const skilledConditions = GROUPS.flatMap(group => group.conditions);

export const HERO_SKILLS: readonly HeroSkill[] = GROUPS.map(({ id, side }) => ({ id, side }));

export const landSkill = (land: StarNodeId): HeroSkillId | null =>
    GROUPS.find(group => group.conditions.includes(starNode(land).condition))?.id ?? null;

export function heroSword(accountLevel: number): HeroSword {
    const level = SWORD_LEVELS.filter(step => accountLevel >= step).length;
    return { level, next: SWORD_LEVELS[level] ?? null };
}

export function swordRank(level: number) {
    const rank = Math.floor((level - 1) / SWORD_STEPS);
    return { ...TIERS[rank], rank, step: (level - 1) % SWORD_STEPS + 1 };
}

export function gearRank(plus: number) {
    const rank = Math.floor(plus / GEAR_STEPS);
    return { ...TIERS[rank], rank, step: plus % GEAR_STEPS + 1 };
}

export function heroStance(lands: ReadonlySet<LandId>): HeroStance {
    const count = (side: HeroSkillGroup['side']) => {
        const conditions = GROUPS.filter(group => group.side === side).flatMap(group => group.conditions);
        return STAR_NODES.filter(node => lands.has(node.id) && conditions.includes(node.condition)).length;
    };
    const attack = count('attack'), defence = count('defence'), leaning = (attack + defence) * LEANING_SHARE;
    const form = attack + defence < FORMED_LANDS ? 'rookie' : attack >= leaning ? 'warrior' : defence >= leaning ? 'guardian' : 'mage';
    return { form, attack, defence };
}
