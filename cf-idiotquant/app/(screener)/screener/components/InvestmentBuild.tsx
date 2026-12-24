'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type UIEvent } from 'react';
import {
    ArrowDownToLine, ArrowLeftRight, Banknote, BookOpen, Building2, Check, ChevronRight, Coins, Crown, Flag, Gauge, Globe, Mail, Network, Receipt, Scale, Scissors,
    ShieldCheck, TrendingUp, Vault, type LucideIcon,
    RotateCcw, Share2,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import {
    BUILD_MAX_POINTS, BUILD_POINTS, BUILD_TREES, EMPTY_BUILD, SKILLS, buildCode, buildFilters, canRaise, funnelSteps, isUnlocked, lower, maxLevel, raise,
    spentPoints, treePoints, withLevel, type Build, type BuildFilters, type ConditionId, type Skill, type SkillId, type TreeId,
} from '../build';
import { SheetHead } from './SheetHead';
import type { BuildResets } from './useBuildResets';
import { buildWords, type BuildTranslate } from '../buildWords';
import styles from './build.module.css';

const GUIDE_SEEN_KEY = 'screener-build-guide-seen';
const SLOT_X = { left: 25, center: 50, right: 75 } as const;
const TIER_TOP = { 1: 0, 2: 128, 3: 256 } as const;
const CANVAS_HEIGHT = 324;
const ICON_SIZE = 56;
const BRANCH_GAP = 12;
const SEGMENTED_MAX = 5;
const SKILL_ICONS: Record<ConditionId, LucideIcon> = {
    pbr: Scale, per: Coins, graham: BookOpen, ncav: Vault,
    profit: TrendingUp, roe: Gauge, cash: Banknote, tax: Receipt,
    clean: ShieldCheck, mktcap: Building2, liquid: ArrowLeftRight, w52: ArrowDownToLine, outlier: Scissors,
    preferred: Crown, holding: Network, adr: Globe, china: Flag,
};
const SKILL_PANEL_ID = 'build-skill-panel';

const BUILD_GUIDE = [0, 1, 2] as const;

type Point = readonly [number, number];
const lerp = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const toPath = ([p0, p1, p2, p3]: readonly Point[]) => `M${p0.join(' ')}C${p1.join(' ')} ${p2.join(' ')} ${p3.join(' ')}`;

function branchCurve(from: Point, to: Point): Point[] {
    const middle = (from[1] + to[1]) / 2;
    return [from, [from[0], middle], [to[0], middle], to];
}

function splitCurve([p0, p1, p2, p3]: readonly Point[], t: number): Point[] {
    const a = lerp(p0, p1, t), b = lerp(p1, p2, t), c = lerp(p2, p3, t);
    const ab = lerp(a, b, t), bc = lerp(b, c, t);
    return [p0, a, ab, lerp(ab, bc, t)];
}

export const applyCountText = (t: BuildTranslate, locale: string, count: number | null, markets?: MarketCount[]) =>
    count === null || markets?.some(market => market.count === null) ? t('apply')
        : t('applyCount', { count: markets?.map(market => `${market.label} ${market.count!.toLocaleString(locale)}`).join(' · ') ?? count.toLocaleString(locale) });

function LevelRing({ level, applied, max }: { level: number; applied: number; max: number }) {
    const segment = 100 / max;
    const gap = max > 1 ? 4 : 0;
    const arc = (from: number, to: number, state: 'on' | 'unapplied', key: number) =>
        <circle key={key} r="44" pathLength="100" data-ring={state} strokeDasharray={`${to - from} 100`} strokeDashoffset={-from} />;
    const arcs = max <= SEGMENTED_MAX
        ? Array.from({ length: level }, (_, index) => arc(index * segment + gap / 2, (index + 1) * segment - gap / 2, index < applied ? 'on' : 'unapplied', index))
        : [applied < level && arc(applied * segment, level * segment, 'unapplied', 0), applied > 0 && arc(0, applied * segment, 'on', 1)];
    return <svg className={styles.ring} viewBox="-50 -50 100 100" aria-hidden="true">
        <g transform="rotate(-90)"><circle r="44" data-ring="track" />{arcs}</g>
    </svg>;
}

export type BuildEditorOptions = {
    build: Build;
    translate: BuildTranslate;
    trees: readonly TreeId[];
    skills: readonly Skill<ConditionId>[];
    pointsSpent: (build: Build, tree?: TreeId) => number;
    earnedPoints?: (build: Build) => number;
    signupBonus?: number;
    blocked?: boolean;
    floor: (id: ConditionId) => number;
    usesStandardPresetLevels: (id: ConditionId) => boolean;
    unlocked: (build: Build, skill: Skill<ConditionId>) => boolean;
    lockReason?: (skill: Skill<ConditionId>) => string | undefined;
    changeLevel: (build: Build, skill: Skill<ConditionId>, level: number) => Build;
    raiseCost?: (skill: Skill<ConditionId>) => number | null;
    sharePath: (build: Build) => string;
    title: (build: Build) => string;
    funnel: (build: Build) => { label: string; count: number | null }[];
    onReset?: () => void;
    resets?: BuildResets;
};

export type MarketCount = { label: string; date?: string; count: number | null };
export type DroppedStocks = { count: number; top: Record<string, any>[] };
type Drop = DroppedStocks & { id: ConditionId; level: number; left: number | null };

const DROP_SHOWN_MS = 3000;

export function InvestmentBuild({ country, initialBuild, guideRequest, countFor, onApply, onBuildChange, onSharePathChange,
    applyLabel, barExtra, countLabel, marketCountFor, droppedFor, keystone, onCountsClick, countsLabel, countCap, points = BUILD_POINTS, pointsDetail, onShare, guideEveryVisit = false, activation, editor, map, pendingLeft }: {
    country: 'KR' | 'US';
    initialBuild: Build;
    guideRequest: number;
    countFor: (build: Build, full?: ConditionId) => number | null;
    onApply: (build: Build, filters: Required<BuildFilters>) => void;
    onBuildChange?: (build: Build) => void;
    onSharePathChange?: (path?: string) => void;
    applyLabel?: string;
    countLabel?: string;
    marketCountFor?: (build: Build, full?: ConditionId) => MarketCount[];
    droppedFor?: (from: Build, to: Build, full: ConditionId) => DroppedStocks;
    barExtra?: ReactNode;
    keystone?: ReactNode;
    onCountsClick?: () => void;
    countsLabel?: string;
    countCap?: number;
    points?: number;
    pointsDetail?: ReactNode;
    onShare?: () => void;
    guideEveryVisit?: boolean;
    activation?: { appliedLevel: (id: ConditionId) => number; apply: (id: ConditionId, level: number) => void };
    editor?: BuildEditorOptions;
    map?: (select: (id: ConditionId) => void) => ReactNode;
    pendingLeft?: number;
}) {
    const defaults = useTranslations('investmentBuild');
    const t = editor?.translate ?? (defaults as unknown as BuildTranslate);
    const locale = useLocale();
    const text = buildWords(t, country);
    const allSkills: readonly Skill<ConditionId>[] = editor?.skills ?? SKILLS;
    const trees = editor?.trees ?? BUILD_TREES.map(item => item.id);
    const requirementText = text.requirement;
    const [localBuild, setBuildState] = useState(initialBuild);
    const build = editor?.build ?? localBuild;
    const setBuild = (next: Build) => { if (!editor) setBuildState(next); onBuildChange?.(next); };
    const [tree, setTree] = useState<TreeId>('value');
    const [selected, setSelected] = useState<ConditionId | null>(null);
    const selectedControl = useRef<HTMLButtonElement>(null);
    const skillPanel = useRef<HTMLDivElement>(null);
    const [guideStep, setGuideStep] = useState<number | null>(null);
    const [seenRequest, setSeenRequest] = useState(guideRequest);
    const [copied, setCopied] = useState(false);
    const [pointsOpen, setPointsOpen] = useState(false);
    const [drop, setDrop] = useState<Drop | null>(null);
    const [reset, setReset] = useState<'confirm' | 'busy' | 'failed' | null>(null);
    useEffect(() => {
        if (!drop) return;
        const timer = setTimeout(() => setDrop(null), DROP_SHOWN_MS);
        return () => clearTimeout(timer);
    }, [drop]);
    if (guideRequest !== seenRequest) {
        setSeenRequest(guideRequest);
        setGuideStep(0);
        setTree('value');
        setSelected(null);
    }

    const hasActivation = !!activation;
    const closeSkill = useCallback(() => {
        selectedControl.current?.focus({ preventScroll: true });
        setSelected(null);
    }, []);
    useEffect(() => {
        if (!hasActivation || !selected) return;
        const closeOnEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && !event.defaultPrevented) closeSkill();
        };
        document.addEventListener('keydown', closeOnEscape);
        return () => document.removeEventListener('keydown', closeOnEscape);
    }, [hasActivation, selected, closeSkill]);

    useLayoutEffect(() => {
        if (!hasActivation || !selected) return;
        const keepControlVisible = () => {
            const control = selectedControl.current?.getBoundingClientRect();
            const panel = skillPanel.current?.getBoundingClientRect();
            if (!control || !panel || control.right <= panel.left || control.left >= panel.right) return;
            const covered = control.bottom + 12 - panel.top;
            if (covered > 0) window.scrollBy({ top: covered, behavior: 'instant' });
        };
        keepControlVisible();
        window.addEventListener('resize', keepControlVisible);
        return () => window.removeEventListener('resize', keepControlVisible);
    }, [hasActivation, selected]);

    const sharePath = editor ? editor.sharePath(build) : `/build?b=${buildCode(country, build)}`;
    const bindSection = useCallback((section: HTMLElement | null) => {
        if (!section || !onSharePathChange) return;
        onSharePathChange(sharePath);
        return () => onSharePathChange(undefined);
    }, [onSharePathChange, sharePath]);
    const showGuideOnce = useCallback((node: HTMLElement | null) => {
        if (node && (guideEveryVisit || !localStorage.getItem(GUIDE_SEEN_KEY))) setGuideStep(0);
    }, [guideEveryVisit, setGuideStep]);
    const scrollTarget = useRef<number | null>(null);
    const treeFromScroll = useRef(false);
    const bindTrees = useCallback((node: HTMLDivElement | null) => {
        if (!node) return;
        if (treeFromScroll.current) { treeFromScroll.current = false; return; }
        const panel = node.querySelector<HTMLElement>(`[data-tree="${tree}"]`);
        if (!panel || node.scrollWidth <= node.clientWidth + 2) return;
        const left = node.scrollLeft + panel.getBoundingClientRect().left - node.getBoundingClientRect().left;
        if (Math.abs(node.scrollLeft - left) <= 2) return;
        scrollTarget.current = left;
        node.scrollTo({ left, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    }, [tree]);

    const spent = editor ? editor.pointsSpent(build) : spentPoints(build);
    const buildName = editor ? editor.title(build) : text.buildName(build);
    const pointsIn = (id: TreeId) => editor ? editor.pointsSpent(build, id) : treePoints(build, id);
    const floor = (id: ConditionId) => editor?.floor(id) ?? 0;
    const levelOf = (id: ConditionId) => build[id] ?? 0;
    const unlocked = (skill: Skill<ConditionId>) => editor ? editor.unlocked(build, skill) : isUnlocked(build, skill as Skill);
    const canAdd = (skill: Skill<ConditionId>) => editor
        ? !editor.blocked && unlocked(skill) && levelOf(skill.id) < maxLevel(skill) && spent + (editor.raiseCost ? editor.raiseCost(skill) ?? Infinity : 1) <= points
        : canRaise(build, skill.id as SkillId, points);
    const withNewLevel = (skill: Skill<ConditionId>, level: number) => editor
        ? editor.changeLevel(build, skill, level)
        : withLevel(build, skill.id as SkillId, level);
    const budget = editor ? points : Math.max(points, spent);
    const left = Math.max(0, budget - spent);
    const overBudget = !!editor && spent > points;
    const isReady = (skill: Skill<ConditionId>) => levelOf(skill.id) === 0 && canAdd(skill);
    const count = countFor(build);
    const funnel = editor?.funnel(build) ?? funnelSteps(build).map(step => ({ label: step.tree ? t('funnelTree', { tree: text.tree(step.tree).label }) : t('funnelAll'), count: countFor(step.build) }));
    const total = funnel[0].count;
    const shown = (value: number | null) => value === null ? '—' : value.toLocaleString(locale);
    const shownCount = (value: number | null) => countCap === undefined || value === null ? shown(value) : <>
        {shown(value)}
        <span className={styles.mailPill} data-empty={value === 0} aria-label={t('mailPicks', { count: Math.min(countCap, value) })}>
            <Mail aria-hidden="true" size={11} strokeWidth={2.4} />{Math.min(countCap, value)}
        </span>
    </>;
    const skill = allSkills.find(item => item.id === selected);
    const appliedOf = (id: ConditionId) => activation ? Math.min(levelOf(id), activation.appliedLevel(id)) : levelOf(id);
    const inactive = !!(skill && levelOf(skill.id) > 0 && appliedOf(skill.id) === 0);
    const nextDrop = skill && droppedFor && unlocked(skill) && levelOf(skill.id) < maxLevel(skill)
        ? droppedFor(build, withNewLevel(skill, levelOf(skill.id) + 1), skill.id) : null;
    const raiseSkill = (target: Skill<ConditionId>) => {
        const next = editor ? withNewLevel(target, levelOf(target.id) + 1) : raise(build, target.id as SkillId, points);
        const dropped = droppedFor?.(build, next, target.id);
        setDrop(dropped && dropped.count > 0 ? { ...dropped, id: target.id, level: levelOf(target.id) + 1, left: countFor(next, target.id) } : null);
        setBuild(next);
    };
    const lastPointWithoutReward = skill && left === 1 && canAdd(skill) && editor?.earnedPoints
        && editor.earnedPoints(withNewLevel(skill, levelOf(skill.id) + 1)) === editor.earnedPoints(build);

    const resets = editor?.onReset && editor.resets;
    const confirmReset = async () => {
        if (!editor?.onReset || !resets) return;
        setReset('busy');
        if (!overBudget && !await resets.consume()) { setReset('failed'); return; }
        setSelected(null);
        editor.onReset();
        setReset(null);
    };
    const closeGuide = () => { localStorage.setItem(GUIDE_SEEN_KEY, '1'); setGuideStep(null); };
    const spot = (step: number) => guideStep === step ? styles.spot : undefined;
    const scrollToSpot = useCallback((node: HTMLElement | null) => {
        node?.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }, []);
    const share = async () => {
        const url = `${location.origin}${sharePath}`;
        if (navigator.share) { await navigator.share({ title: buildName, url }).then(onShare, () => undefined); return; }
        await navigator.clipboard.writeText(url);
        setCopied(true);
        onShare?.();
    };
    const followScroll = (event: UIEvent<HTMLDivElement>) => {
        const node = event.currentTarget;
        if (scrollTarget.current !== null) {
            if (Math.abs(node.scrollLeft - scrollTarget.current) <= 2) scrollTarget.current = null;
            return;
        }
        const index = Math.round(node.scrollLeft / Math.max(1, node.clientWidth));
        const next = trees[index];
        if (next && next !== tree && node.scrollWidth > node.clientWidth + 2) { treeFromScroll.current = true; setTree(next); }
    };

    const pointsLabel = t('pointsLeft', { left, total: budget });
    const pointsClass = `${styles.points} ${spot(0) ?? ''}`;
    const pointsInner = <>
        <span className={styles.pointsLabel}>{t('left')}</span>
        {!editor && <span aria-hidden="true" className={styles.coins}>{Array.from({ length: budget }, (_, index) =>
            <i key={index} data-on={index < left} data-earned={index >= BUILD_POINTS || undefined} />)}</span>}
        <span className={editor ? styles.pointBalance : undefined}>
            <b className="tabular-nums">{left}{pendingLeft !== undefined && ` → ${pendingLeft}`}{(pointsDetail || editor) && <small> / {budget}</small>}</b>
            {editor?.signupBonus ? <small className={styles.pointsBonus}>{t('signupBonus', { points: editor.signupBonus })}</small> : null}
        </span>
        {resets && !pointsDetail && <button type="button" className={`service-button ${styles.pointsReset}`}
            disabled={spent <= 0 || (!overBudget && !resets.left)}
            aria-label={resets.left === null ? t('reset') : t('resetLabel', { count: resets.left })} title={t('resetHint')}
            onClick={() => setReset('confirm')}><RotateCcw size={20} aria-hidden="true" className={styles.resetIcon} /><span className={styles.resetLabel}>{t('reset')}</span>{resets.left !== null && <span aria-hidden="true" className={`tabular-nums ${styles.resetsLeft}`}>{t('resetsLeft', { count: resets.left })}</span>}</button>}
    </>;
    const marketCounts = marketCountFor?.(build);
    const applyCount = applyCountText(t, locale, count, marketCounts);
    const counts = marketCounts
        ? <div className={styles.counts} aria-live="polite">
            {marketCounts.map(market => <p key={market.label} className={styles.count}>{market.label}{market.date && <small> · {market.date}</small>}<b className="tabular-nums">{shownCount(market.count)}</b></p>)}
        </div>
        : <p className={styles.count} aria-live="polite">{countLabel ?? t('count')}<b className="tabular-nums">{shownCount(count)}</b></p>;

    return <section ref={bindSection} aria-label={t('title')} className={styles.build} data-discovery={editor ? true : undefined} data-map={map ? true : undefined} data-activation={activation ? true : undefined}>
        {!editor && <span ref={showGuideOnce} hidden />}
        <header className={styles.head}>
            <h2 className={styles.title}>{t('title')}</h2>
            {pointsDetail
                ? <button type="button" ref={guideStep === 0 ? scrollToSpot : undefined} className={pointsClass}
                    aria-label={`${pointsLabel} · ${t('pointsOpen')}`} onClick={() => setPointsOpen(true)}>{pointsInner}<span aria-hidden="true" className={styles.pointsMore}>›</span></button>
                : <p ref={guideStep === 0 ? scrollToSpot : undefined} className={pointsClass} aria-label={editor ? undefined : pointsLabel} aria-live={editor ? "polite" : undefined}>{pointsInner}</p>}
        </header>
        {keystone}

        {map ? <div ref={guideStep === 1 ? scrollToSpot : undefined} className={`${styles.map} ${spot(1) ?? ''}`}>{map(setSelected)}</div> : <>
        <div role="tablist" aria-label={t('treeTabs')} className={styles.tabs}>
            {trees.map(id => <button key={id} type="button" role="tab" aria-selected={tree === id}
                aria-controls={`build-tree-${id}`} onClick={() => { if (activation && id !== tree) setSelected(null); setTree(id); }} className={styles.tab}>
                {text.tree(id).label}<em className="tabular-nums">{pointsIn(id)}</em>
                {tree !== id && allSkills.some(entry => entry.tree === id && isReady(entry)) && <i className={styles.readyDot} title={t('treeReady')} />}
            </button>)}
        </div>

        <div ref={editor ? undefined : bindTrees} onScroll={editor ? undefined : followScroll} onTouchStart={() => { scrollTarget.current = null; }} className={styles.trees}>
            {trees.map(id => {
                const label = text.tree(id).label;
                const skills = allSkills.filter(entry => entry.tree === id);
                const branches = skills.flatMap(entry => {
                    const parent = skills.find(other => other.id === entry.requires?.id);
                    if (!parent || !entry.requires) return [];
                    const need = entry.requires.level;
                    const have = Math.min(levelOf(parent.id), need);
                    const curve = branchCurve([SLOT_X[parent.slot], TIER_TOP[parent.tier] + ICON_SIZE + BRANCH_GAP], [SLOT_X[entry.slot], TIER_TOP[entry.tier] - BRANCH_GAP]);
                    const fill = have / need;
                    return [{ id: entry.id, have, need, fill, path: toPath(curve), filled: toPath(splitCurve(curve, fill)), chip: splitCurve(curve, .55)[3] }];
                });
                return <div key={id} id={`build-tree-${id}`} role="tabpanel" data-tree={id} data-active={tree === id}
                    aria-label={t('treePanel', { tree: label })} className={styles.tree}>
                    <h3 className={styles.treeHead}>{label}<small>{text.tree(id).desc} · {t('treePoints', { points: pointsIn(id) })}</small></h3>
                    <div className={styles.canvas}>
                        <svg aria-hidden="true" className={styles.lines} viewBox={`0 0 100 ${CANVAS_HEIGHT}`} preserveAspectRatio="none">
                            {branches.map(branch => <g key={branch.id} data-lit={branch.fill > 0}>
                                <path d={branch.path} data-tube="edge" vectorEffect="non-scaling-stroke" />
                                <path d={branch.path} data-tube="core" vectorEffect="non-scaling-stroke" />
                                {branch.fill > 0 && <path d={branch.filled} data-tube="fill" vectorEffect="non-scaling-stroke" />}
                            </g>)}
                        </svg>
                        {branches.filter(branch => branch.fill < 1).map(branch => <span key={branch.id} aria-hidden="true" className={styles.branchChip}
                            data-lit={branch.fill > 0} style={{ left: `${branch.chip[0]}%`, top: branch.chip[1] }}>{branch.have}/{branch.need}</span>)}
                        {skills.map(entry => {
                            const level = levelOf(entry.id);
                            const base = floor(entry.id);
                            const bonus = base > 0 && level === base;
                            const locked = !unlocked(entry);
                            const ready = isReady(entry);
                            const applied = appliedOf(entry.id);
                            const inactive = level > 0 && applied === 0;
                            const chosen = selected === entry.id;
                            const open = !editor && !!activation && level > 0 && !locked && chosen;
                            const name = text.skillName(entry.id);
                            const label = locked
                                ? t('nodeLocked', { name, level, max: maxLevel(entry), requirement: requirementText(entry) })
                                : t(inactive ? 'nodeInactive' : ready ? 'nodeReady' : 'nodeLabel', { name, level, max: maxLevel(entry) });
                            const nodeProps = {
                                className: `${styles.node} ${(guideStep === 0 && entry.id === 'pbr') || (guideStep === 1 && entry.id === 'ncav') ? styles.spot : ''}`,
                                style: { left: `${SLOT_X[entry.slot]}%`, top: TIER_TOP[entry.tier] },
                                'data-slot': entry.slot,
                                'data-state': locked ? 'locked' : level > 0 ? 'on' : ready ? 'ready' : 'off',
                                'data-base': (bonus && !inactive) || undefined,
                                'data-inactive': inactive || undefined,
                            };
                            const SkillIcon = SKILL_ICONS[entry.id];
                            const icon = <span className={styles.icon} aria-hidden="true">
                                <SkillIcon size={24} strokeWidth={2} />
                                {!open && <LevelRing level={level} applied={applied} max={maxLevel(entry)} />}
                            </span>;
                            if (!editor && activation && level > 0 && !locked) {
                                return <div key={entry.id} {...nodeProps} data-switch-open={open || undefined}
                                    ref={guideStep === 1 && entry.id === 'ncav' ? scrollToSpot : undefined}>
                                    <button type="button" ref={chosen ? selectedControl : undefined} className={styles.nodeControl} role={open ? 'switch' : undefined}
                                        aria-checked={open ? !inactive : undefined} aria-expanded={open ? undefined : false}
                                        aria-haspopup={open ? undefined : 'dialog'} aria-controls={chosen ? SKILL_PANEL_ID : undefined}
                                        aria-label={open ? t('nodeSwitch', { name }) : label}
                                        onClick={() => open ? activation.apply(entry.id, inactive ? level : 0) : setSelected(entry.id)}>
                                        {open && <span className={styles.switchTrack} aria-hidden="true" />}
                                        {icon}
                                    </button>
                                </div>;
                            }
                            return <button key={entry.id} type="button" {...nodeProps} aria-haspopup="dialog"
                                aria-label={label} onClick={() => setSelected(entry.id)}
                                aria-controls={activation && chosen ? SKILL_PANEL_ID : undefined}
                                aria-expanded={activation ? chosen : undefined}
                                ref={activation && chosen ? selectedControl : guideStep === 1 && entry.id === 'ncav' ? scrollToSpot : undefined}>
                                {icon}
                            </button>;
                        })}
                    </div>
                </div>;
            })}
        </div>
        </>}

        {overBudget && !editor?.earnedPoints && <p className={styles.overBudget} role="status">{t('overBudget', { points: spent - points })}</p>}
        <div ref={guideStep === 2 ? scrollToSpot : undefined} className={`${styles.result} ${spot(2) ?? ''}`}>
            <div className={styles.summary}>
                <span className={styles.label}>{t('buildName')}</span>
                <strong className={styles.buildName}>{buildName}</strong>
                <ol className={styles.funnel} aria-label={t('funnel')}>
                    {funnel.map(step => <li key={step.label}>
                        <span>{step.label}</span>
                        <i aria-hidden="true"><b style={{ width: `${total && step.count !== null ? (step.count / total) * 100 : 0}%` }} /></i>
                        <span className="tabular-nums">{shown(step.count)}</span>
                    </li>)}
                </ol>
            </div>
            <div className={styles.bar}>
                {map && <strong className={styles.barName}>{buildName}</strong>}
                {barExtra}
                {onCountsClick
                    ? <button type="button" aria-label={countsLabel} className={styles.countsButton} onClick={onCountsClick}>{counts}<ChevronRight aria-hidden="true" size={16} /></button>
                    : counts}
                <button type="button" className={`service-button min-h-11 shrink-0 whitespace-nowrap px-3 text-sm font-semibold ${styles.barShare}`} disabled={overBudget || editor?.blocked} onClick={() => void share()}>{map && (copied ? <Check size={20} aria-hidden="true" className={styles.shareIcon} /> : <Share2 size={20} aria-hidden="true" className={styles.shareIcon} />)}<span>{copied ? t('copied') : t('share')}</span></button>
                <button type="button" className="service-button min-h-11 min-w-0 flex-1 break-keep bg-brand px-3 text-sm font-semibold leading-tight text-brand-on" disabled={count === null || overBudget || editor?.blocked}
                    onClick={() => onApply(build, buildFilters(editor ? EMPTY_BUILD : build, country))}>{map ? <><span className={styles.applyWide}>{applyLabel ?? t('apply')}</span><span className={styles.applyCount}>{applyCount}</span></> : applyLabel ?? t('apply')}</button>
            </div>
        </div>

        {skill && <>
            {!activation && <div className={styles.dim} onClick={closeSkill} aria-hidden="true" />}
            <div id={SKILL_PANEL_ID} ref={skillPanel} role="dialog" aria-modal={activation ? undefined : true}
                aria-labelledby="build-skill-title" className={activation ? `${styles.sheet} ${styles.skillPanel}` : styles.sheet}>
                <SheetHead className={styles.sheetHead} closeLabel={t('close')} onClose={closeSkill}>
                    <h3 id="build-skill-title">{text.skillName(skill.id)}</h3>
                    <span className="tabular-nums">{t('levelOf', { level: levelOf(skill.id), max: maxLevel(skill) })}</span>
                </SheetHead>
                <p className={styles.desc}>{unlocked(skill) ? text.skillDesc(skill.id) : editor?.lockReason?.(skill) ?? t('lockedDesc', { requirement: requirementText(skill) })}</p>
                {countCap !== undefined && <div className={styles.skillCurrentCounts} aria-live="polite" aria-atomic="true">
                    <span>{defaults('currentStockCount')}</span>
                    {marketCounts
                        ? <span className={styles.levelMarkets}>{marketCounts.map(market => <span key={market.label}>
                            <small>{market.label}</small><b className="tabular-nums">{shown(market.count)}</b>
                        </span>)}</span>
                        : <b className="tabular-nums">{shown(count)}</b>}
                </div>}
                {editor && activation ? <div className={styles.conditionControl}>
                    <div className={styles.unlockGauge} aria-hidden="true">
                        {Array.from({ length: maxLevel(skill) }, (_, index) =>
                            <i key={index} data-unlocked={index < levelOf(skill.id)} />)}
                    </div>
                    <div className={styles.conditionHead}>
                        <label htmlFor="build-applied-level">{t('appliedCondition')}</label>
                        <strong>{appliedOf(skill.id) === 0 ? t('conditionOff') : text.levelLabel(skill, appliedOf(skill.id) - 1)}</strong>
                    </div>
                    <div className={styles.conditionSlider}>
                        <button type="button" aria-label={t('conditionDecrease')} disabled={appliedOf(skill.id) === 0}
                            onClick={() => activation.apply(skill.id, appliedOf(skill.id) - 1)}>−</button>
                        <input id="build-applied-level" aria-label={t('appliedCondition')} type="range" min={0} max={levelOf(skill.id)}
                            value={appliedOf(skill.id)} disabled={levelOf(skill.id) === 0}
                            aria-valuetext={appliedOf(skill.id) === 0 ? t('conditionOff') : text.levelLabel(skill, appliedOf(skill.id) - 1)}
                            onChange={event => activation.apply(skill.id, Number(event.target.value))} />
                        <button type="button" aria-label={t('conditionIncrease')} disabled={appliedOf(skill.id) >= levelOf(skill.id)}
                            onClick={() => activation.apply(skill.id, appliedOf(skill.id) + 1)}>+</button>
                    </div>
                    <div className={styles.conditionBounds}><span>{t('conditionOff')}</span><span>{t('unlockedLevel', { level: levelOf(skill.id) })}</span></div>
                    {unlocked(skill) && levelOf(skill.id) < maxLevel(skill) && <div className={styles.nextUnlock}>
                        <span>{t('nextUnlock')}</span><strong>{text.levelLabel(skill, levelOf(skill.id))}</strong>
                        {nextDrop && nextDrop.count > 0 && <p className={styles.nextDrops}>
                            {t('nextDrops')} {nextDrop.top.map(row => <s key={row.ticker}>{row.name}</s>)}
                            {nextDrop.count > nextDrop.top.length && t('droppedMore', { count: nextDrop.count - nextDrop.top.length })}
                        </p>}
                    </div>}
                </div> : <ol className={styles.levels}>
                    {skill.levels(country).map((level, index) => {
                        const rowLevel = index + 1;
                        const hidden = inactive || (editor && (!unlocked(skill) || rowLevel < floor(skill.id)));
                        const at = hidden ? null : countFor(withNewLevel(skill, rowLevel), skill.id);
                        const byMarket = hidden ? undefined : marketCountFor?.(withNewLevel(skill, rowLevel), skill.id);
                        const choosable = !!activation && rowLevel <= levelOf(skill.id);
                        const current = appliedOf(skill.id) === rowLevel;
                        const lowered = current && rowLevel < levelOf(skill.id);
                        const label = editor && rowLevel <= floor(skill.id)
                            ? editor.usesStandardPresetLevels(skill.id)
                                ? t('presetLevel', { label: text.levelLabel(skill, index) })
                                : t('basePoints', { points: rowLevel })
                            : text.levelLabel(skill, index);
                        const rowText = <span>{t('levelRow', { level: rowLevel, label })}{lowered && <em className={styles.appliedTag}>{t('appliedTag')}</em>}</span>;
                        return <li key={level.label} aria-current={current ? 'true' : undefined} data-choosable={choosable || undefined}>
                            {choosable
                                ? <button type="button" role="radio" aria-checked={current} className={`service-button-quiet ${styles.levelChoice}`}
                                    onClick={() => activation!.apply(skill.id, rowLevel)}>{rowText}</button>
                                : rowText}
                            {byMarket
                                ? <span className={styles.levelMarkets}>{byMarket.map(market => <span key={market.label}><small>{market.label}</small><b className="tabular-nums">{shown(market.count)}</b></span>)}</span>
                                : <span className="tabular-nums">{at === null ? '—' : t('stocks', { count: at })}</span>}
                        </li>;
                    })}
                </ol>}
                {lastPointWithoutReward && <p role="status" className={styles.lastPointWarning}>{t('lastPointWarning')}</p>}
                {drop?.id === skill.id && <div role="status" className={styles.dropCard}>
                    <p>{t('levelRow', { level: drop.level, label: text.levelLabel(skill, drop.level - 1) })}</p>
                    <strong className="tabular-nums">{t('dropped', { count: drop.count })}{drop.left !== null && <em>{t('droppedLeft', { count: drop.left })}</em>}</strong>
                    <p>
                        {drop.top.map(row => {
                            const value = skill.rank?.value(row);
                            return <span key={row.ticker}><s>{row.name}</s>{value != null && <small className="tabular-nums">{value.toLocaleString(locale, { maximumFractionDigits: 1 })}</small>}</span>;
                        })}
                        {drop.count > drop.top.length && t('droppedMore', { count: drop.count - drop.top.length })}
                    </p>
                </div>}
                <div className={styles.sheetActions}>
                    {(!editor || (overBudget && !editor.earnedPoints)) && <button type="button" className="service-button min-h-12 px-5 text-base font-semibold" disabled={levelOf(skill.id) <= floor(skill.id)}
                        onClick={() => setBuild(editor ? withNewLevel(skill, levelOf(skill.id) - 1) : lower(build, skill.id as SkillId))}>{t('remove')}</button>}
                    <button type="button" className="service-button min-h-12 flex-1 bg-brand px-5 text-base font-semibold text-brand-on" disabled={!canAdd(skill)}
                        onClick={() => raiseSkill(skill)}>
                        {levelOf(skill.id) === maxLevel(skill) ? t('maxLevel') : spent >= points && unlocked(skill) ? t('noPoints') : t(editor ? 'unlockStep' : 'raise')}
                    </button>
                </div>
            </div>
        </>}

        {pointsOpen && pointsDetail && <>
            <div className={styles.dim} onClick={() => setPointsOpen(false)} aria-hidden="true" />
            <div role="dialog" aria-modal="true" aria-labelledby="build-points-title" className={styles.sheet}>
                <SheetHead className={styles.sheetHead} closeLabel={t('close')} onClose={() => setPointsOpen(false)}>
                    <h3 id="build-points-title">{t('pointsTitle')}</h3>
                    <span className="tabular-nums">{points} / {BUILD_MAX_POINTS}</span>
                </SheetHead>
                <p className={styles.desc}>{t('pointsRule')}</p>
                {pointsDetail}
                <div className={styles.sheetActions}>
                    <button type="button" className="service-button min-h-12 flex-1 bg-brand px-5 text-base font-semibold text-brand-on" onClick={() => setPointsOpen(false)}>{t('close')}</button>
                </div>
            </div>
        </>}

        {resets && reset && <>
            <div className={styles.dim} onClick={() => setReset(null)} aria-hidden="true" />
            <div role="dialog" aria-modal="true" aria-labelledby="build-reset-title" className={styles.sheet}>
                <SheetHead className={styles.sheetHead} closeLabel={t('close')} onClose={() => setReset(null)}>
                    <h3 id="build-reset-title">{t('resetTitle')}</h3>
                </SheetHead>
                <p className={styles.desc}>{t('resetBody', { points: spent })}<br />
                    {overBudget ? t('resetFree') : t('resetUses', { left: resets.left ?? 0, next: Math.max(0, (resets.left ?? 0) - 1) })}</p>
                {reset === 'failed' && <p className={styles.desc} role="alert">{t('resetFailed')}</p>}
                <div className={styles.sheetActions}>
                    <button type="button" className="service-button min-h-12 flex-1 px-5 text-base font-semibold" onClick={() => setReset(null)}>{t('cancel')}</button>
                    <button type="button" className="service-button min-h-12 flex-1 bg-brand px-5 text-base font-semibold text-brand-on"
                        disabled={reset !== 'confirm'} onClick={() => void confirmReset()}>{t('reset')}</button>
                </div>
            </div>
        </>}

        {guideStep !== null && <>
            <div className={styles.guideDim} aria-hidden="true" />
            <div role="dialog" aria-modal="true" aria-labelledby="build-guide-title" className={styles.coach} data-place={guideStep === 2 ? 'top' : 'bottom'}>
                <p className={styles.coachStep}>{guideStep + 1} / {BUILD_GUIDE.length}<span>{t('guide')}</span></p>
                <h3 id="build-guide-title">{t(`guide${BUILD_GUIDE[guideStep]}Title`)}</h3>
                <p>{t(`guide${BUILD_GUIDE[guideStep]}Body`)}</p>
                <div className={styles.coachActions}>
                    <button type="button" className="service-button-quiet min-h-11 px-2 text-sm font-semibold" onClick={closeGuide}>{t('skip')}</button>
                    <span aria-hidden="true" className={styles.coachDots}>{BUILD_GUIDE.map((_, index) => <i key={index} data-on={index === guideStep} />)}</span>
                    <button type="button" className={`service-button min-h-11 bg-brand px-5 text-sm font-semibold text-brand-on ${styles.coachNext}`}
                        onClick={() => guideStep === BUILD_GUIDE.length - 1 ? closeGuide() : setGuideStep(guideStep + 1)}>
                        {guideStep === BUILD_GUIDE.length - 1 ? t('start') : t('next')}
                    </button>
                </div>
            </div>
        </>}
    </section>;
}

export function BuildUsageGuide({ onReplay, translate }: { onReplay: () => void; translate?: BuildTranslate }) {
    const defaults = useTranslations('investmentBuild');
    const t = translate ?? (defaults as unknown as BuildTranslate);
    return <details className="group">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100 focus-visible:outline-brand-ink dark:text-neutral-200 dark:hover:bg-surface-dark-hover [&::-webkit-details-marker]:hidden">
            {t('guide')}
            <span aria-hidden="true" className="text-neutral-400 group-open:hidden">＋</span>
            <span aria-hidden="true" className="hidden text-neutral-400 group-open:inline">−</span>
        </summary>
        <ol className="grid gap-3 px-3 py-3">
            {BUILD_GUIDE.map(step => <li key={step}>
                <h2 className="text-sm font-semibold">{step + 1}. {t(`guide${step}Title`)}</h2>
                <p className="mt-1 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">{t(`guide${step}Body`)}</p>
            </li>)}
        </ol>
        <div className="px-3 pb-3">
            <button type="button" onClick={onReplay} className="service-button min-h-11 w-full bg-brand px-4 text-sm font-semibold text-brand-on">{t('replay')}</button>
        </div>
    </details>;
}
