'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type UIEvent } from 'react';
import { ChevronRight, Lock, Mail, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import {
    BUILD_MAX_POINTS, BUILD_POINTS, BUILD_TREES, SKILLS, buildCode, buildFilters, canRaise, funnelSteps, isUnlocked, lower, maxLevel, raise,
    spentPoints, treePoints, withLevel, type Build, type BuildFilters, type ConditionId, type Skill, type SkillId, type TreeId,
} from '../build';
import { buildWords, type BuildTranslate } from '../buildWords';
import type { BuildResets } from './useBuildResets';
import styles from './build.module.css';

const GUIDE_SEEN_KEY = 'screener-build-guide-seen';
const SLOT_X = { left: 25, center: 50, right: 75 } as const;
const TIER_TOP = { 1: 0, 2: 148, 3: 296 } as const;
const NODE_HEIGHT = 118;
const SKILL_PANEL_ID = 'build-skill-panel';

const BUILD_GUIDE = [0, 1, 2] as const;

export type BuildEditorOptions = {
    build: Build;
    /** 다른 기본 전략을 미리 보는 중. 트리는 보기만 하고 찍기·초기화·공유·결과 보기를 막는다. */
    preview?: boolean;
    translate: BuildTranslate;
    trees: readonly TreeId[];
    skills: readonly Skill<ConditionId>[];
    pointsSpent: (build: Build, tree?: TreeId) => number;
    floor: (id: ConditionId) => number;
    usesStandardPresetLevels: (id: ConditionId) => boolean;
    unlocked: (build: Build, skill: Skill<ConditionId>) => boolean;
    changeLevel: (build: Build, skill: Skill<ConditionId>, level: number) => Build;
    sharePath: (build: Build) => string;
    title: (build: Build) => string;
    funnel: (build: Build) => { label: string; count: number | null }[];
    /** 초기화하면 돌아가는 빌드. 고른 기본 전략만 찍힌 상태다. */
    startBuild: Build;
    /** 오늘 남은 초기화 횟수. 초기화는 확인을 거쳐 한 번을 쓴다. */
    resets: BuildResets;
};

export type MarketCount = { label: string; date?: string; count: number | null };

/** countFor 는 빌드에 맞는 종목 수를 돌려준다. 아직 모르면 null 이고 화면은 '—'로 둔다.
 *  full 을 주면 그 스킬은 적용 레벨을 낮춰 뒀어도 빌드의 레벨 그대로 센다(스킬 창의 레벨 줄).
 *  points 는 쓸 수 있는 포인트(회원은 업적만큼 10보다 많다). pointsDetail 을 주면 포인트를 눌러 받은 업적을 보는 시트를 연다. */
export function InvestmentBuild({ country, initialBuild, guideRequest, countFor, onApply, onBuildChange, onSharePathChange,
    applyLabel, countLabel, marketCountFor, onCountsClick, countsLabel, countCap, points = BUILD_POINTS, pointsDetail, onShare, guideEveryVisit = false, activation, editor }: {
    country: 'KR' | 'US';
    initialBuild: Build;
    guideRequest: number;
    countFor: (build: Build, full?: ConditionId) => number | null;
    onApply: (build: Build, filters: Required<BuildFilters>) => void;
    onBuildChange?: (build: Build) => void;
    onSharePathChange?: (path?: string) => void;
    applyLabel?: string;
    countLabel?: string;
    /** 시장을 둘 다 고른 메일 설정처럼, 시장별 후보 수를 같은 너비로 나란히 보일 때 쓴다. 스킬 시트의 레벨별 수도 시장마다 적는다. */
    marketCountFor?: (build: Build, full?: ConditionId) => MarketCount[];
    /** 메일 설정처럼 후보 수를 눌러 그 종목을 보여 줄 때. 주면 후보 수가 버튼이 되고 countsLabel 이 버튼 이름이다. */
    onCountsClick?: () => void;
    countsLabel?: string;
    /** 메일처럼 이 수만큼만 쓰일 때. 큰 숫자는 후보 수로 두고, 밑 봉투 알약에 실리는 수(후보와 cap 중 작은 값)를 적는다. */
    countCap?: number;
    points?: number;
    pointsDetail?: ReactNode;
    /** 링크를 보내거나 복사했을 때. */
    onShare?: () => void;
    /** 본 적이 있어도 들어올 때마다 사용법을 띄운다(로그인 전 메일 화면). */
    guideEveryVisit?: boolean;
    /** 찍은 스킬을 눌러 스위치로 켜고 끄고, 스킬 창에서 찍은 레벨 안의 적용 레벨을 고른다.
     *  적용 레벨을 낮추거나 끈 스킬은 레벨·포인트를 두고 조건에서만 낮아진다. */
    activation?: { appliedLevel: (id: ConditionId) => number; apply: (id: ConditionId, level: number) => void };
    editor?: BuildEditorOptions;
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
    const [reset, setReset] = useState<'confirm' | 'busy' | 'failed' | null>(null);
    const previewing = !!editor?.preview;
    if (previewing && selected) setSelected(null);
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
    // 탭으로 움직이는 동안 지나가는 트리로 탭을 바꾸면 목적지가 바뀐다.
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
        ? unlocked(skill) && levelOf(skill.id) < maxLevel(skill) && spent < points
        : canRaise(build, skill.id as SkillId, points);
    const withNewLevel = (skill: Skill<ConditionId>, level: number) => editor
        ? editor.changeLevel(build, skill, level)
        : withLevel(build, skill.id as SkillId, level);
    // 포인트보다 많이 찍힌 빌드(포인트가 많은 회원이 보낸 공유 링크)도 칸이 모자라지 않게 그린다.
    const budget = editor ? points : Math.max(points, spent);
    const left = Math.max(0, budget - spent);
    const overBudget = !!editor && spent > points;
    const refund = editor ? spent - editor.pointsSpent(editor.startBuild) : 0;
    // 포인트 한도를 넘은 빌드(공유 링크)는 횟수를 쓰지 않고 초기화해 결과를 볼 수 있게 한다.
    const confirmReset = async () => {
        if (!editor) return;
        setReset('busy');
        if (!overBudget && !await editor.resets.consume()) { setReset('failed'); return; }
        setBuild(editor.startBuild);
        setReset(null);
    };
    // 잠금이 풀렸지만 아직 0레벨이고 포인트가 남은 스킬. 다음에 찍을 곳으로 강조한다.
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
        <span aria-hidden="true" className={styles.coins}>{Array.from({ length: budget }, (_, index) =>
            <i key={index} data-on={index < left} data-earned={index >= BUILD_POINTS || undefined} />)}</span>
        <span className={editor ? styles.pointBalance : undefined}>
            <b className="tabular-nums">{left}{(pointsDetail || editor) && <small> / {budget}</small>}</b>
            {editor && !pointsDetail && <button type="button" className={`service-button ${styles.pointsReset}`}
                disabled={previewing || refund <= 0 || (!overBudget && !editor.resets.left)}
                aria-label={editor.resets.left === null ? t('reset') : t('resetLabel', { count: editor.resets.left })} title={t('resetHint')}
                onClick={() => setReset('confirm')}>{t('reset')}{editor.resets.left !== null && <span aria-hidden="true" className={`tabular-nums ${styles.resetsLeft}`}>{t('resetsLeft', { count: editor.resets.left })}</span>}</button>}
            {editor && <small className={styles.pointsUsed}>{t('pointsUsed', { points: spent })}</small>}
        </span>
    </>;
    const marketCounts = marketCountFor?.(build);
    const counts = marketCounts
        ? <div className={styles.counts} aria-live="polite">
            {marketCounts.map(market => <p key={market.label} className={styles.count}>{market.label}{market.date && <small> · {market.date}</small>}<b className="tabular-nums">{shownCount(market.count)}</b></p>)}
        </div>
        : <p className={styles.count} aria-live="polite">{countLabel ?? t('count')}<b className="tabular-nums">{shownCount(count)}</b></p>;

    return <section ref={bindSection} aria-label={t('title')} className={styles.build} data-discovery={editor ? true : undefined} data-activation={activation ? true : undefined} data-preview={previewing || undefined}>
        {!editor && <span ref={showGuideOnce} hidden />}
        <header className={styles.head}>
            <h2 className={styles.title}>{t('title')}</h2>
            {pointsDetail
                ? <button type="button" ref={guideStep === 0 ? scrollToSpot : undefined} className={pointsClass}
                    aria-label={`${pointsLabel} · ${t('pointsOpen')}`} onClick={() => setPointsOpen(true)}>{pointsInner}<span aria-hidden="true" className={styles.pointsMore}>›</span></button>
                : <p ref={guideStep === 0 ? scrollToSpot : undefined} className={pointsClass} aria-label={editor ? undefined : pointsLabel} aria-live={editor ? "polite" : undefined}>{pointsInner}</p>}
        </header>

        <div role="tablist" aria-label={t('treeTabs')} className={styles.tabs}>
            {trees.map(id => <button key={id} type="button" role="tab" aria-selected={tree === id}
                aria-controls={`build-tree-${id}`} onClick={() => { if (activation && id !== tree) setSelected(null); setTree(id); }} className={styles.tab}>
                {text.tree(id).label}<em className="tabular-nums">{pointsIn(id)}</em>
                {tree !== id && allSkills.some(entry => entry.tree === id && isReady(entry)) && <i className={styles.readyDot} title={t('treeReady')} />}
            </button>)}
        </div>

        {/* 미리보기 중엔 트리를 눌러지지 않게 한다. @types/react 18 에 inert 가 없어 펼쳐 넘긴다. */}
        <div ref={editor ? undefined : bindTrees} {...(previewing ? { inert: true } : {})} onScroll={editor ? undefined : followScroll} onTouchStart={() => { scrollTarget.current = null; }} className={styles.trees}>
            {trees.map(id => {
                const label = text.tree(id).label;
                const skills = allSkills.filter(entry => entry.tree === id);
                return <div key={id} id={`build-tree-${id}`} role="tabpanel" data-tree={id} data-active={tree === id}
                    aria-label={t('treePanel', { tree: label })} className={styles.tree}>
                    <h3 className={styles.treeHead}>{label}<small>{text.tree(id).desc} · {t('treePoints', { points: pointsIn(id) })}</small></h3>
                    <div className={styles.canvas}>
                        <svg aria-hidden="true" className={styles.lines} viewBox="0 0 100 420" preserveAspectRatio="none">
                            {skills.filter(entry => entry.requires).map(entry => {
                                const parent = skills.find(other => other.id === entry.requires?.id);
                                if (!parent) return null;
                                return <line key={entry.id} x1={SLOT_X[parent.slot]} y1={TIER_TOP[parent.tier] + NODE_HEIGHT} x2={SLOT_X[entry.slot]} y2={TIER_TOP[entry.tier] + 4}
                                    data-on={levelOf(entry.id) > 0} data-ready={isReady(entry)} vectorEffect="non-scaling-stroke" />;
                            })}
                        </svg>
                        {skills.map(entry => {
                            const level = levelOf(entry.id);
                            const base = floor(entry.id);
                            const bonus = base > 0 && level === base;
                            const locked = !unlocked(entry);
                            const ready = isReady(entry);
                            const applied = appliedOf(entry.id);
                            const inactive = level > 0 && applied === 0;
                            const chosen = selected === entry.id;
                            const open = !!activation && level > 0 && !locked && chosen;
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
                            const icon = <span className={styles.icon} aria-hidden="true">{locked ? <Lock size={16} /> : text.icon(entry.id)}</span>;
                            const pips = <span className={styles.pips} aria-hidden="true">{Array.from({ length: maxLevel(entry) }, (_, index) => <i key={index} data-on={index < level} data-unapplied={(index < level && index >= applied) || undefined} />)}</span>;
                            // 조건 문구·잠금 조건은 노드를 눌러 여는 창에서 보여 준다.
                            const caption = <span className={styles.name}>{name}</span>;
                            if (activation && level > 0 && !locked) {
                                return <div key={entry.id} {...nodeProps} data-switch-open={open || undefined}
                                    ref={guideStep === 1 && entry.id === 'ncav' ? scrollToSpot : undefined}>
                                    <button type="button" ref={chosen ? selectedControl : undefined} className={styles.nodeControl} role={open ? 'switch' : undefined}
                                        aria-checked={open ? !inactive : undefined} aria-expanded={open ? undefined : false}
                                        aria-haspopup={open ? undefined : 'dialog'} aria-controls={chosen ? SKILL_PANEL_ID : undefined}
                                        aria-label={open ? t('nodeSwitch', { name }) : label}
                                        onClick={() => open ? activation.apply(entry.id, inactive ? level : 0) : setSelected(entry.id)}>
                                        {open && <span className={styles.switchTrack} aria-hidden="true" />}
                                        {icon}
                                        {!open && <>{pips}{caption}</>}
                                    </button>
                                    {open && <>{pips}{caption}</>}
                                </div>;
                            }
                            return <button key={entry.id} type="button" {...nodeProps} aria-haspopup="dialog"
                                aria-label={label} onClick={() => setSelected(entry.id)}
                                aria-controls={activation && chosen ? SKILL_PANEL_ID : undefined}
                                aria-expanded={activation ? chosen : undefined}
                                ref={activation && chosen ? selectedControl : guideStep === 1 && entry.id === 'ncav' ? scrollToSpot : undefined}>
                                {icon}{pips}{caption}
                            </button>;
                        })}
                    </div>
                </div>;
            })}
        </div>

        {overBudget && <p className={styles.overBudget} role="status">{t('overBudget', { points: spent - points })}</p>}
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
                {onCountsClick
                    ? <button type="button" aria-label={countsLabel} className={styles.countsButton} onClick={onCountsClick}>{counts}<ChevronRight aria-hidden="true" size={16} /></button>
                    : counts}
                <button type="button" className="service-button min-h-11 shrink-0 whitespace-nowrap px-3 text-sm font-semibold" disabled={overBudget || previewing} onClick={() => void share()}>{copied ? t('copied') : t('share')}</button>
                <button type="button" className="service-button min-h-11 min-w-0 flex-1 break-keep bg-brand px-3 text-sm font-semibold leading-tight text-brand-on" disabled={count === null || overBudget || previewing}
                    onClick={() => onApply(build, buildFilters(build, country))}>{applyLabel ?? t('apply')}</button>
            </div>
        </div>

        {skill && <>
            {!activation && <div className={styles.dim} onClick={closeSkill} aria-hidden="true" />}
            <div id={SKILL_PANEL_ID} ref={skillPanel} role="dialog" aria-modal={activation ? undefined : true}
                aria-labelledby="build-skill-title" className={activation ? `${styles.sheet} ${styles.skillPanel}` : styles.sheet}>
                <div className={styles.sheetHead}>
                    <h3 id="build-skill-title">{text.skillName(skill.id)}</h3>
                    <span className="tabular-nums">{t('levelOf', { level: levelOf(skill.id), max: maxLevel(skill) })}</span>
                    <button type="button" aria-label={t('close')} className={styles.close} onClick={closeSkill}><X size={18} aria-hidden="true" /></button>
                </div>
                <p className={styles.desc}>{unlocked(skill) ? text.skillDesc(skill.id) : t('lockedDesc', { requirement: requirementText(skill) })}</p>
                {countCap !== undefined && <div className={styles.skillCurrentCounts} aria-live="polite" aria-atomic="true">
                    <span>{defaults('currentStockCount')}</span>
                    {marketCounts
                        ? <span className={styles.levelMarkets}>{marketCounts.map(market => <span key={market.label}>
                            <small>{market.label}</small><b className="tabular-nums">{shown(market.count)}</b>
                        </span>)}</span>
                        : <b className="tabular-nums">{shown(count)}</b>}
                </div>}
                <ol className={styles.levels}>
                    {skill.levels(country).map((level, index) => {
                        const rowLevel = index + 1;
                        const hidden = inactive || (editor && (!unlocked(skill) || rowLevel < floor(skill.id)));
                        const at = hidden ? null : countFor(withNewLevel(skill, rowLevel), skill.id);
                        const byMarket = hidden ? undefined : marketCountFor?.(withNewLevel(skill, rowLevel), skill.id);
                        // 찍은 레벨까지의 줄은 눌러서 그 레벨로 적용한다.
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
                </ol>
                <div className={styles.sheetActions}>
                    {!editor && <button type="button" className="service-button min-h-12 px-5 text-base font-semibold" disabled={levelOf(skill.id) <= floor(skill.id)}
                        onClick={() => setBuild(lower(build, skill.id as SkillId))}>{t('remove')}</button>}
                    <button type="button" className="service-button min-h-12 flex-1 bg-brand px-5 text-base font-semibold text-brand-on" disabled={!canAdd(skill)}
                        onClick={() => setBuild(editor ? withNewLevel(skill, levelOf(skill.id) + 1) : raise(build, skill.id as SkillId, points))}>
                        {levelOf(skill.id) === maxLevel(skill) ? t('maxLevel') : spent >= points && unlocked(skill) ? t('noPoints') : t(editor && levelOf(skill.id) === 0 ? 'add' : 'raise')}
                    </button>
                </div>
            </div>
        </>}

        {editor && reset && <>
            <div className={styles.dim} onClick={() => setReset(null)} aria-hidden="true" />
            <div role="dialog" aria-modal="true" aria-labelledby="build-reset-title" className={styles.sheet}>
                <div className={styles.sheetHead}>
                    <h3 id="build-reset-title">{t('resetTitle')}</h3>
                    <button type="button" aria-label={t('close')} className={styles.close} onClick={() => setReset(null)}><X size={18} aria-hidden="true" /></button>
                </div>
                <p className={styles.desc}>{t('resetBody', { points: refund })}<br />
                    {overBudget ? t('resetFree') : t('resetUses', { left: editor.resets.left ?? 0, next: Math.max(0, (editor.resets.left ?? 0) - 1) })}</p>
                {reset === 'failed' && <p className={styles.desc} role="alert">{t('resetFailed')}</p>}
                <div className={styles.sheetActions}>
                    <button type="button" className="service-button min-h-12 flex-1 px-5 text-base font-semibold" onClick={() => setReset(null)}>{t('cancel')}</button>
                    <button type="button" className="service-button min-h-12 flex-1 bg-brand px-5 text-base font-semibold text-brand-on"
                        disabled={reset !== 'confirm'} onClick={() => void confirmReset()}>{t('reset')}</button>
                </div>
            </div>
        </>}

        {pointsOpen && pointsDetail && <>
            <div className={styles.dim} onClick={() => setPointsOpen(false)} aria-hidden="true" />
            <div role="dialog" aria-modal="true" aria-labelledby="build-points-title" className={styles.sheet}>
                <div className={styles.sheetHead}>
                    <h3 id="build-points-title">{t('pointsTitle')}</h3>
                    <span className="tabular-nums">{points} / {BUILD_MAX_POINTS}</span>
                    <button type="button" aria-label={t('close')} className={styles.close} onClick={() => setPointsOpen(false)}><X size={18} aria-hidden="true" /></button>
                </div>
                <p className={styles.desc}>{t('pointsRule')}</p>
                {pointsDetail}
                <div className={styles.sheetActions}>
                    <button type="button" className="service-button min-h-12 flex-1 bg-brand px-5 text-base font-semibold text-brand-on" onClick={() => setPointsOpen(false)}>{t('close')}</button>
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

/** 더 보기의 페이지 도구. 처음 화면 안내를 다시 띄울 수 있다. */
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
