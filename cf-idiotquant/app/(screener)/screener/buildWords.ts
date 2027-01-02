import { buildNameSkills, type Build, type ConditionId, type ReasonWords, type Skill, type TreeId } from './build';

type Country = 'KR' | 'US';
export type BuildTranslate = (key: string, values?: Record<string, string | number>) => string;

const COUNTRY_LEVELS = new Set<ConditionId>(['mktcap', 'liquid', 'equity']);
const PERCENT_DESCRIPTIONS = new Set<ConditionId>(['ncav']);

export function buildWords(t: BuildTranslate, country: Country) {
    const wordsOf = (id: ConditionId) => id === 'equity' && country === 'KR' ? 'impaired' : id;
    const skillName = (id: ConditionId) => t(`skills.${wordsOf(id)}.name`);
    const icon = (id: ConditionId) => t(`skills.${wordsOf(id)}.icon`);
    const skillDesc = (id: ConditionId) => t(`skills.${wordsOf(id)}.desc`);
    const levelValue = (skill: Skill<ConditionId>, index: number) => Object.values(skill.levels(country)[index].patch).find(item => typeof item === 'number');
    const levelLabel = (skill: Skill<ConditionId>, index: number) => {
        const value = levelValue(skill, index);
        const id = wordsOf(skill.id);
        const key = COUNTRY_LEVELS.has(id) ? `skills.${id}.level${country}`
            : value === undefined && skill.levels(country).length > 1 ? `skills.${id}.level${index + 1}` : `skills.${id}.level`;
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
        wordsOf,
        icon,
        skillName,
        skillDesc,
        levelDesc: (skill: Skill<ConditionId>, index: number) => PERCENT_DESCRIPTIONS.has(skill.id)
            ? t(`skills.${skill.id}.levelDesc`, { percent: Math.round(levelValue(skill, index)! * 100) }) : skillDesc(skill.id),
        levelLabel,
        requirement,
        reasons,
        buildName: (build: Build) => buildNameSkills(build, country)
            .map(skill => t(`skills.${skill.id}.tag`, { level: build[skill.id] })).join(' ') || t('unnamed'),
    };
}
