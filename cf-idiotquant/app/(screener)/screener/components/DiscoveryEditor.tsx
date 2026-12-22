'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useStrategyText } from '@/i18n/strategy-labels';
import { STRATEGY_SKILL_CHECKS } from '@/lib/constants/strategies';
import { buildWords, type BuildTranslate } from '../buildWords';
import {
    DISCOVERY_BASE_POINTS, DISCOVERY_TREES, discoverySkillsFor, changeCondition, conditionLevel, conditionUnlocked,
    discoveryCode, discoveryPoints, discoverySteps, keystoneLocks, progressionRewards, startingConditions, applyDiscoveryLevel, withDiscoveryBuild, withoutApplied, type DiscoveryRecipe,
    KEYSTONES, PROGRESSION_RECIPE, PROGRESSION_SKILLS, keystoneCost, keystoneState, recipeNodes, recipePoints, recipeTitle, starBlocked, starCost, takeStar, withStar, type KeystoneId, type RankStep,
} from '../discovery';
import { starNode, starNodeId, starPath, type StarNodeId } from '../starBuild';
import { ROUTE_TERMINALS } from '../starRoutes';
import styles from './build.module.css';
import { RaceSheet, RaceTicker, type Ranking } from './RaceTicker';
import { SheetHead } from './SheetHead';
import { StarMap } from './StarMap';
import { InvestmentBuild, type DroppedStocks, type MarketCount } from './InvestmentBuild';
import { KeystoneSlot } from './KeystoneSlot';
import type { BuildResets } from './useBuildResets';

const KEYSTONE_MARKS = { taken: 'on', ready: 'ready', points: 'off', other: 'blocked', locked: 'blocked', unreachable: 'blocked' } as const;

export function useDiscoveryText(): BuildTranslate {
    const t = useTranslations('discovery') as unknown as BuildTranslate & { has: (key: string) => boolean };
    const fallback = useTranslations('investmentBuild') as unknown as BuildTranslate;
    return useCallback<BuildTranslate>((key, values) => t.has(key) ? t(key, values) : fallback(key, values), [t, fallback]);
}

