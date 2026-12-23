'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useLocale, useTranslations } from 'next-intl';
import { useStrategyText } from '@/i18n/strategy-labels';
import { useMobilePageHeader, useMobileViewport } from '@/components/mobile-page-header';
import { STRATEGY_SKILL_CHECKS } from '@/lib/constants/strategies';
import type { ConditionId } from '../build';
import { buildWords, type BuildTranslate } from '../buildWords';
import {
    DISCOVERY_BASE_POINTS, DISCOVERY_TREES, discoverySkillsFor, changeCondition, conditionLevel, conditionUnlocked,
    discoveryCode, discoveryPoints, discoverySteps, keystoneLocks, progressionRewards, startingConditions, applyDiscoveryLevel, withDiscoveryBuild, withoutApplied, type DiscoveryRecipe,
    KEYSTONES, PROGRESSION_RECIPE, PROGRESSION_SKILLS, keystoneCost, keystonePath, keystoneState, recipeNodes, recipePoints, recipeTitle, starBlocked, starCost, takeStar, withStar, type KeystoneId, type RankStep,
} from '../discovery';
import { starFrontier, starNode, starNodeId, starPath, type StarNode, type StarNodeId } from '../starBuild';
import { castleBuildings } from '../land/castle';
import { keystoneLand, type LandId } from '../land/grid';
import styles from './build.module.css';
import { RaceSheet, RaceTicker, type Ranking } from './RaceTicker';
import { SheetHead } from './SheetHead';
import { CastleSheet } from './CastleSheet';
import { LandMap, type LandState } from './LandMap';
import { applyCountText, InvestmentBuild, type DroppedStocks, type MarketCount } from './InvestmentBuild';
import { KeystoneSlot } from './KeystoneSlot';
import type { BuildResets } from './useBuildResets';

const KEYSTONE_MARKS = { taken: 'on', ready: 'ready', points: 'off', other: 'blocked', locked: 'blocked', unreachable: 'blocked' } as const;

export function useDiscoveryText(): BuildTranslate {
    const t = useTranslations('discovery') as unknown as BuildTranslate & { has: (key: string) => boolean };
    const fallback = useTranslations('investmentBuild') as unknown as BuildTranslate;
    return useCallback<BuildTranslate>((key, values) => t.has(key) ? t(key, values) : fallback(key, values), [t, fallback]);
}

