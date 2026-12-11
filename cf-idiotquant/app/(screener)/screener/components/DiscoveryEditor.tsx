'use client';

import { useTranslations } from 'next-intl';
import { useStrategyText } from '@/i18n/strategy-labels';
import { buildWords, type BuildTranslate } from '../buildWords';
import {
    DISCOVERY_PRESETS, DISCOVERY_TREES, discoverySkillsFor, changeCondition, conditionLevel, conditionUnlocked,
    discoveryCode, discoverySteps, isDiscoveryStrategy, purchasedPoints, startingConditions, switchStrategy, type DiscoveryRecipe,
} from '../discovery';
import { InvestmentBuild } from './InvestmentBuild';
import styles from './build.module.css';

export function useDiscoveryText(): BuildTranslate {
    const t = useTranslations('discovery') as unknown as BuildTranslate & { has: (key: string) => boolean };
    const fallback = useTranslations('investmentBuild') as unknown as BuildTranslate;
    return (key, values) => t.has(key) ? t(key, values) : fallback(key, values);
}

export function DiscoveryEditor({ country, recipe, onChange, countFor, onApply, guideRequest, points }: {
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
    const title = (build: DiscoveryRecipe['build']) => {
        const groups = DISCOVERY_TREES.filter(tree => purchasedPoints(build, floor, tree)).map(tree => words.tree(tree).label);
        return [strategy ? strategyText(strategy.id) : t('direct'), ...groups].join(' · ');
    };
    const picker = <fieldset className={styles.strategyPicker}>
        <legend>{t('strategy')}</legend>
        <div className={styles.strategyCards}>
            <button type="button" aria-pressed={!strategy} onClick={() => onChange(switchStrategy(recipe, null))}>
                <strong>{t('direct')}</strong><span>{t('directHint')}</span>
            </button>
            {DISCOVERY_PRESETS.map(preset => {
                const id = preset.id;
                if (!isDiscoveryStrategy(id)) return null;
                return <button type="button" key={id} aria-pressed={recipe.strategy === id}
                    onClick={() => onChange(switchStrategy(recipe, id))}>
                    <strong>{strategyText(id)}</strong>
                    <span>{strategyText(id, 'formula', preset.formula)}</span>
                </button>;
            })}
        </div>
        {strategy && <p className={styles.strategyNote} aria-live="polite">
            <strong>{strategyText(strategy.id)}</strong>
            <span>{strategyText(strategy.id, 'hint', strategy.hint)}</span>
            <span className={styles.baseMark}>{t('includedPoints')}</span>
        </p>}
    </fieldset>;

    return <InvestmentBuild
        country={country} initialBuild={recipe.build} guideRequest={guideRequest} points={points}
        countFor={build => countFor({ ...recipe, build })}
        onBuildChange={build => onChange({ ...recipe, build })}
        onApply={onApply}
        editor={{
            build: recipe.build,
            translate: t,
            trees: DISCOVERY_TREES,
            skills: discoverySkillsFor(country, recipe.strategy),
            beforeTrees: picker,
            floor: id => conditionLevel(floor, id),
            unlocked: (build, skill) => conditionUnlocked(build, floor, skill),
            changeLevel: (build, skill, level) => changeCondition(build, floor, skill, level),
            pointsSpent: (build, tree) => purchasedPoints(build, floor, tree),
            title,
            sharePath: build => `/screener?r=${discoveryCode(country, { ...recipe, build })}`,
            funnel: build => discoverySteps({ ...recipe, build }).map((step, index) => ({
                label: step.tree ? t('funnelTree', { tree: words.tree(step.tree).label }) : index ? t('funnelStrategy') : t('funnelAll'),
                count: countFor(step.recipe),
            })),
        }}
    />;
}
