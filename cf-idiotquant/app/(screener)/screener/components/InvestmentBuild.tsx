'use client';

import { useCallback, useRef, useState, type UIEvent } from 'react';
import { Lock, X } from 'lucide-react';
import {
    BUILD_POINTS, BUILD_TREES, SKILLS, buildCode, buildFilters, buildName, canRaise, funnelSteps, isUnlocked, lower, maxLevel, raise,
    spentPoints, treePoints, withLevel, type Build, type BuildFilters, type Skill, type SkillId, type TreeId,
} from '../build';
import styles from './build.module.css';

const GUIDE_SEEN_KEY = 'screener-build-guide-seen';
const SLOT_X = { left: 25, center: 50, right: 75 } as const;
const TIER_TOP = { 1: 0, 2: 148, 3: 296 } as const;
const NODE_HEIGHT = 118;

export const BUILD_GUIDE = [
    { title: '포인트 10개로 스킬을 찍어요', body: '스킬을 누르고 찍기를 고를 때마다 1레벨씩 올라 기준이 빡빡해져요. 남은 포인트는 위쪽에 있어요.' },
    { title: '위 스킬을 찍어야 아래가 열려요', body: '점선으로 이어진 스킬은 잠겨 있어요. 잠긴 스킬 밑에 열리는 조건이 적혀 있어요.' },
    { title: '몇 종목이 남는지 보고 정해요', body: '찍을 때마다 종목 수가 바로 바뀌어요. 마음에 들면 아래 버튼을 누르세요.' },
] as const;

const requirementText = (skill: Skill) => {
    const parent = SKILLS.find(item => item.id === skill.requires?.id);
    return parent ? `${parent.name} ${skill.requires!.level}레벨 필요` : '';
};