export function DiscoveryEditor({ country, recipe, onChange, countFor, marketCountFor, droppedFor, raceFor, ranking, onApply, applyLabel, guideRequest, landRequest = null, onHero, points = DISCOVERY_BASE_POINTS, blocked = false, signupBonus, resets, market }: {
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
    landRequest?: { land: StarNodeId } | null;
    onHero?: (land: LandId) => void;
    points?: number;
    blocked?: boolean;
    signupBonus?: number;
    resets?: BuildResets;
    market?: ReactNode;
}) {
    const t = useDiscoveryText();
    const locale = useLocale();
    const [keystoneOpen, setKeystoneOpen] = useState<KeystoneId | null>(null);
    const [castleOpen, setCastleOpen] = useState(false);
    const header = useMobilePageHeader();
    const mobile = useMobileViewport();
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
    const countChanges = pendingRecipe ? (marketCountFor
        ? marketCountFor(recipe).map((market, index) => ({ label: market.label, before: market.count, after: marketCountFor(pendingRecipe)[index].count }))
        : [{ label: '', before: countFor(recipe), after: countFor(pendingRecipe) }]).filter(change => change.before !== null && change.after !== null) : [];
    const previewDropped = pendingRecipe && droppedFor?.(recipe, pendingRecipe);
    const totalFor = (target: DiscoveryRecipe) => {
        const counts = marketCountFor ? marketCountFor(target).map(entry => entry.count) : [countFor(target)];
        return counts.reduce<number | null>((sum, count) => sum === null || count === null ? null : sum + count, 0);
    };
    const total = star ? totalFor(recipe) : null;
    const conditionLimit = (id: ConditionId) => {
        const on = recipe.applied?.[id] !== 0;
        const switched = totalFor(applyDiscoveryLevel(recipe, id, on ? 0 : conditionLevel(recipe.build, id)));
        return total === null || switched === null ? null : Math.abs(switched - total);
    };
    const drops = new Map<LandId, number>();
    if (star && total !== null) for (const id of starFrontier(nodes, blockedStars)) {
        if (hiddenStars.has(starNode(id).condition)) continue;
        const left = totalFor(withStar(recipe, new Set([...nodes, id])));
        if (left !== null) drops.set(id, total - left);
    }
    const landLabel = (name: string, state: LandState) => state === 'on' ? t('land.taken', { name }) : state === 'blocked' ? t('land.blocked', { name }) : t('land.cost', { name, cost: state.cost });
    const levelLabel = (node: StarNode) => words.levelLabel(PROGRESSION_SKILLS.find(skill => skill.id === node.condition)!, node.level - 1);
    const pickLand = (land: LandId) => { setCastleOpen(false); setKeystoneOpen(null); setSelectedStar(land as StarNodeId); };
    const [seenLand, setSeenLand] = useState(landRequest);
    if (landRequest !== seenLand) {
        setSeenLand(landRequest);
        if (landRequest) pickLand(landRequest.land);
    }
    const nextLeft = pendingRecipe && affordable ? available - cost + reward : undefined;

    return <InvestmentBuild
        country={country} initialBuild={recipe.build} guideRequest={guideRequest} points={points}
        countFor={(build, full) => countFor(withoutApplied({ ...recipe, build }, full))}
        onBuildChange={build => onChange(withDiscoveryBuild(recipe, build))}
        onApply={onApply}
        applyLabel={applyLabel}
        pendingLeft={nextLeft}
        barExtra={star && recipePoints(recipe) === 0 ? <p className={styles.barHint}>{t('land.start')}</p>
            : ranking && <RaceTicker t={t} ranking={ranking} onOpen={() => { setSelectedStar(null); setRaceOpen(true); }} />}
        keystone={<>{ranking && raceOpen && <RaceSheet t={t} ranking={ranking} onClose={() => setRaceOpen(false)} />}{recipe.progression && <KeystoneSlot t={t} recipe={recipe} country={country} points={points} disabled={blocked}
            open={keystoneOpen} onOpen={id => { setSelectedStar(null); setKeystoneOpen(id); }} onChange={onChange} raceFor={raceFor && (to => raceFor(recipe, to))} />}</>}
        marketCountFor={marketCountFor && ((build, full) => marketCountFor(withoutApplied({ ...recipe, build }, full)))}
        droppedFor={droppedFor && ((from, to, full) => droppedFor(withoutApplied({ ...recipe, build: from }, full), withoutApplied({ ...recipe, build: to }, full)))}
        map={star ? () => <>
            {mobile && header?.infoTarget && createPortal(<div data-land-header className={styles.landHeader}>
                {market}
                <p aria-live="polite"><small>{t('left')}</small> <b className="tabular-nums">{Math.max(0, available)}{nextLeft !== undefined && ` → ${nextLeft}`}</b> <small>/ {points}</small></p>
            </div>, header.infoTarget)}
            <LandMap nodes={nodes} blocked={blockedStars} hidden={hiddenStars} drops={drops}
            cost={id => starCost(recipe, id, country)}
            selected={selectedStar ?? (keystoneOpen && keystoneLand(keystoneOpen))}
            path={pendingPath ?? (keystoneOpen && keystoneCost(recipe, keystoneOpen, country) !== null ? [...keystonePath(nodes, keystoneOpen, country)!, keystoneLand(keystoneOpen)] : [])}
            onTap={node => { setKeystoneOpen(null); setSelectedStar(node.id); }}
            onCastle={() => { setSelectedStar(null); setCastleOpen(true); }} onHero={onHero}
            keystone={id => ({ state: KEYSTONE_MARKS[keystoneState(recipe, id, points, country)], cost: keystoneCost(recipe, id, country) })}
            onKeystoneTap={id => { setSelectedStar(null); setKeystoneOpen(id); }}
            effect={recipe.keystone && {
                boost: KEYSTONES[recipe.keystone].boost, locks: KEYSTONES[recipe.keystone].locks,
                gain: t(`keystones.${recipe.keystone}.badge`), locked: count => t('keystoneLockChip', { count }),
            }}
            labels={{
                map: t('land.map'), castle: t('land.castle'), mini: t('land.mini'), mine: t('land.mine'), all: t('land.all'),
                condition: id => words.icon(id),
                short: node => t(`land.labels.${node.condition}`, { value: levelLabel(node).match(/\d[\d.,]*[^\s\d以]*/g)?.at(-1) ?? '' }),
                node: (node, state) => landLabel(levelLabel(node), state),
                keystoneName,
                keystone: (id, state) => landLabel(keystoneName(id), state),
            }} />
            {castleOpen && <CastleSheet t={t} title={t('castle.lands', { count: recipePoints(recipe) })} count={total === null || !applyLabel ? null : t('starCountAfter', { count: total })}
                rows={castleBuildings(country, recipe).map(({ land, skill, level, on }) => ({ land, condition: skill.id, name: words.levelLabel(skill, level - 1), on, limit: conditionLimit(skill.id) }))}
                applyLabel={applyLabel ?? applyCountText(t, locale, countFor(recipe), marketCountFor?.(recipe))}
                applyDisabled={blocked || available < 0 || total === null}
                onApply={() => { setCastleOpen(false); onApply(); }}
                onSwitch={(id, on) => onChange(applyDiscoveryLevel(recipe, id, on ? conditionLevel(recipe.build, id) : 0))}
                onPick={pickLand} onClose={() => setCastleOpen(false)} />}
            {selected && selectedSkill && <div className={`${styles.sheet} ${styles.skillPanel} ${styles.starInvestmentPanel}`} role="dialog" aria-labelledby="star-investment-title">
                <SheetHead className={styles.sheetHead} closeLabel={t('close')} onClose={() => setSelectedStar(null)}>
                    <h3 id="star-investment-title">{words.levelLabel(selectedSkill, selected.level - 1)}</h3>
                </SheetHead>
                <p className={styles.desc}>{words.skillDesc(selected.condition)}</p>
                {recipe.applied?.[selected.condition] === 0 && <p className={styles.desc}>{t('land.off')}</p>}
                {nodes.has(selected.id) ? <p className={styles.starInvestmentBalance}>{t('land.owned')}</p>
                    : pendingRecipe ? <>
                        {countChanges.length > 0 && <p className={`tabular-nums ${styles.starCountChange}`}>{countChanges.map(change => <span key={change.label}>
                            {change.label} {change.before!.toLocaleString(locale)} → <b>{t('starCountAfter', { count: change.after! })}</b>
                        </span>)}</p>}
                        {pendingPath!.length > 1 && <p>{t('land.along', { names: pendingPath!.slice(0, -1).map(id => levelLabel(starNode(id))).join(', ') })}</p>}
                        {reward > 0 && <p className={styles.desc}>{t('land.reward', { points: reward })}</p>}
                        {previewDropped && previewDropped.count > 0 && <p className={styles.nextDrops}>
                            {t('nextDrops')} {previewDropped.top.map(row => <s key={row.ticker}>{row.name}</s>)}
                            {previewDropped.count > previewDropped.top.length && t('droppedMore', { count: previewDropped.count - previewDropped.top.length })}
                        </p>}
                        <div className={styles.sheetActions}>
                            <button type="button" className="service-button min-h-12 px-5 text-base font-semibold" onClick={() => setSelectedStar(null)}>{t('close')}</button>
                            <button type="button" className="service-button min-h-12 flex-1 bg-brand px-5 text-base font-semibold text-brand-on"
                                disabled={blocked || !affordable} onClick={() => {
                                    if (!blocked && selectedStar) {
                                        const next = takeStar(recipe, selectedStar, points, country);
                                        if (next !== recipe) { onChange(next); setSelectedStar(null); }
                                    }
                                }}>{affordable ? t('land.take', { cost }) : t('land.short', { points: cost - available })}</button>
                        </div>
                    </> : <p className={styles.desc}>{t('land.unreachable')}</p>}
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
