import type { ConditionId } from '../build';
import { STAR_NODES, starNode, type StarBuild, type StarNodeId } from '../starBuild';
import type { LandId } from './grid';

type HeroSkillGroup = { id: 'pbr' | 'per' | 'roe' | 'ncav' | 'mktcap' | 'liquid' | 'w52' | 'clean'; side: 'attack' | 'defence'; conditions: readonly ConditionId[] };
export type HeroSkillId = HeroSkillGroup['id'];
export type SkillTier = 0 | 1 | 2 | 3;
export type HeroForm = 'rookie' | 'warrior' | 'mage' | 'guardian';
export type HeroStance = { form: HeroForm; attack: number; defence: number };
export type HeroSkill = { id: HeroSkillId; land: StarNodeId; tier: SkillTier };

const GROUPS: readonly HeroSkillGroup[] = [
    { id: 'pbr', side: 'attack', conditions: ['pbr', 'graham'] }, { id: 'per', side: 'attack', conditions: ['per'] },
    { id: 'roe', side: 'defence', conditions: ['roe', 'profit', 'cash', 'tax'] }, { id: 'ncav', side: 'attack', conditions: ['ncav'] },
    { id: 'mktcap', side: 'defence', conditions: ['mktcap'] }, { id: 'liquid', side: 'defence', conditions: ['liquid'] }, { id: 'w52', side: 'attack', conditions: ['w52'] },
    { id: 'clean', side: 'defence', conditions: ['clean', 'outlier', 'preferred', 'holding', 'adr', 'china'] },
];
const ADVANCED_LANDS = 3;
const EXPERT_LANDS = 6;
const FORMED_LANDS = 3;
export const LEANING_SHARE = .75;

export const skilledConditions = GROUPS.flatMap(group => group.conditions);

export function heroSkills(lands: StarBuild): HeroSkill[] {
    return GROUPS.map(({ id, conditions }) => {
        const owned = [...lands].filter(land => conditions.includes(starNode(land).condition)).length;
        return {
            id, land: STAR_NODES.find(node => node.condition === id)!.id,
            tier: owned === 0 ? 0 : owned < ADVANCED_LANDS ? 1 : owned < EXPERT_LANDS ? 2 : 3,
        };
    });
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
