'use client';

import { useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { useStrategyText } from '@/i18n/strategy-labels';
import { STRATEGY_SKILL_CHECKS } from '@/lib/constants/strategies';
import { buildWords, type BuildTranslate } from '../buildWords';
import {
    DISCOVERY_BASE_POINTS, DISCOVERY_TREES, discoverySkillsFor, changeCondition, conditionLevel, conditionUnlocked,
    discoveryCode, discoveryPoints, discoverySteps, discoveryTitle, keystoneLocks, progressionRewards, startingConditions, applyDiscoveryLevel, withDiscoveryBuild, withoutApplied, type DiscoveryRecipe,
} from '../discovery';
import { InvestmentBuild, type DroppedStocks, type MarketCount } from './InvestmentBuild';
import { KeystoneSlot, type RankShift } from './KeystoneSlot';

export function useDiscoveryText(): BuildTranslate {
    const t = useTranslations('discovery') as unknown as BuildTranslate & { has: (key: string) => boolean };
    const fallback = useTranslations('investmentBuild') as unknown as BuildTranslate;
    return useCallback<BuildTranslate>((key, values) => t.has(key) ? t(key, values) : fallback(key, values), [t, fallback]);
}

export function DiscoveryEditor({ country, recipe, onChange, countFor, marketCountFor, droppedFor, rankShiftFor, onApply, applyLabel, guideRequest, points = DISCOVERY_BASE_POINTS, blocked = false, signupBonus }: {
    country: 'KR' | 'US';
    recipe: DiscoveryRecipe;
    onChange: (recipe: DiscoveryRecipe) => void;
    countFor: (recipe: DiscoveryRecipe) => number | null;
    marketCountFor?: (recipe: DiscoveryRecipe) => MarketCount[];
    droppedFor?: (from: DiscoveryRecipe, to: DiscoveryRecipe) => DroppedStocks;
    rankShiftFor?: (from: DiscoveryRecipe, to: DiscoveryRecipe) => RankShift;
    onApply: () => void;
    applyLabel?: string;
    guideRequest: number;
    points?: number;
    blocked?: boolean;
    signupBonus?: number;
}) {
    const t = useDiscoveryText();
    const strategyText = useStrategyText();
    const words = buildWords(t, country);
    const floor = startingConditions(recipe.strategy);
    const presetChecks = recipe.strategy ? STRATEGY_SKILL_CHECKS[recipe.strategy] : {};
    const title = (build: DiscoveryRecipe['build']) =>
        discoveryTitle(build, recipe.keystone ? t('contrarianName') : recipe.strategy && strategyText(recipe.strategy), tree => words.tree(tree).label, t('unnamed'));

    return <InvestmentBuild
        country={country} initialBuild={recipe.build} guideRequest={guideRequest} points={points}
        countFor={(build, full) => countFor(withoutApplied({ ...recipe, build }, full))}
        onBuildChange={build => onChange(withDiscoveryBuild(recipe, build))}
        onApply={onApply}
        applyLabel={applyLabel}
        keystone={recipe.progression && <KeystoneSlot t={t} recipe={recipe} onChange={onChange} rankShiftFor={rankShiftFor && (to => rankShiftFor(recipe, to))} />}
        marketCountFor={marketCountFor && ((build, full) => marketCountFor(withoutApplied({ ...recipe, build }, full)))}
        droppedFor={droppedFor && ((from, to, full) => droppedFor(withoutApplied({ ...recipe, build: from }, full), withoutApplied({ ...recipe, build: to }, full)))}
        activation={{
            appliedLevel: id => recipe.applied?.[id] ?? conditionLevel(recipe.build, id),
            apply: (id, level) => onChange(applyDiscoveryLevel(recipe, id, level)),
        }}
        editor={{
            build: recipe.build,
            translate: t,
            trees: DISCOVERY_TREES,
            skills: discoverySkillsFor(country, recipe.strategy, recipe.progression),
            floor: id => conditionLevel(floor, id),
            usesStandardPresetLevels: id => !Object.hasOwn(presetChecks, id) || (recipe.strategy === 'ncav' && id === 'ncav'),
            unlocked: (build, skill) => !keystoneLocks(recipe, skill) && conditionUnlocked(build, skill, recipe.progression),
            lockReason: skill => keystoneLocks(recipe, skill) ? t('keystoneLockReason') : undefined,
            changeLevel: (build, skill, level) => changeCondition(build, floor, skill, level, recipe.progression),
            pointsSpent: discoveryPoints,
            blocked,
            signupBonus,
            earnedPoints: recipe.progression ? build => progressionRewards({ ...recipe, build }).earned : undefined,
            title,
            sharePath: build => `/screener?r=${discoveryCode(country, { ...recipe, build })}`,
            funnel: build => discoverySteps({ ...recipe, build }).map((step, index) => ({
                label: step.tree ? t('funnelTree', { tree: words.tree(step.tree).label }) : index ? t('funnelStrategy') : t('funnelAll'),
                count: countFor(step.recipe),
            })),
        }}
    />;
}
