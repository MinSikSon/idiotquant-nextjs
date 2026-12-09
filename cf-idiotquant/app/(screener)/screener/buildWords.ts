import { SKILLS, buildNameSkills, type Build, type ReasonWords, type Skill, type SkillId, type TreeId } from './build';

type Country = 'KR' | 'US';
/** investmentBuild 이름공간의 번역 함수. 스킬마다 있는 키가 달라(level / levelKR·levelUS, tag) 키를 문자열로 받는다. */
export type BuildTranslate = (key: string, values?: Record<string, string | number>) => string;

// 시장마다 기준 금액이 달라 문구가 둘인 스킬
const COUNTRY_LEVELS = new Set<SkillId>(['mktcap', 'liquid']);

/** build.ts 의 한국어 문구를 고른 언어로 읽는다. 화면(useBuildText)과 메일(서버)이 함께 쓴다. */
export function buildWords(t: BuildTranslate, country: Country) {
    const skillName = (id: SkillId) => t(`skills.${id}.name`);
    const icon = (id: SkillId) => t(`skills.${id}.icon`);
    const levelLabel = (skill: Skill, index: number) => {
        const value = Object.values(skill.levels(country)[index].patch).find(item => typeof item === 'number');
        // 숫자 없이 레벨마다 뜻이 다른 스킬(중국 기업)은 레벨 번호로 문구를 고른다.
        const key = COUNTRY_LEVELS.has(skill.id) ? `skills.${skill.id}.level${country}`
            : value === undefined && skill.levels(country).length > 1 ? `skills.${skill.id}.level${index + 1}` : `skills.${skill.id}.level`;
        return t(key, value === undefined ? undefined : { value, billions: value / 10 });
    };
    const requirement = (skill: Skill) => {
        const parent = SKILLS.find(item => item.id === skill.requires?.id);
        return parent ? t('requirement', { name: skillName(parent.id), level: skill.requires!.level }) : '';
    };
    const reasons: ReasonWords = {
        icon: skill => icon(skill.id),
        rank: (place, percent) => percent === null ? t('rankPlace', { place }) : t('rankTop', { percent }),
        value: (_skill, value) => t('fromLow', { percent: Math.round(value) }),
    };
    return {
        tree: (id: TreeId) => ({ label: t(`trees.${id}.label`), desc: t(`trees.${id}.desc`) }),
        icon,
        skillName,
        skillDesc: (id: SkillId) => t(`skills.${id}.desc`),
        levelLabel,
        requirement,
        reasons,
        buildName: (build: Build) => buildNameSkills(build, country)
            .map(skill => t(`skills.${skill.id}.tag`, { level: build[skill.id] })).join(' ') || t('unnamed'),
    };
}