/** countFor 는 빌드에 맞는 종목 수를 돌려준다. 아직 모르면 null 이고 화면은 '—'로 둔다. */
export function InvestmentBuild({ country, initialBuild, guideRequest, countFor, onApply, onBuildChange, onSharePathChange,
    applyLabel = '이 빌드로 발굴', countLabel = '조건에 맞는', marketCounts }: {
    country: 'KR' | 'US';
    initialBuild: Build;
    guideRequest: number;
    countFor: (build: Build) => number | null;
    onApply: (build: Build, filters: Required<BuildFilters>) => void;
    onBuildChange?: (build: Build) => void;
    onSharePathChange?: (path?: string) => void;
    applyLabel?: string;
    countLabel?: string;
    /** 시장을 둘 다 고른 메일 설정처럼, 시장별 후보 수를 같은 너비로 나란히 보일 때 쓴다. */
    marketCounts?: { label: string; count: number | null }[];
}) {
    const [build, setBuildState] = useState(initialBuild);
    const setBuild = (next: Build) => { setBuildState(next); onBuildChange?.(next); };
    const [tree, setTree] = useState<TreeId>('value');
    const [selected, setSelected] = useState<SkillId | null>(null);
    const [guideStep, setGuideStep] = useState<number | null>(null);
    const [seenRequest, setSeenRequest] = useState(guideRequest);
    const [copied, setCopied] = useState(false);
    if (guideRequest !== seenRequest) {
        setSeenRequest(guideRequest);
        setGuideStep(0);
        setTree('value');
        setSelected(null);
    }

    const sharePath = `/screener?b=${buildCode(country, build)}`;
    const bindSection = useCallback((section: HTMLElement | null) => {
        if (!section || !onSharePathChange) return;
        onSharePathChange(sharePath);
        return () => onSharePathChange(undefined);
    }, [onSharePathChange, sharePath]);
    const showGuideOnce = useCallback((node: HTMLElement | null) => {
        if (node && !localStorage.getItem(GUIDE_SEEN_KEY)) setGuideStep(0);
    }, []);
    // 탭으로 움직이는 동안 지나가는 트리로 탭을 바꾸면 목적지가 바뀐다.
    const scrollTarget = useRef<number | null>(null);
    const treeFromScroll = useRef(false);
    const bindTrees = useCallback((node: HTMLDivElement | null) => {
        if (!node) return;
        if (treeFromScroll.current) { treeFromScroll.current = false; return; }
        const panel = node.querySelector<HTMLElement>(`[data-tree="${tree}"]`);
        if (!panel || Math.abs(node.scrollLeft - panel.offsetLeft) <= 2) return;
        scrollTarget.current = panel.offsetLeft;
        node.scrollTo({ left: panel.offsetLeft, behavior: 'smooth' });
    }, [tree]);

    const spent = spentPoints(build);
    const count = countFor(build);
    const funnel = funnelSteps(build).map(step => ({ label: step.label, count: countFor(step.build) }));
    const total = funnel[0].count;
    const shown = (value: number | null) => value === null ? '—' : value.toLocaleString('ko-KR');
    const skill = SKILLS.find(item => item.id === selected);

    const closeGuide = () => { localStorage.setItem(GUIDE_SEEN_KEY, '1'); setGuideStep(null); };
    const spot = (step: number) => guideStep === step ? styles.spot : undefined;
    const scrollToSpot = useCallback((node: HTMLElement | null) => {
        node?.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }, []);
    const share = async () => {
        const url = `${location.origin}${sharePath}`;
        if (navigator.share) { await navigator.share({ title: buildName(build, country), url }).catch(() => undefined); return; }
        await navigator.clipboard.writeText(url);
        setCopied(true);
    };
    const followScroll = (event: UIEvent<HTMLDivElement>) => {
        const node = event.currentTarget;
        if (scrollTarget.current !== null) {
            if (Math.abs(node.scrollLeft - scrollTarget.current) <= 2) scrollTarget.current = null;
            return;
        }
        const index = Math.round(node.scrollLeft / Math.max(1, node.clientWidth));
        const next = BUILD_TREES[index]?.id;
        if (next && next !== tree && node.scrollWidth > node.clientWidth + 2) { treeFromScroll.current = true; setTree(next); }
    };

    return <section ref={bindSection} aria-label="내 투자 빌드" className={styles.build}>
        <span ref={showGuideOnce} hidden />
        <header className={styles.head}>
            <h2 className={styles.title}>내 투자 빌드</h2>
            <p ref={guideStep === 0 ? scrollToSpot : undefined} className={`${styles.points} ${spot(0) ?? ''}`} aria-label={`남은 포인트 ${BUILD_POINTS - spent} / ${BUILD_POINTS}`}>
                <span className={styles.pointsLabel}>남은</span>
                <span aria-hidden="true" className={styles.coins}>{Array.from({ length: BUILD_POINTS }, (_, index) =>
                    <i key={index} data-on={index < BUILD_POINTS - spent} />)}</span>
                <b className="tabular-nums">{BUILD_POINTS - spent}</b>
            </p>
        </header>

        <div role="tablist" aria-label="스킬 트리" className={styles.tabs}>
            {BUILD_TREES.map(item => <button key={item.id} type="button" role="tab" aria-selected={tree === item.id}
                aria-controls={`build-tree-${item.id}`} onClick={() => setTree(item.id)} className={styles.tab}>
                {item.label}<em className="tabular-nums">{treePoints(build, item.id)}</em>
            </button>)}
        </div>

        <div ref={bindTrees} onScroll={followScroll} onTouchStart={() => { scrollTarget.current = null; }} className={styles.trees}>
            {BUILD_TREES.map(item => {
                const skills = SKILLS.filter(entry => entry.tree === item.id);
                return <div key={item.id} id={`build-tree-${item.id}`} role="tabpanel" data-tree={item.id} aria-label={`${item.label} 트리`} className={styles.tree}>
                    <h3 className={styles.treeHead}>{item.label}<small>{item.desc} · {treePoints(build, item.id)}포인트</small></h3>
                    <div className={styles.canvas}>
                        <svg aria-hidden="true" className={styles.lines} viewBox="0 0 100 420" preserveAspectRatio="none">
                            {skills.filter(entry => entry.requires).map(entry => {
                                const parent = SKILLS.find(other => other.id === entry.requires!.id)!;
                                return <line key={entry.id} x1={SLOT_X[parent.slot]} y1={TIER_TOP[parent.tier] + NODE_HEIGHT} x2={SLOT_X[entry.slot]} y2={TIER_TOP[entry.tier] + 4}
                                    data-on={build[entry.id] > 0} vectorEffect="non-scaling-stroke" />;
                            })}
                        </svg>
                        {skills.map(entry => {
                            const level = build[entry.id];
                            const locked = !isUnlocked(build, entry);
                            const current = level > 0 ? entry.levels(country)[level - 1].label : null;
                            return <button key={entry.id} type="button" onClick={() => setSelected(entry.id)}
                                ref={guideStep === 1 && entry.id === 'ncav' ? scrollToSpot : undefined}
                                className={`${styles.node} ${(guideStep === 0 && entry.id === 'pbr') || (guideStep === 1 && entry.id === 'ncav') ? styles.spot : ''}`}
                                style={{ left: `${SLOT_X[entry.slot]}%`, top: TIER_TOP[entry.tier] }}
                                data-slot={entry.slot} data-state={locked ? 'locked' : level > 0 ? 'on' : 'off'} aria-haspopup="dialog"
                                aria-label={`${entry.name}, ${level}/${maxLevel(entry)} 레벨${locked ? `, 잠김: ${requirementText(entry)}` : ''}`}>
                                <span className={styles.icon}>{locked ? <Lock size={16} aria-hidden="true" /> : entry.icon}</span>
                                <span className={styles.pips} aria-hidden="true">{Array.from({ length: maxLevel(entry) }, (_, index) => <i key={index} data-on={index < level} />)}</span>
                                <span className={styles.name}>{entry.name}</span>
                                <span className={styles.value}>{locked ? requirementText(entry) : current ?? entry.levels(country)[0].label}</span>
                            </button>;
                        })}
                    </div>
                </div>;
            })}
        </div>

        <div ref={guideStep === 2 ? scrollToSpot : undefined} className={`${styles.result} ${spot(2) ?? ''}`}>
            <div className={styles.summary}>
                <span className={styles.label}>빌드 이름</span>
                <strong className={styles.buildName}>{buildName(build, country)}</strong>
                <ol className={styles.funnel} aria-label="스킬 트리별 남은 종목 수">
                    {funnel.map(step => <li key={step.label}>
                        <span>{step.label}</span>
                        <i aria-hidden="true"><b style={{ width: `${total && step.count !== null ? (step.count / total) * 100 : 0}%` }} /></i>
                        <span className="tabular-nums">{shown(step.count)}</span>
                    </li>)}
                </ol>
            </div>
            <div className={styles.bar}>
                {marketCounts
                    ? <div className={styles.counts} aria-live="polite">
                        {marketCounts.map(market => <p key={market.label} className={styles.count}>{market.label}<b className="tabular-nums">{shown(market.count)}</b></p>)}
                    </div>
                    : <p className={styles.count} aria-live="polite">{countLabel}<b className="tabular-nums">{shown(count)}</b></p>}
                <button type="button" className="service-button min-h-11 shrink-0 whitespace-nowrap px-3 text-sm font-semibold" onClick={() => void share()}>{copied ? '복사됨' : '공유'}</button>
                <button type="button" className="service-button min-h-11 flex-1 whitespace-nowrap bg-brand px-3 text-sm font-semibold text-brand-on" disabled={count === null}
                    onClick={() => onApply(build, buildFilters(build, country))}>{applyLabel}</button>
            </div>
        </div>

        {skill && <>
            <div className={styles.dim} onClick={() => setSelected(null)} aria-hidden="true" />
            <div role="dialog" aria-modal="true" aria-labelledby="build-skill-title" className={styles.sheet}>
                <div className={styles.sheetHead}>
                    <h3 id="build-skill-title">{skill.name}</h3>
                    <span className="tabular-nums">{build[skill.id]}/{maxLevel(skill)} 레벨</span>
                    <button type="button" aria-label="닫기" className={styles.close} onClick={() => setSelected(null)}><X size={18} aria-hidden="true" /></button>
                </div>
                <p className={styles.desc}>{isUnlocked(build, skill) ? skill.desc : `잠겨 있어요. ${requirementText(skill)}.`}</p>
                <ol className={styles.levels}>
                    {skill.levels(country).map((level, index) => {
                        const at = countFor(withLevel(build, skill.id, index + 1));
                        return <li key={level.label} aria-current={build[skill.id] === index + 1 ? 'true' : undefined}>
                            <span>{index + 1}레벨 · {level.label}</span>
                            <span className="tabular-nums">{at === null ? '—' : `${shown(at)}종목`}</span>
                        </li>;
                    })}
                </ol>
                <div className={styles.sheetActions}>
                    <button type="button" className="service-button min-h-12 px-5 text-base font-semibold" disabled={build[skill.id] === 0}
                        onClick={() => setBuild(lower(build, skill.id))}>빼기</button>
                    <button type="button" className="service-button min-h-12 flex-1 bg-brand px-5 text-base font-semibold text-brand-on" disabled={!canRaise(build, skill.id)}
                        onClick={() => setBuild(raise(build, skill.id))}>
                        {build[skill.id] === maxLevel(skill) ? '최고 레벨' : spent >= BUILD_POINTS && isUnlocked(build, skill) ? '포인트 없음' : '찍기 · 1포인트'}
                    </button>
                </div>
            </div>
        </>}

        {guideStep !== null && <>
            <div className={styles.guideDim} aria-hidden="true" />
            <div role="dialog" aria-modal="true" aria-labelledby="build-guide-title" className={styles.coach} data-place={guideStep === 2 ? 'top' : 'bottom'}>
                <p className={styles.coachStep}>{guideStep + 1} / {BUILD_GUIDE.length}<span>투자 빌드 사용법</span></p>
                <h3 id="build-guide-title">{BUILD_GUIDE[guideStep].title}</h3>
                <p>{BUILD_GUIDE[guideStep].body}</p>
                <div className={styles.coachActions}>
                    <button type="button" className="service-button-quiet min-h-11 px-2 text-sm font-semibold" onClick={closeGuide}>건너뛰기</button>
                    <span aria-hidden="true" className={styles.coachDots}>{BUILD_GUIDE.map((_, index) => <i key={index} data-on={index === guideStep} />)}</span>
                    <button type="button" className="service-button min-h-11 bg-brand px-5 text-sm font-semibold text-brand-on"
                        onClick={() => guideStep === BUILD_GUIDE.length - 1 ? closeGuide() : setGuideStep(guideStep + 1)}>
                        {guideStep === BUILD_GUIDE.length - 1 ? '시작하기' : '다음'}
                    </button>
                </div>
            </div>
        </>}
    </section>;
}

/** 더 보기의 페이지 도구. 처음 화면 안내를 다시 띄울 수 있다. */
export function BuildUsageGuide({ onReplay }: { onReplay: () => void }) {
    return <details className="group">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100 focus-visible:outline-brand-ink dark:text-neutral-200 dark:hover:bg-surface-dark-hover [&::-webkit-details-marker]:hidden">
            투자 빌드 사용법
            <span aria-hidden="true" className="text-neutral-400 group-open:hidden">＋</span>
            <span aria-hidden="true" className="hidden text-neutral-400 group-open:inline">−</span>
        </summary>
        <ol className="grid gap-3 px-3 py-3">
            {BUILD_GUIDE.map((step, index) => <li key={step.title}>
                <h2 className="text-sm font-semibold">{index + 1}. {step.title}</h2>
                <p className="mt-1 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">{step.body}</p>
            </li>)}
        </ol>
        <div className="px-3 pb-3">
            <button type="button" onClick={onReplay} className="service-button min-h-11 w-full bg-brand px-4 text-sm font-semibold text-brand-on">화면에서 다시 보기</button>
        </div>
    </details>;
}
