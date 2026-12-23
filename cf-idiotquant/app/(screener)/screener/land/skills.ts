import type { ConditionId } from '../build';
import { STAR_NODES, starNode, type StarBuild, type StarNodeId } from '../starBuild';

type HeroSkillGroup = { id: 'pbr' | 'per' | 'roe' | 'ncav' | 'mktcap' | 'liquid' | 'w52' | 'clean'; conditions: readonly ConditionId[] };
export type HeroSkillId = HeroSkillGroup['id'];
export type SkillTier = 0 | 1 | 2 | 3;
export type HeroSkill = { id: HeroSkillId; land: StarNodeId; tier: SkillTier };

const GROUPS: readonly HeroSkillGroup[] = [
    { id: 'pbr', conditions: ['pbr', 'graham'] }, { id: 'per', conditions: ['per'] },
    { id: 'roe', conditions: ['roe', 'profit', 'cash', 'tax'] }, { id: 'ncav', conditions: ['ncav'] },
    { id: 'mktcap', conditions: ['mktcap'] }, { id: 'liquid', conditions: ['liquid'] }, { id: 'w52', conditions: ['w52'] },
    { id: 'clean', conditions: ['clean', 'outlier', 'preferred', 'holding', 'adr', 'china'] },
];
const ADVANCED_LANDS = 3;
const EXPERT_LANDS = 6;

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

export const raisedSkill = (before: StarBuild, after: StarBuild) => {
    const known = heroSkills(before);
    return heroSkills(after).find((skill, index) => skill.tier > known[index].tier);
};
