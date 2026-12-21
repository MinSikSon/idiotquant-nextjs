'use client';

import { useCallback, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useStrategyText } from '@/i18n/strategy-labels';
import { STRATEGY_SKILL_CHECKS } from '@/lib/constants/strategies';
import { buildWords, type BuildTranslate } from '../buildWords';
import {
    DISCOVERY_BASE_POINTS, DISCOVERY_TREES, discoverySkillsFor, changeCondition, conditionLevel, conditionUnlocked,
    discoveryCode, discoveryPoints, discoverySteps, discoveryTitle, keystoneLocks, progressionRewards, startingConditions, applyDiscoveryLevel, withDiscoveryBuild, withoutApplied, type DiscoveryRecipe,
    KEYSTONES, PROGRESSION_RECIPE, PROGRESSION_SKILLS, keystoneCost, keystoneState, recipeNodes, recipePoints, starBlocked, starCost, takeStar, type KeystoneId,
} from '../discovery';
import { starNode, starNodeId } from '../starBuild';
import { StarMap } from './StarMap';
import { InvestmentBuild, type DroppedStocks, type MarketCount } from './InvestmentBuild';
import { KeystoneSlot, type RankShift } from './KeystoneSlot';
import type { BuildResets } from './useBuildResets';

const KEYSTONE_MARKS = { taken: 'on', ready: 'ready', points: 'off', other: 'blocked', locked: 'blocked', unreachable: 'blocked' } as const;

export function useDiscoveryText(): BuildTranslate {
    const t = useTranslations('discovery') as unknown as BuildTranslate & { has: (key: string) => boolean };
    const fallback = useTranslations('investmentBuild') as unknown as BuildTranslate;
    return useCallback<BuildTranslate>((key, values) => t.has(key) ? t(key, values) : fallback(key, values), [t, fallback]);
}

