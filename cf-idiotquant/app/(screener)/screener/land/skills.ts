import type { ConditionId } from '../build';
import { STAR_NODES, starNode, type StarBuild, type StarNodeId } from '../starBuild';
import type { LandId } from './grid';

type TierSteps = readonly [number, number, number];
type HeroSkillGroup = { id: 'pbr' | 'per' | 'roe' | 'ncav' | 'mktcap' | 'liquid' | 'w52' | 'clean'; side: 'attack' | 'defence'; conditions: readonly ConditionId[]; steps?: TierSteps };
export type HeroSkillId = HeroSkillGroup['id'];
export type SkillTier = 0 | 1 | 2 | 3;
export type HeroForm = 'rookie' | 'warrior' | 'mage' | 'guardian';
export type HeroStance = { form: HeroForm; attack: number; defence: number };
export type HeroSkill = { id: HeroSkillId; side: HeroSkillGroup['side']; steps: TierSteps; lands: number; tier: SkillTier };
export type HeroSword = { level: number; next: number | null };

const GROUPS: readonly HeroSkillGroup[] = [
    { id: 'pbr', side: 'attack', conditions: ['pbr', 'graham'] }, { id: 'per', side: 'attack', conditions: ['per'] },
    { id: 'roe', side: 'defence', conditions: ['roe', 'profit', 'cash', 'tax'] }, { id: 'ncav', side: 'attack', conditions: ['ncav'] },
    { id: 'mktcap', side: 'defence', conditions: ['mktcap'] }, { id: 'liquid', side: 'defence', conditions: ['liquid'] }, { id: 'w52', side: 'attack', conditions: ['w52'] },
    { id: 'clean', side: 'defence', conditions: ['clean', 'outlier', 'preferred', 'holding', 'adr', 'china'], steps: [1, 2, 4] },
];
const TIER_LANDS: TierSteps = [1, 3, 6];
export const SWORD_LEVELS = [1, 3, 5, 7, 10, 13, 16, 20, 25, 30, 35, 40, 45, 50, 55, 60, 70, 80, 90, 99] as const;
export const SWORD_POWERS = [3, 5, 8, 12, 16, 21, 27, 34, 42, 51, 61, 72, 84, 97, 111, 126, 143, 161, 180, 200] as const;
const FORMED_LANDS = 3;
export const LEANING_SHARE = .75;

export const skilledConditions = GROUPS.flatMap(group => group.conditions);

export function heroSkills(lands: StarBuild): HeroSkill[] {
    return GROUPS.map(({ id, side, conditions, steps = TIER_LANDS }) => {
        const owned = [...lands].filter(land => conditions.includes(starNode(land).condition)).length;
        return { id, side, steps, lands: owned, tier: steps.filter(step => owned >= step).length as SkillTier };
    });
}

export const landSkill = (land: StarNodeId): HeroSkillId | null =>
    GROUPS.find(group => group.conditions.includes(starNode(land).condition))?.id ?? null;

export const heroGear = (skills: readonly HeroSkill[]) => Object.fromEntries(skills.map(({ id, tier }) => [id, tier])) as Record<HeroSkillId, SkillTier>;

export const skillLands = (id: HeroSkillId): StarNodeId[] => {
    const { conditions } = GROUPS.find(group => group.id === id)!;
    return STAR_NODES.filter(node => conditions.includes(node.condition)).map(node => node.id);
};

export function heroSword(accountLevel: number): HeroSword {
    const level = SWORD_LEVELS.filter(step => accountLevel >= step).length;
    return { level, next: SWORD_LEVELS[level] ?? null };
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

export const raisedSkill = (before: StarBuild, after: StarBuild) => {
    const known = heroSkills(before);
    return heroSkills(after).find((skill, index) => skill.tier > known[index].tier);
};
