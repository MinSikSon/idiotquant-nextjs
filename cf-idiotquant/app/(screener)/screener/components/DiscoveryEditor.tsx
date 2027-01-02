'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useLocale, useTranslations } from 'next-intl';
import { X } from 'lucide-react';
import { useStrategyText } from '@/i18n/strategy-labels';
import { useMobilePageHeader, useMobileViewport } from '@/components/mobile-page-header';
import { STRATEGY_SKILL_CHECKS } from '@/lib/constants/strategies';
import type { ConditionId } from '../build';
import { buildWords, type BuildTranslate } from '../buildWords';
import {
    DISCOVERY_BASE_POINTS, DISCOVERY_TREES, discoverySkillsFor, changeCondition, conditionLevel, conditionUnlocked,
    discoveryCode, discoveryPoints, discoverySteps, keystoneLocks, foundRelics, hiddenOnMap, LANE_REWARD, VEIN_REWARD, progressionRewards, startingConditions, applyDiscoveryLevel, withDiscoveryBuild, withoutApplied, type DiscoveryRecipe,
    KEYSTONES, KEYSTONE_IDS, PROGRESSION_RECIPE, PROGRESSION_SKILLS, keystoneCost, keystonePath, keystoneState, recipeNodes, recipePoints, recipeTitle, starBlocked, starCost, takeStar, withStar, type KeystoneId, type RankStep,
} from '../discovery';
import { STAR_NODES, starFrontier, starNode, starNodeId, starPath, type StarNode, type StarNodeId } from '../starBuild';
import type { SaveState } from '../savedBuild';
import { castleBuildings } from '../land/castle';
import { keystoneLand, type LandId } from '../land/grid';
import type { WorldEntry } from '../land/worldView';
import type { Lead } from '../land/isle';
import { relicSpots } from '../land/relicSpots';
import { isMapEnd, reachesMapEnd } from '../land/worldRules';
import { landSkill } from '../land/skills';
import { GROWING, VEINS, conditionOf, growthStage, isIsland, openVeins, seaLane } from '../land/realm';
import styles from './build.module.css';
import { CastleSheet } from './CastleSheet';
import { ConditionRows, type ConditionRow } from './ConditionRows';
import { LandCard } from './LandCard';
import { LandCards } from './LandCards';
import { LandYield } from './LandFinds';
import { LandMap, type LandState } from './LandMap';
import { applyCountText, InvestmentBuild, type DroppedStocks, type MarketCount } from './InvestmentBuild';
import { KeystoneCard } from './KeystoneCard';
import { KeystoneSlot } from './KeystoneSlot';

const KEYSTONE_MARKS = { taken: 'on', ready: 'ready', points: 'off', other: 'blocked', locked: 'blocked', unreachable: 'blocked' } as const;

export function useDiscoveryText(): BuildTranslate {
    const t = useTranslations('discovery') as unknown as BuildTranslate & { has: (key: string) => boolean };
    const fallback = useTranslations('investmentBuild') as unknown as BuildTranslate;
    return useCallback<BuildTranslate>((key, values) => t.has(key) ? t(key, values) : fallback(key, values), [t, fallback]);
}

export type CountChange = { label: string; before: number; after: number };

const levelValue = (levelLabel: string) => levelLabel.match(/\d[\d.,]*[^\s\d以]*/g)?.at(-1) ?? '';
export const landName = (t: BuildTranslate, levelLabel: string, condition: ConditionId) => t(`land.labels.${condition}`, { value: levelValue(levelLabel) });

export function RecipeLands({ country, recipe }: { country: 'KR' | 'US'; recipe: DiscoveryRecipe }) {
    const t = useDiscoveryText();
    const words = buildWords(t, country);
    const lands = castleBuildings(country, recipe).filter(building => building.applied > 0)
        .map(({ land, skill, applied }) => ({ land, name: landName(t, words.levelLabel(skill, applied - 1), words.wordsOf(skill.id)) }));
    return lands.length > 0 && <LandCards lands={lands} small />;
}

