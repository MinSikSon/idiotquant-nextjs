'use client';

import { useCallback } from 'react';
import { Plus } from 'lucide-react';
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
    return (key, values) => t.has(key) ? t(key, values) : fallback(key, values);
}

const STRATEGY_ICONS = {
    ncav: 'N', low_pbr: 'P/B', low_per: 'P/E', magic_formula: 'ROE', graham_number: 'G',
    quality_value: 'Q', near_ncav: '≈', balanced_value: '±', s_rim: 'S',
};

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
    const strategyCard = (id: DiscoveryRecipe['strategy'], name: string, hint: string, icon: string) => {
        const next = switchStrategy(recipe, id);
        const overBudget = discoveryPoints(next.build) > points;
        return <button type="button" key={id ?? 'direct'} aria-pressed={recipe.strategy === id}
            ref={recipe.strategy === id ? revealStrategy : undefined} disabled={overBudget} onClick={() => onChange(next)}>
            <span className={styles.strategyIcon} aria-hidden="true">{id ? icon : <Plus size={15} />}</span>
            <strong>{name}</strong>
            <span>{hint}</span>
            <span className={styles.strategyCost}>{t('treePoints', { points: discoveryPoints(startingConditions(id)) })}</span>
        </button>;
    };
    const picker = <fieldset className={styles.strategyPicker}>
        <legend className="sr-only">{t('strategy')}</legend>
        <div className={styles.strategyCards}>
            {strategyCard(null, t('direct'), t('directHint'), '')}
            {DISCOVERY_PRESETS.map(preset => isDiscoveryStrategy(preset.id) && strategyCard(
                preset.id, strategyText(preset.id), strategyText(preset.id, 'formula', preset.formula), STRATEGY_ICONS[preset.id],
            ))}
        </div>
        <p className={styles.strategyNote} aria-live="polite">
            <strong>{strategy ? strategyText(strategy.id) : t('direct')}</strong>
            <span>{strategy ? strategyText(strategy.id, 'hint', strategy.hint) : t('directHint')}</span>
            <span className={styles.baseMark}>{t('pointBreakdown', {
                preset: discoveryPoints(floor), extra: purchasedPoints(recipe.build, floor),
            })}</span>
        </p>
    </fieldset>;

    return <InvestmentBuild
        country={country} initialBuild={recipe.build} guideRequest={guideRequest} points={points}
        countFor={build => countFor({ ...recipe, build })}
        onBuildChange={build => onChange(withDiscoveryBuild(recipe, build))}
        onApply={onApply}
        editor={{
            build: recipe.build,
            translate: t,
            trees: DISCOVERY_TREES,
            groupedTrees: { main: 'safety', label: t('safetyTree'), tabs: ['safety', 'trade', 'special'] },
            skills: discoverySkillsFor(country, recipe.strategy),
            beforeTrees: picker,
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
    />;
}