export function DiscoveryEditor({ country, recipe, onChange, countFor, marketCountFor, droppedFor, raceFor, ranking, onApply, applyLabel, guideRequest, points = DISCOVERY_BASE_POINTS, blocked = false, signupBonus, resets }: {
    country: 'KR' | 'US';
    recipe: DiscoveryRecipe;
    onChange: (recipe: DiscoveryRecipe) => void;
    countFor: (recipe: DiscoveryRecipe) => number | null;
    marketCountFor?: (recipe: DiscoveryRecipe) => MarketCount[];
    droppedFor?: (from: DiscoveryRecipe, to: DiscoveryRecipe) => DroppedStocks;
    raceFor?: (from: DiscoveryRecipe, to: DiscoveryRecipe) => RankStep[];
    ranking?: Ranking;
    onApply: () => void;
    applyLabel?: string;
    guideRequest: number;
    points?: number;
    blocked?: boolean;
    signupBonus?: number;
    resets?: BuildResets;
}) {
    const t = useDiscoveryText();
    const locale = useLocale();
    const [keystoneOpen, setKeystoneOpen] = useState<KeystoneId | null>(null);
    const [raceOpen, setRaceOpen] = useState(false);
    const [selectedStar, setSelectedStar] = useState<StarNodeId | null>(null);
    useEffect(() => {
        if (!selectedStar) return;
        const close = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setSelectedStar(null);
        };
        document.addEventListener('keydown', close);
        return () => document.removeEventListener('keydown', close);
    }, [selectedStar]);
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
    const selected = selectedStar ? starNode(selectedStar) : null;
    const selectedSkill = selected && skillById.get(selected.condition);
    const pendingPath = selectedStar ? starPath(nodes, selectedStar, blockedStars) : null;
    const pendingRecipe = pendingPath?.length ? withStar(recipe, new Set([...nodes, ...pendingPath])) : null;
    const cost = pendingPath?.length ?? 0;
    const available = points - recipePoints(recipe);
    const reward = pendingRecipe ? progressionRewards(pendingRecipe).earned - progressionRewards(recipe).earned : 0;
    const affordable = cost <= available;
    const changes = pendingRecipe ? skills.filter(skill => skill.id !== selected?.condition && conditionLevel(pendingRecipe.build, skill.id) > conditionLevel(recipe.build, skill.id)) : [];
    const countChanges = pendingRecipe ? (marketCountFor
        ? marketCountFor(recipe).map((market, index) => ({ label: market.label, before: market.count, after: marketCountFor(pendingRecipe)[index].count }))
        : [{ label: '', before: countFor(recipe), after: countFor(pendingRecipe) }]).filter(change => change.before !== null && change.after !== null) : [];
    const previewDropped = pendingRecipe && droppedFor?.(recipe, pendingRecipe);
    const routeId = selectedStar && ROUTE_TERMINALS[selectedStar as keyof typeof ROUTE_TERMINALS];

    return <InvestmentBuild
        country={country} initialBuild={recipe.build} guideRequest={guideRequest} points={points}
        countFor={(build, full) => countFor(withoutApplied({ ...recipe, build }, full))}
        onBuildChange={build => onChange(withDiscoveryBuild(recipe, build))}
        onApply={onApply}
        applyLabel={applyLabel}
        pendingLeft={pendingRecipe && affordable ? available - cost + reward : undefined}
        barExtra={ranking && <RaceTicker t={t} ranking={ranking} onOpen={() => { setSelectedStar(null); setRaceOpen(true); }} />}
        keystone={<>{ranking && raceOpen && <RaceSheet t={t} ranking={ranking} onClose={() => setRaceOpen(false)} />}{recipe.progression && <KeystoneSlot t={t} recipe={recipe} country={country} points={points} disabled={blocked}
            open={keystoneOpen} onOpen={id => { setSelectedStar(null); setKeystoneOpen(id); }} onChange={onChange} raceFor={raceFor && (to => raceFor(recipe, to))} />}</>}
        marketCountFor={marketCountFor && ((build, full) => marketCountFor(withoutApplied({ ...recipe, build }, full)))}
        droppedFor={droppedFor && ((from, to, full) => droppedFor(withoutApplied({ ...recipe, build: from }, full), withoutApplied({ ...recipe, build: to }, full)))}
        map={star ? () => <><StarMap nodes={nodes} blocked={blockedStars} hidden={hiddenStars}
            cost={id => starCost(recipe, id, country)}
            selected={selectedStar}
            preview={pendingPath ?? []}
            onTap={node => { setKeystoneOpen(null); setSelectedStar(node.id); }}
            strategyLabel={id => {
                const route = ROUTE_TERMINALS[id as keyof typeof ROUTE_TERMINALS];
                return route ? t(`collectionStrategies.${route}.name`) : undefined;
            }}
            keystone={id => ({ state: KEYSTONE_MARKS[keystoneState(recipe, id, points, country)], cost: keystoneCost(recipe, id, country) })}
            onKeystoneTap={id => { setSelectedStar(null); setKeystoneOpen(id); }}
            effect={recipe.keystone && {
                boost: KEYSTONES[recipe.keystone].boost, locks: KEYSTONES[recipe.keystone].locks,
                gain: t(`keystones.${recipe.keystone}.badge`), locked: count => t('keystoneLockChip', { count }),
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
            }} />
            {selected && selectedSkill && <div className={`${styles.sheet} ${styles.skillPanel} ${styles.starInvestmentPanel}`} role="dialog" aria-labelledby="star-investment-title">
                <SheetHead className={styles.sheetHead} closeLabel={t('close')} onClose={() => setSelectedStar(null)}>
                    <h3 id="star-investment-title">{routeId ? t(`collectionStrategies.${routeId}.name`) : words.levelLabel(selectedSkill, selected.level - 1)}</h3>
                </SheetHead>
                {routeId && <strong>{words.levelLabel(selectedSkill, selected.level - 1)}</strong>}
                <p className={styles.desc}>{words.skillDesc(selected.condition)}</p>
                {nodes.has(selected.id) ? <p className={styles.starInvestmentBalance}>{t('starAlwaysActive')}</p>
                    : pendingRecipe ? <>
                        {countChanges.length > 0 && <p className={`tabular-nums ${styles.starCountChange}`}>{countChanges.map(change => <span key={change.label}>
                            {change.label} {change.before!.toLocaleString(locale)} → <b>{t('starCountAfter', { count: change.after! })}</b>
                        </span>)}</p>}
                        {changes.length > 0 && <div className={styles.starInvestmentChanges}>
                            <span>{t('starAfterInvestment')}</span>
                            {changes.map(skill => <div key={skill.id}>
                                <span>{words.skillName(skill.id)}</span>
                                <strong>{words.levelLabel(skill, conditionLevel(pendingRecipe.build, skill.id) - 1)}</strong>
                            </div>)}
                        </div>}
                        {!affordable && <p className={styles.desc}>{t('starShort', { points: cost - available })}</p>}
                        {reward > 0 && <p className={styles.desc}>{t('starInvestmentReward', { points: reward })}</p>}
                        {previewDropped && previewDropped.count > 0 && <p className={styles.nextDrops}>
                            {t('nextDrops')} {previewDropped.top.map(row => <s key={row.ticker}>{row.name}</s>)}
                            {previewDropped.count > previewDropped.top.length && t('droppedMore', { count: previewDropped.count - previewDropped.top.length })}
                        </p>}
                        <div className={styles.sheetActions}>
                            <button type="button" className="service-button min-h-12 px-5 text-base font-semibold" onClick={() => setSelectedStar(null)}>{t('cancel')}</button>
                            <button type="button" className="service-button min-h-12 flex-1 bg-brand px-5 text-base font-semibold text-brand-on"
                                disabled={blocked || !affordable} onClick={() => {
                                    if (!blocked && selectedStar) {
                                        const next = takeStar(recipe, selectedStar, points, country);
                                        if (next !== recipe) onChange(next);
                                    }
                                }}>{t('starConfirmInvestment', { cost })}</button>
                        </div>
                    </> : <p className={styles.desc}>{t('starRouteBlocked')}</p>}
            </div>}
        </> : undefined}
        activation={recipe.progression ? undefined : {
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
            onReset: recipe.progression ? () => { setSelectedStar(null); onChange({ ...PROGRESSION_RECIPE }); } : undefined,
            resets,
            earnedPoints: recipe.progression ? build => progressionRewards({ ...recipe, build }).earned : undefined,
            title: build => recipeTitle({ ...recipe, build }, t, strategyText),
            sharePath: build => `/build?r=${discoveryCode(country, { ...recipe, build })}`,
            funnel: build => discoverySteps({ ...recipe, build }).map((step, index) => ({
                label: step.tree ? t('funnelTree', { tree: words.tree(step.tree).label }) : index ? t('funnelStrategy') : t('funnelAll'),
                count: countFor(step.recipe),
            })),
        }}
    />;
}