export function DiscoveryEditor({ userId, country, recipe, onChange, countFor, marketCountFor, droppedFor, raceFor, stocks, onApply, applyLabel, applyState, onShowAll, selectedLand, onSelectLand, onHero, isle, world, points = DISCOVERY_BASE_POINTS, blocked = false, signupBonus, canReset = false, market }: {
    userId?: string;
    country: 'KR' | 'US';
    recipe: DiscoveryRecipe;
    onChange: (recipe: DiscoveryRecipe) => void;
    countFor: (recipe: DiscoveryRecipe) => number | null;
    marketCountFor?: (recipe: DiscoveryRecipe) => MarketCount[];
    droppedFor?: (from: DiscoveryRecipe, to: DiscoveryRecipe) => DroppedStocks;
    raceFor?: (from: DiscoveryRecipe, to: DiscoveryRecipe) => RankStep[];
    stocks?: ReactNode;
    onApply: () => void;
    applyLabel?: string;
    applyState?: SaveState;
    onShowAll: () => void;
    selectedLand: StarNodeId | null;
    onSelectLand: (land: StarNodeId | null) => void;
    onHero?: (land: LandId) => void;
    isle?: { lead: Lead; onOpen: () => void };
    world?: { isOpen: boolean; needsSave: boolean; onEnter: (entry: WorldEntry) => void };
    points?: number;
    blocked?: boolean;
    signupBonus?: number;
    canReset?: boolean;
    market?: ReactNode;
}) {
    const t = useDiscoveryText();
    const locale = useLocale();
    const [keystoneOpen, setKeystoneOpen] = useState<KeystoneId | null>(null);
    const [castleOpen, setCastleOpen] = useState(false);
    const [pins, setPins] = useState<StarNodeId[]>([]);
    const [planning, setPlanning] = useState(false);
    const closePlan = useCallback(() => { setPins([]); setPlanning(false); onSelectLand(null); }, [onSelectLand]);
    const header = useMobilePageHeader();
    const mobile = useMobileViewport();
    useEffect(() => {
        if (!selectedLand) return;
        const close = (event: KeyboardEvent) => {
            if (event.key === 'Escape') closePlan();
        };
        document.addEventListener('keydown', close);
        return () => document.removeEventListener('keydown', close);
    }, [selectedLand, closePlan]);
    const keystoneName = (id: KeystoneId) => t(`keystones.${id}.name`);
    const strategyText = useStrategyText();
    const words = buildWords(t, country);
    const floor = startingConditions(recipe.strategy);
    const presetChecks = recipe.strategy ? STRATEGY_SKILL_CHECKS[recipe.strategy] : {};
    const skills = discoverySkillsFor(country, recipe.strategy, recipe.progression);
    const nodes = recipeNodes(recipe);
    const blockedStars = starBlocked(recipe, country);
    const hiddenStars = hiddenOnMap(recipe, country);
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
    const selected = selectedLand ? starNode(selectedLand) : null;
    const selectedSkill = selected && skillById.get(selected.condition);
    const pendingPath = selectedLand && [...pins, selectedLand].reduce<StarNodeId[] | null>((path, land) => {
        const more = path && starPath(new Set([...nodes, ...path]), land, blockedStars);
        return path && more && [...path, ...more];
    }, []);
    const pendingRecipe = pendingPath?.length ? withStar(recipe, new Set([...nodes, ...pendingPath])) : null;
    const cost = pendingPath?.length ?? 0;
    const available = points - recipePoints(recipe);
    const reward = pendingRecipe ? progressionRewards(pendingRecipe).earned - progressionRewards(recipe).earned : 0;
    const affordable = cost <= available;
    const countChanges: CountChange[] = pendingRecipe ? (marketCountFor
        ? marketCountFor(recipe).map((market, index) => ({ label: market.label, before: market.count, after: marketCountFor(pendingRecipe)[index].count }))
        : [{ label: '', before: countFor(recipe), after: countFor(pendingRecipe) }]).flatMap(({ label, before, after }) => before === null || after === null ? [] : [{ label, before, after }]) : [];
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
    const shortName = (node: StarNode) => landName(t, levelLabel(node), words.wordsOf(node.condition));
    const along = (pendingPath ?? []).slice(0, pins.length ? undefined : -1).map(starNode).sort((a, b) => a.level - b.level);
    const alongNames = [...new Set(along.map(node => node.condition))].map(condition => {
        const values = along.filter(node => node.condition === condition).map(node => levelValue(levelLabel(node)));
        return t(`land.labels.${words.wordsOf(condition)}`, { value: [...new Set([values[0], values.at(-1)!])].join('~') });
    });
    const pickLand = (land: LandId) => { setCastleOpen(false); setKeystoneOpen(null); closePlan(); onSelectLand(land as StarNodeId); };
    const nextLeft = pendingRecipe && affordable ? available - cost + reward : undefined;
    const applyCondition = (id: ConditionId, level: number) => onChange(applyDiscoveryLevel(recipe, id, level));
    const conditions = star ? castleBuildings(country, recipe).map(({ land, skill, level, applied }) => ({
        land, condition: skill.id, applied, name: words.levelLabel(skill, (applied || level) - 1), limit: conditionLimit(skill.id),
        values: Array.from({ length: level }, (_, index) => words.levelLabel(skill, index)).map(label => levelValue(label) || label),
    })) : [];
    const cardsOf = (rows: ConditionRow[]) => rows.map(row => ({ land: row.land, name: shortName(starNode(row.land as StarNodeId)) }));
    const lostCards = [...cardsOf(conditions), ...recipe.keystone ? [{ land: keystoneLand(recipe.keystone), name: keystoneName(recipe.keystone) }] : []];
    const totalAfterReset = star ? totalFor(PROGRESSION_RECIPE) : null;
    const savesInCastle = !!applyLabel && !mobile;
    const countChange = countChanges.length > 0 && <p className={`tabular-nums ${styles.starCountChange}`} aria-live="polite">{countChanges.map(change => <span key={change.label}>
        {change.label} {change.before.toLocaleString(locale)} → <b>{t('starCountAfter', { count: change.after })}</b>
    </span>)}</p>;
    const isOwned = !!selected && nodes.has(selected.id);
    const canEnterWorld = !!world && !!star && !blocked && available >= 0;
    const enterWorld = (door?: LandId) => {
        closePlan();
        world?.onEnter({ lands: ['root', ...nodes, ...KEYSTONE_IDS.filter(id => keystoneState(recipe, id, points, country) === 'taken').map(keystoneLand)], door });
    };
    const ownedText = selected && t(recipe.applied?.[selected.condition] === 0 ? 'land.off' : 'land.owned');
    const alongText = alongNames.length > 0 && (pins.length ? alongNames.join(' · ') : t('land.along', { names: alongNames.join(', ') }));
    const voyageNotes = selected && pendingPath?.length ? [isIsland(selected.id) && t('land.overSea'), !seaLane(nodes).length && seaLane(new Set([...nodes, ...pendingPath])).length > 0 && t('land.laneOpens'),
        openVeins(new Set([...nodes, ...pendingPath])).length > openVeins(nodes).length && `${t('land.veinOpens')} · ${t('land.reward', { points: VEIN_REWARD })}`].flatMap(note => note || []) : [];
    const isWorldReached = reachesMapEnd(nodes), willOpenWorld = !!world && !world.isOpen && !isWorldReached && !!pendingPath && reachesMapEnd(pendingPath);
    if (willOpenWorld) voyageNotes.push(t('land.worldOpens'));
    const relics = relicSpots(foundRelics(recipe), [...nodes]);
    const landRelics = relics.filter(relic => relic.land === selected?.id).map(({ id }) => ({ id, text: t('land.relic', { name: t(`relics.${id}.name`), strategy: t(`collectionStrategies.${id}.name`) }) }));
    const planned = pins.length > 0 && t('land.planned', { count: cost });
    const landInfo = selected && selectedSkill && <div className={styles.landInfo}>
        <h3 id="land-title">{planned || levelLabel(selected)}</h3>
        {!pins.length && <p className={styles.landDesc}>{words.levelDesc(selectedSkill, selected.level - 1)}</p>}
        {isOwned ? <><p>{ownedText}</p>{landRelics.map(({ id, text }) => <p key={id}>{text}</p>)}</>
            : pendingRecipe ? <>
                {countChange}
                {previewDropped && previewDropped.count > 0 && <p className={styles.landDropped}>
                    {t('nextDrops')} {previewDropped.top.map(row => row.name).join(', ')} {previewDropped.count > previewDropped.top.length && t('droppedMore', { count: previewDropped.count - previewDropped.top.length })}
                </p>}
                {alongText && <p>{alongText}</p>}
                {voyageNotes.length > 0 && <p>{voyageNotes.join(' · ')}</p>}
                {reward > 0 && <p className={styles.landReward}>{t('land.reward', { points: reward })}</p>}
            </> : <p>{t('land.unreachable')}</p>}
        {!pins.length && <LandYield userId={userId} land={selected.id} nodes={nodes} taking={pendingPath ?? []} />}
    </div>;
    const closeLand = <button type="button" className={styles.landClose} aria-label={t('close')} onClick={closePlan}><X size={20} aria-hidden="true" /></button>;
    const cannotTake = blocked || !affordable, shortfall = !affordable && t('land.short', { points: cost - available });
    const take = () => { if (pendingRecipe) onChange(pendingRecipe); closePlan(); };
    const takeLand = pendingRecipe && <button type="button" className="service-button min-h-12 bg-brand px-4 text-base font-semibold text-brand-on" disabled={cannotTake} onClick={take}>
        {shortfall || t(pins.length ? 'land.takeAll' : 'land.take', { cost })}
    </button>;
    const planLands = pendingRecipe && <button type="button" aria-pressed={planning} className={`service-button ${styles.planLands}`} onClick={() => setPlanning(!planning)}>{t('land.plan')}</button>;
    const levels = STAR_NODES.filter(node => node.condition === selected?.condition).length;
    const landCard = selected && selectedSkill && <LandCard t={t} land={selected.id} stage={growthStage(new Set([...nodes, selected.id]), selected.id)} name={planned || levelLabel(selected)} shortName={planned || shortName(selected)} level={planned || levels < 2 ? undefined : `${selected.level} / ${levels}`} relics={landRelics} changes={countChanges}
        notes={[isOwned ? ownedText : !pendingRecipe && t('land.unreachable'), alongText, ...voyageNotes, reward > 0 && t('land.reward', { points: reward })].flatMap(note => note || [])}
        desc={planned ? undefined : words.levelDesc(selectedSkill, selected.level - 1)} onClose={closePlan}
        plan={pendingRecipe ? { isOn: planning, toggle: () => setPlanning(!planning) } : undefined}
        take={pendingRecipe ? { label: shortfall || t('land.grab', { cost }), isDisabled: cannotTake, run: take } : undefined}>
        {isOwned && landSkill(selected.id) && <LandYield userId={userId} land={selected.id} nodes={nodes} taking={[]} isShort />}
    </LandCard>;
    const tapLand = (land: StarNodeId) => {
        setKeystoneOpen(null);
        if (!planning || !selectedLand) { closePlan(); onSelectLand(land === selectedLand ? null : land); return; }
        if (!starCost(recipe, land, country)) return;
        const kept = [...pins, selectedLand].filter(id => id !== land);
        const picked = pins.includes(land) || land === selectedLand ? kept : [...kept, land];
        setPins(picked.slice(0, -1));
        onSelectLand(picked.at(-1) ?? null);
    };

    return <InvestmentBuild
        country={country} initialBuild={recipe.build} points={points}
        countFor={(build, full) => countFor(withoutApplied({ ...recipe, build }, full))}
        onBuildChange={build => onChange(withDiscoveryBuild(recipe, build))}
        onApply={onApply}
        applyLabel={applyLabel}
        applyState={applyState}
        pendingLeft={nextLeft}
        stocks={mobile && stocks}
        conditions={star && (conditions.length > 0
            ? <ConditionRows t={t} rows={conditions} onPick={pickLand} onApply={applyCondition} />
            : <p className={styles.noConditions}>{t('castle.empty')}</p>)}
        pendingCard={askReset => mobile && (landCard || recipe.progression && keystoneOpen && <KeystoneCard t={t} id={keystoneOpen} recipe={recipe} country={country} points={points} disabled={blocked}
            ownedLand={id => conditions.find(row => row.condition === id)?.land} onChange={onChange} onClose={() => setKeystoneOpen(null)} onReset={askReset} />)}
        keystone={askReset => recipe.progression && !mobile && <KeystoneSlot t={t} recipe={recipe} country={country} points={points} disabled={blocked}
            open={keystoneOpen} onOpen={id => { closePlan(); setKeystoneOpen(id); }} onChange={onChange} raceFor={raceFor && (to => raceFor(recipe, to))}
            blocking={id => cardsOf(conditions.filter(row => KEYSTONES[id].locks.includes(row.condition)))} onReset={askReset} />}
        marketCountFor={marketCountFor && ((build, full) => marketCountFor(withoutApplied({ ...recipe, build }, full)))}
        droppedFor={droppedFor && ((from, to, full) => droppedFor(withoutApplied({ ...recipe, build: from }, full), withoutApplied({ ...recipe, build: to }, full)))}
        map={star ? askReset => <>
            {header?.infoTarget && createPortal(<div data-land-header className={styles.landHeader}>
                {market}
                <p aria-live="polite"><small>{t(mobile ? 'left' : 'leftPoints')}</small><span><b className="tabular-nums">{Math.max(0, available)}{nextLeft !== undefined && ` → ${nextLeft}`}</b>{!(mobile && nextLeft !== undefined) && `/${points}`}{signupBonus ? <em>{t('signupBonus', { points: signupBonus })}</em> : null}</span></p>
            </div>, header.infoTarget)}
            <LandMap userId={userId} nodes={nodes} blocked={blockedStars} hidden={hiddenStars} drops={drops}
            cost={id => starCost(recipe, id, country)}
            selected={selectedLand ?? (keystoneOpen && keystoneLand(keystoneOpen))}
            pins={pins} relics={relics}
            isle={isle && { isLit: nodes.size > 0, lead: isle.lead, name: t('land.isle'), label: t('land.isleOpen'), onOpen: () => { closePlan(); setKeystoneOpen(null); isle.onOpen(); } }}
            world={canEnterWorld ? { isOpened: world.isOpen, name: t('land.worldName'), label: t(world.needsSave && !world.isOpen ? 'land.worldSave' : 'land.world'), onEnter: enterWorld } : undefined}
            path={pendingPath ?? (keystoneOpen && keystoneCost(recipe, keystoneOpen, country) !== null ? [...keystonePath(nodes, keystoneOpen, country)!, keystoneLand(keystoneOpen)] : [])}
            onTap={node => tapLand(node.id)}
            onCastle={() => { closePlan(); setCastleOpen(true); }} onHero={onHero}
            keystone={id => ({ state: KEYSTONE_MARKS[keystoneState(recipe, id, points, country)], cost: keystoneCost(recipe, id, country) })}
            onKeystoneTap={id => { closePlan(); setKeystoneOpen(mobile && keystoneOpen === id ? null : id); }}
            popover={!mobile && landInfo && <div role="dialog" aria-labelledby="land-title" className={styles.landPopover}>{closeLand}{landInfo}<div className={styles.popoverActions}>{planLands}{takeLand}</div></div>}
            effect={recipe.keystone && {
                boost: KEYSTONES[recipe.keystone].boost, locks: KEYSTONES[recipe.keystone].locks,
                gain: t(`keystones.${recipe.keystone}.badge`), locked: count => t('keystoneLockChip', { count }),
            }}
            labels={{
                map: t('land.map'), castle: t('land.castle'), mini: t('land.mini'), mine: t('land.mine'), worldOpened: t('land.worldOpened'), worldWay: t('land.worldWay'), all: t('land.all'), laneOpened: t('land.laneOpened'), laneCourse: `${t('land.laneCourse')} · ${t('land.reward', { points: LANE_REWARD })}`,
                vein: kind => ({ title: t(`land.veins.${kind}`), words: `${t('land.veinCourse', { condition: words.icon(conditionOf(VEINS[kind].from)!) })} · ${t('land.reward', { points: VEIN_REWARD })}` }),
                grown: land => t(`land.grown.${GROWING[land]!.name}`), grownBy: (condition, count) => t('land.grownBy', { condition: words.icon(condition), count }),
                condition: id => words.icon(id),
                node: (node, state) => landLabel(levelLabel(node), state),
                keystoneName,
                keystone: (id, state) => landLabel(keystoneName(id), state),
            }} />
            {castleOpen && <CastleSheet t={t} title={t('castle.lands', { count: recipePoints(recipe) })} count={total === null || !savesInCastle ? null : t('starCountAfter', { count: total })}
                rows={conditions}
                applyLabel={savesInCastle ? applyLabel : applyCountText(t, locale, countFor(recipe), marketCountFor?.(recipe))}
                applyDisabled={(savesInCastle && !!applyState) || blocked || available < 0 || total === null}
                onApply={() => { setCastleOpen(false); if (savesInCastle) onApply(); else onShowAll(); }}
                onLevel={applyCondition} onReset={askReset && (() => { setCastleOpen(false); askReset(); })}
                onWorld={canEnterWorld && world.isOpen && !isWorldReached ? () => { setCastleOpen(false); enterWorld(); } : undefined}
                onPick={pickLand} onClose={() => setCastleOpen(false)} />}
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
            onReset: canReset && recipe.progression ? () => { closePlan(); onChange({ ...PROGRESSION_RECIPE }); } : undefined,
            resetPreview: star && <>
                <LandCards lands={lostCards} lost />
                {total !== null && totalAfterReset !== null && <p className={`tabular-nums ${styles.starCountChange}`}><span>{total.toLocaleString(locale)} → <b>{t('starCountAfter', { count: totalAfterReset })}</b></span></p>}
            </>,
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
