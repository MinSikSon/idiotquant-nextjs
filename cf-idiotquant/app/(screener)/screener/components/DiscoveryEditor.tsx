'use client';

import { useCallback } from 'react';
import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useStrategyText } from '@/i18n/strategy-labels';
import { STRATEGY_SKILL_CHECKS } from '@/lib/constants/strategies';
import { BUILD_POINTS } from '../build';
import { buildWords, type BuildTranslate } from '../buildWords';
import {
    DISCOVERY_PRESETS, DISCOVERY_TREES, discoverySkillsFor, changeCondition, conditionLevel, conditionUnlocked,
    discoveryCode, discoveryPoints, discoverySteps, isDiscoveryStrategy, purchasedPoints, startingConditions, switchStrategy, toggleDiscoverySkill, withDiscoveryBuild, type DiscoveryRecipe,
} from '../discovery';
import { InvestmentBuild } from './InvestmentBuild';
import styles from './build.module.css';

export function useDiscoveryText(): BuildTranslate {
    const t = useTranslations('discovery') as unknown as BuildTranslate & { has: (key: string) => boolean };
    const fallback = useTranslations('investmentBuild') as unknown as BuildTranslate;
    return useCallback<BuildTranslate>((key, values) => t.has(key) ? t(key, values) : fallback(key, values), [t, fallback]);
}

export function DiscoveryEditor({ country, recipe, onChange, countFor, onApply, guideRequest, points = BUILD_POINTS }: {
    country: 'KR' | 'US';
    recipe: DiscoveryRecipe;
    onChange: (recipe: DiscoveryRecipe) => void;
    countFor: (recipe: DiscoveryRecipe) => number | null;
    onApply: () => void;
    guideRequest: number;
    points?: number;
}) {
    const t = useDiscoveryText();
    const strategyText = useStrategyText();
    const words = buildWords(t, country);
    const strategy = DISCOVERY_PRESETS.find(preset => preset.id === recipe.strategy);
    const floor = startingConditions(recipe.strategy);
    const presetChecks = recipe.strategy ? STRATEGY_SKILL_CHECKS[recipe.strategy] : {};
    const revealStrategy = useCallback((button: HTMLButtonElement | null) => {
        const rail = button?.parentElement;
        if (!button || !rail || rail.scrollWidth <= rail.clientWidth) return;
        const railBounds = rail.getBoundingClientRect();
        const card = button.getBoundingClientRect();
        if (card.left < railBounds.left || card.right > railBounds.right) {
            rail.scrollLeft += card.left - railBounds.left + (card.width - railBounds.width) / 2;
        }
    }, []);

    const title = (build: DiscoveryRecipe['build']) => {
        const groups = DISCOVERY_TREES.filter(tree => purchasedPoints(build, floor, tree)).map(tree => words.tree(tree).label);
        return [strategy ? strategyText(strategy.id) : t('direct'), ...groups].join(' · ');
    };
    const strategyCard = (id: DiscoveryRecipe['strategy'], name: string, formula: string, hint: string) => {
        const next = switchStrategy(recipe, id);
        const overBudget = discoveryPoints(next.build) > points;
        return <button type="button" key={id ?? 'direct'} aria-pressed={recipe.strategy === id} title={hint}
            ref={recipe.strategy === id ? revealStrategy : undefined} disabled={overBudget} onClick={() => onChange(next)}>
            <span className={styles.strategyCheck} aria-hidden="true">{recipe.strategy === id && <Check size={14} strokeWidth={3} />}</span>
            <strong>{name}</strong>
            <span>{formula} · <b>{t('treePoints', { points: discoveryPoints(startingConditions(id)) })}</b></span>
        </button>;
    };

    // 메일 화면처럼 ‘1 기본 전략 → 2 투자 빌드’ 번호 단계로 나눈다.
    return <div className={styles.discoverySteps}>
        <fieldset className={styles.strategyPicker}>
            <legend className="sr-only">{t('strategy')}</legend>
            <p aria-hidden="true" className={styles.step}><i>1</i>{t('strategy')}<small>{t('strategyStepHint')}</small></p>
            <div className={styles.strategyCards}>
                {strategyCard(null, t('direct'), t('directHint'), t('directHint'))}
                {DISCOVERY_PRESETS.map(preset => isDiscoveryStrategy(preset.id) && strategyCard(
                    preset.id, strategyText(preset.id), strategyText(preset.id, 'formula', preset.formula), strategyText(preset.id, 'hint', preset.hint),
                ))}
            </div>
        </fieldset>
        <h2 className={styles.step}><i>2</i>{t('buildStep')}<small>{t('buildStepHint')}</small></h2>
        <InvestmentBuild
            country={country} initialBuild={recipe.build} guideRequest={guideRequest} points={points}
            countFor={build => countFor({ ...recipe, build })}
            onBuildChange={build => onChange(withDiscoveryBuild(recipe, build))}
            onApply={onApply}
            editor={{
                build: recipe.build,
                translate: t,
                trees: DISCOVERY_TREES,
                skills: discoverySkillsFor(country, recipe.strategy),
                floor: id => conditionLevel(floor, id),
                usesStandardPresetLevels: id => !Object.hasOwn(presetChecks, id) || (recipe.strategy === 'ncav' && id === 'ncav'),
                unlocked: conditionUnlocked,
                activation: {
                    isDisabled: id => recipe.disabled?.includes(id) ?? false,
                    toggle: id => onChange(toggleDiscoverySkill(recipe, id)),
                },
                changeLevel: (build, skill, level) => changeCondition(build, floor, skill, level),
                pointsSpent: discoveryPoints,
                title,
                sharePath: build => `/screener?r=${discoveryCode(country, { ...recipe, build })}`,
                funnel: build => discoverySteps({ ...recipe, build }).map((step, index) => ({
                    label: step.tree ? t('funnelTree', { tree: words.tree(step.tree).label }) : index ? t('funnelStrategy') : t('funnelAll'),
                    count: countFor(step.recipe),
                })),
            }}
        />
    </div>;
}
