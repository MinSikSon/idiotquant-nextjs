'use client';

import { useTranslations } from 'next-intl';
import { SKILLS, buildNameSkills, type Build, type Skill, type SkillId, type TreeId } from './build';

type Country = 'KR' | 'US';
// 시장마다 기준 금액이 달라 문구가 둘인 스킬
const COUNTRY_LEVELS = new Set<SkillId>(['mktcap', 'liquid']);

/** build.ts 의 한국어 문구는 메일(서버)이 그대로 쓰고, 화면은 이 훅으로 고른 언어의 문구를 읽는다. */
export function useBuildText(country: Country) {
    const t = useTranslations('investmentBuild');
    // 스킬마다 있는 키가 달라(level / levelKR·levelUS, tag) 키를 문자열로 받는다.
    const text = t as unknown as (key: string, values?: Record<string, string | number>) => string;
    const skillName = (id: SkillId) => t(`skills.${id}.name`);
    const levelLabel = (skill: Skill, index: number) => {
        const value = Object.values(skill.levels(country)[index].patch).find(item => typeof item === 'number');
        const key = COUNTRY_LEVELS.has(skill.id) ? `skills.${skill.id}.level${country}` : `skills.${skill.id}.level`;
        return text(key, value === undefined ? undefined : { value, billions: value / 10 });
    };
    const requirement = (skill: Skill) => {
        const parent = SKILLS.find(item => item.id === skill.requires?.id);
        return parent ? t('requirement', { name: skillName(parent.id), level: skill.requires!.level }) : '';
    };
    return {
        tree: (id: TreeId) => ({ label: t(`trees.${id}.label`), desc: t(`trees.${id}.desc`) }),
        icon: (id: SkillId) => t(`skills.${id}.icon`),
        skillName,
        skillDesc: (id: SkillId) => t(`skills.${id}.desc`),
        levelLabel,
        requirement,
        buildName: (build: Build) => buildNameSkills(build, country)
            .map(skill => text(`skills.${skill.id}.tag`, { level: build[skill.id] })).join(' ') || t('unnamed'),
    };
}
