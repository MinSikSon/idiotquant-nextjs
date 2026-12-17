import { buildNameSkills, type Build, type ConditionId, type ReasonWords, type Skill, type TreeId } from './build';

type Country = 'KR' | 'US';
export type BuildTranslate = (key: string, values?: Record<string, string | number>) => string;

const COUNTRY_LEVELS = new Set<ConditionId>(['mktcap', 'liquid']);

export function buildWords(t: BuildTranslate, country: Country) {
    const skillName = (id: ConditionId) => t(`skills.${id}.name`);
    const icon = (id: ConditionId) => t(`skills.${id}.icon`);
    const levelLabel = (skill: Skill<ConditionId>, index: number) => {
        const value = Object.values(skill.levels(country)[index].patch).find(item => typeof item === 'number');
        const key = COUNTRY_LEVELS.has(skill.id) ? `skills.${skill.id}.level${country}`
            : value === undefined && skill.levels(country).length > 1 ? `skills.${skill.id}.level${index + 1}` : `skills.${skill.id}.level`;
        return t(key, value === undefined ? undefined : { value, billions: value / 10 });
    };
    const requirement = ({ requires }: Skill<ConditionId>) => requires
        ? t('requirement', { name: skillName(requires.id), level: requires.level }) : '';
    const reasons: ReasonWords = {
        icon: skill => icon(skill.id),
        rank: (place, percent) => percent === null ? t('rankPlace', { place }) : t('rankTop', { percent }),
        value: (_skill, value) => t('fromLow', { percent: Math.round(value) }),
    };
    return {
        tree: (id: TreeId) => ({ label: t(`trees.${id}.label`), desc: t(`trees.${id}.desc`) }),
        icon,
        skillName,
        skillDesc: (id: ConditionId) => t(`skills.${id}.desc`),
        levelLabel,
        requirement,
        reasons,
        buildName: (build: Build) => buildNameSkills(build, country)
            .map(skill => t(`skills.${skill.id}.tag`, { level: build[skill.id] })).join(' ') || t('unnamed'),
    };
}