export function DiscoveryEditor({ country, recipe, onChange, countFor, marketCountFor, droppedFor, rankShiftFor, onApply, applyLabel, guideRequest, points = DISCOVERY_BASE_POINTS, blocked = false, signupBonus, resets }: {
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
    resets?: BuildResets;
}) {
    const t = useDiscoveryText();
    const [keystoneOpen, setKeystoneOpen] = useState<KeystoneId | null>(null);
    const keystoneName = (id: KeystoneId) => t(`keystones.${id}.name`);
    const strategyText = useStrategyText();
    const words = buildWords(t, country);
    const floor = startingConditions(recipe.strategy);
    const presetChecks = recipe.strategy ? STRATEGY_SKILL_CHECKS[recipe.strategy] : {};
    const skills = discoverySkillsFor(country, recipe.strategy, recipe.progression);
    const nodes = recipeNodes(recipe);
    const blockedStars = starBlocked(recipe, country);
    const hiddenStars = new Set(PROGRESSION_SKILLS.filter(skill => !skills.some(shown => shown.id === skill.id)).map(skill => skill.id));
    const skillById = new Map(skills.map(skill => [skill.id, skill]));
    const nextStar = (skill: (typeof skills)[number]) => starNodeId(skill.id, conditionLevel(recipe.build, skill.id) + 1);
    const star = recipe.progression ? {
        unlocked: (skill: (typeof skills)[number]) => !blockedStars.has(skill.id),
        changeLevel: (build: DiscoveryRecipe['build'], skill: (typeof skills)[number], level: number) => {
            const target = starNodeId(skill.id, level);
            return target && level > conditionLevel(build, skill.id) ? takeStar(recipe, target, Infinity, country).build : build;
        },
        raiseCost: (skill: (typeof skills)[number]) => {
            const target = nextStar(skill);
            return target ? starCost(recipe, target, country) : null;
        },
        pointsSpent: (_build: DiscoveryRecipe['build'], tree?: string) =>
            tree ? [...nodes].filter(id => skillById.get(starNode(id).condition)?.tree === tree).length : recipePoints(recipe),
    } : null;
    const title = (build: DiscoveryRecipe['build']) =>
        discoveryTitle(build, recipe.keystone ? keystoneName(recipe.keystone) : recipe.strategy && strategyText(recipe.strategy), tree => words.tree(tree).label, t('unnamed'));

    return <InvestmentBuild
        country={country} initialBuild={recipe.build} guideRequest={guideRequest} points={points}
        countFor={(build, full) => countFor(withoutApplied({ ...recipe, build }, full))}
        onBuildChange={build => onChange(withDiscoveryBuild(recipe, build))}
        onApply={onApply}
        applyLabel={applyLabel}
        keystone={recipe.progression && <KeystoneSlot t={t} recipe={recipe} country={country} points={points} disabled={blocked}
            open={keystoneOpen} onOpen={setKeystoneOpen} onChange={onChange} rankShiftFor={rankShiftFor && (to => rankShiftFor(recipe, to))} />}
        marketCountFor={marketCountFor && ((build, full) => marketCountFor(withoutApplied({ ...recipe, build }, full)))}
        droppedFor={droppedFor && ((from, to, full) => droppedFor(withoutApplied({ ...recipe, build: from }, full), withoutApplied({ ...recipe, build: to }, full)))}
        map={star ? select => <StarMap nodes={nodes} blocked={blockedStars} hidden={hiddenStars}
            cost={id => starCost(recipe, id, country)}
            onTap={node => {
                if (!blocked && !nodes.has(node.id)) onChange(takeStar(recipe, node.id, points, country));
                select(node.condition);
            }}
            keystone={id => ({ state: KEYSTONE_MARKS[keystoneState(recipe, id, points, country)], cost: keystoneCost(recipe, id, country) })}
            onKeystoneTap={setKeystoneOpen}
            effect={recipe.keystone && {
                boost: KEYSTONES[recipe.keystone].boost, locks: KEYSTONES[recipe.keystone].locks,
                gain: t(`keystones.${recipe.keystone}.badge`), locked: t('keystoneLockedBy', { name: keystoneName(recipe.keystone) }),
            }}
            labels={{
                map: t('starMap'), root: t('starRoot'), mine: t('starMine'), all: t('starAll'),
                name: id => words.skillName(id),
                level: node => {
                    const label = words.levelLabel(PROGRESSION_SKILLS.find(skill => skill.id === node.condition)!, node.level - 1);
                    return label.match(/\d[\d.,]*[^\s\d]*/g)?.at(-1) ?? label;
                },
                node: (node, state) => {
                    const values = { name: words.skillName(node.condition), label: words.levelLabel(PROGRESSION_SKILLS.find(skill => skill.id === node.condition)!, node.level - 1) };
                    return state === 'on' ? t('starNodeTaken', values) : state === 'blocked' ? t('starNodeBlocked', values) : t('starNodeCost', { ...values, cost: state.cost });
                },
                keystoneName,
                keystone: (id, state) => {
                    const values = { name: keystoneName(id) };
                    return state === 'on' ? t('keystoneNodeTaken', values) : state === 'blocked' ? t('keystoneNodeBlocked', values) : t('keystoneNodeCost', { ...values, cost: state.cost });
                },
            }} /> : undefined}
        activation={{
            appliedLevel: id => recipe.applied?.[id] ?? conditionLevel(recipe.build, id),
            apply: (id, level) => onChange(applyDiscoveryLevel(recipe, id, level)),
        }}
        editor={{
            build: recipe.build,
            translate: t,
            trees: DISCOVERY_TREES,
            skills,
            floor: id => conditionLevel(floor, id),
            usesStandardPresetLevels: id => !Object.hasOwn(presetChecks, id) || (recipe.strategy === 'ncav' && id === 'ncav'),
            unlocked: (build, skill) => star ? star.unlocked(skill) : !keystoneLocks(recipe, skill) && conditionUnlocked(build, skill, recipe.progression),
            lockReason: skill => keystoneLocks(recipe, skill) ? t('keystoneLockReason', { name: keystoneName(recipe.keystone!) }) : undefined,
            changeLevel: (build, skill, level) => star ? star.changeLevel(build, skill, level) : changeCondition(build, floor, skill, level, recipe.progression),
            raiseCost: star?.raiseCost,
            pointsSpent: star?.pointsSpent ?? discoveryPoints,
            blocked,
            signupBonus,
            onReset: recipe.progression ? () => onChange({ ...PROGRESSION_RECIPE }) : undefined,
            resets,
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
