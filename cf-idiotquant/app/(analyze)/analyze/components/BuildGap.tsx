'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import type { ConditionId, TreeId } from '@/app/(screener)/screener/build';
import { buildWords } from '@/app/(screener)/screener/buildWords';
import { DISCOVERY_TREES, discoverySkillsFor, readDiscoveryCode, type DiscoveryRecipe } from '@/app/(screener)/screener/discovery';
import { useDiscoveryText } from '@/app/(screener)/screener/components/DiscoveryEditor';
import buildStyles from '@/app/(screener)/screener/components/build.module.css';
import { readSavedScreenerBuild } from '@/app/(screener)/screener/savedBuild';
import { useStrategyText } from '@/i18n/strategy-labels';
import { shortScanDate } from '@/lib/mailingPreferences';
import { useClientQuery } from '@/lib/utils/clientQuery';
import type { BuildGap as Gap, GapCheck, PriceRange } from '@/lib/research/buildGap';
import styles from './BuildGap.module.css';
import widgetStyles from '../analyze.module.css';
import { isTrendMetric, initialTrendMetric, presetCriterion } from './MetricComparison';

type Country = 'KR' | 'US';
export type Loaded =
    | { state: 'none' }
    | { state: 'market'; market: Country; recipe: DiscoveryRecipe }
    | { state: 'gap'; code: string; recipe: DiscoveryRecipe; gap: Gap };

/** 스크리너에 저장한 빌드를 불러와, 이 종목의 시장에 쓰는 빌드면 이 종목을 그 빌드로 잰다. 스캔에 종목이 없으면 null. */
async function loadGap(country: Country, ticker: string, signal: AbortSignal): Promise<Loaded | null> {
    const response = await fetch('/api/user/screener-build', { signal });
    const saved = response.ok ? readSavedScreenerBuild((await response.json())?.build) : null;
    const read = saved && readDiscoveryCode(saved.code);
    if (!saved || !read) return { state: 'none' };
    if (saved.view !== 'both' && saved.view !== country) return { state: 'market', market: saved.view, recipe: read.recipe };
    const params = new URLSearchParams({ country, ticker, code: saved.code });
    const gapResponse = await fetch(`/api/build-gap?${params}`, { signal });
    const body = gapResponse.ok ? await gapResponse.json() as { gap: Gap | null } : null;
    return body?.gap ? { state: 'gap', code: saved.code, recipe: read.recipe, gap: body.gap } : null;
}

/** 저장한 빌드로 잰 이 종목. 위젯과 판이 같은 결과를 쓰도록 한 번만 불러온다. ticker 가 없으면(로그인 전) 부르지 않는다. */
export function useBuildGap(country: Country, ticker: string | null) {
    const load = useCallback((signal: AbortSignal) => loadGap(country, ticker ?? '', signal), [country, ticker]);
    return useClientQuery(ticker ? load : null).result?.data;
}

const formatMoney = (country: Country, value: number, won: (value: string) => string) => country === 'US'
    ? `$${value.toLocaleString('en-US', { maximumFractionDigits: 2 })}`
    : won(Math.round(value).toLocaleString('ko-KR'));

// 스크리너 트리와 같은 자리(줄·칸)에 노드를 둔다. 분석 화면에 맞게 줄 간격만 줄였다.
const SLOT_X = { left: 20, center: 50, right: 80 } as const;
const TIER_TOP = { 1: 0, 2: 112, 3: 224 } as const;
const NODE_HEIGHT = 96;
const DESKTOP_TIER_TOP = { 1: 0, 2: 78, 3: 156 } as const;
const DESKTOP_NODE_HEIGHT = 69;

/** 축 끝값. 지금 주가가 축 가운데 언저리에 오도록 주가의 두 배를 1·2·2.5·5 단위로 올린다. */
function axisEnd(price: number) {
    const unit = 10 ** Math.floor(Math.log10(price * 2));
    return [1, 2, 2.5, 5, 10].map(step => step * unit).find(value => value >= price * 2)!;
}

const percent = (value: number, end: number) => `${Math.min(100, Math.max(0, value / end * 100))}%`;
const change = (to: number, from: number) => { const n = Math.round((to / from - 1) * 100); return `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}%`; };
/** 걸린 조건이 넘으려면 가야 하는 경계. 지금 주가에서 가까운 쪽이다. */
const target = ({ range }: GapCheck, price: number) =>
    !range ? null : range.max !== null && price > range.max ? range.max : range.min !== null && price < range.min ? range.min : null;

export function BuildGapSummary({ country, loaded, loggedIn }: { country: Country; loaded: Loaded | null | undefined; loggedIn: boolean }) {
    const t = useTranslations('analysis.buildGap');
    const words = buildWords(useDiscoveryText(), country);
    const note = (text: string) => <span className={widgetStyles.tileNote}>{text}</span>;
    if (!loggedIn) return note(t('widgetLogin'));
    if (!loaded) return null;
    if (loaded.state === 'none') return note(t('widgetEmpty'));
    if (loaded.state === 'market') return note(t('widgetMarket', { market: t(loaded.market === 'US' ? 'marketUS' : 'marketKR') }));
    const { gap } = loaded;
    const judged = gap.checks.filter(check => !check.off);
    const firstFail = judged.find(check => !check.pass);
    const preview = firstFail ? [...judged.filter(check => check !== firstFail).slice(0, 2), firstFail] : judged.slice(0, 3);
    const money = (value: number) => formatMoney(country, value, value => t('won', { value }));
    const { window } = gap;
    const line = gap.passesAll ? t('widgetAll')
        : !window ? t('widgetNever')
        : window.max !== null && gap.price > window.max ? t('widgetMax', { price: money(window.max), change: change(window.max, gap.price) })
        : t('widgetMin', { price: money(window.min!), change: change(window.min!, gap.price) });
    return (
        <span className={widgetStyles.tileFoot} data-stack>
            <span>
                <b className={widgetStyles.tileValue}>{judged.filter(check => check.pass).length}/{judged.length}</b>
                <span className={widgetStyles.tileSub}>{t('widgetPassed')}</span>
            </span>
            {preview.length > 0 && <span className={widgetStyles.buildPreview}>
                {preview.map(check => <span key={check.skill} data-pass={check.pass}>
                    <b>{words.icon(check.skill)}</b>
                    <span className="sr-only">{words.skillName(check.skill)} · {t(check.pass ? 'nowPass' : 'nowFail')}</span>
                </span>)}
            </span>}
            <span className={widgetStyles.tileLine}>{line}</span>
        </span>
    );
}

/** 「내 빌드와 비교」 카드. inPane 이면 작은 화면의 판 안에 놓여 판 제목줄이 이름을 대신하므로 카드 테두리와 제목을 뺀다. */
export function BuildGap({ country, loaded, inPane, desktop }: {
    country: Country;
    loaded: Loaded | null | undefined;
    inPane?: boolean;
    desktop?: { selected: ConditionId | null; onSelect: (id: ConditionId) => void };
}) {
    const t = useTranslations('analysis.buildGap');
    const locale = useLocale();
    const strategyText = useStrategyText();
    const discoveryText = useDiscoveryText();
    const words = buildWords(discoveryText, country);
    const [picked, setPicked] = useState<{ tree?: TreeId; skill?: ConditionId }>({});
    if (!loaded) return null;

    const marketName = (market: Country) => t(market === 'US' ? 'marketUS' : 'marketKR');
    const head = (recipe?: DiscoveryRecipe) => <div className={buildStyles.head}>
        {!inPane && <h2 className={buildStyles.title}>{t('title')}</h2>}
        {recipe && <span className={styles.name}>{recipe.strategy ? strategyText(recipe.strategy) : discoveryText('direct')}</span>}
    </div>;
    if (loaded.state === 'none') return <section className={`${buildStyles.build} ${styles.card}`} data-pane={inPane || undefined} data-desktop={!!desktop || undefined} aria-label={t('title')}>
        {head()}
        <p className={styles.lead}>{t('emptyText')}</p>
        <Link href="/screener" className={styles.cta}>{t('emptyCta')}</Link>
    </section>;
    if (loaded.state === 'market') return <section className={`${buildStyles.build} ${styles.card}`} data-pane={inPane || undefined} data-desktop={!!desktop || undefined} aria-label={t('title')}>
        {head(loaded.recipe)}
        <p className={styles.lead}>{t('marketText', { market: marketName(loaded.market), here: marketName(country) })}</p>
        <Link href="/screener" className={styles.cta}>{t('marketCta', { here: marketName(country) })}</Link>
    </section>;

    const { gap, recipe, code } = loaded;
    const skills = discoverySkillsFor(country, recipe.strategy);
    const checkOf = new Map(gap.checks.map(check => [check.skill, check]));
    const judged = gap.checks.filter(check => !check.off);
    const passed = judged.filter(check => check.pass).length;
    const firstFail = judged.find(check => !check.pass);
    const treeOf = (id: ConditionId) => skills.find(skill => skill.id === id)?.tree;
    const tree = picked.tree ?? (firstFail && treeOf(firstFail.skill)) ?? treeOf(gap.checks[0]?.skill) ?? 'value';
    // 고른 노드가 없으면 이 트리에서 걸린 조건, 없으면 이 트리의 첫 조건을 펼친다.
    const inTree = gap.checks.filter(check => treeOf(check.skill) === tree);
    const selectedId = desktop ? desktop.selected ?? initialTrendMetric(loaded) : picked.skill;
    const selected = desktop ? (selectedId ? checkOf.get(selectedId) : undefined)
        : (selectedId && checkOf.get(selectedId)) || inTree.find(check => !check.off && !check.pass) || inTree[0];
    const tierTop = desktop ? DESKTOP_TIER_TOP : TIER_TOP;
    const nodeHeight = desktop ? DESKTOP_NODE_HEIGHT : NODE_HEIGHT;
    const treeHeight = tierTop[3] + nodeHeight;

    const money = (value: number) => formatMoney(country, value, value => t('won', { value }));
    const scanDate = shortScanDate(gap.scanDate);
    const end = axisEnd(gap.price);
    const now = percent(gap.price, end);
    const { window } = gap;
    const headline = gap.passesAll ? t('headAll')
        : !window ? t('headNever')
        : window.max !== null && gap.price > window.max ? t('headMax', { price: money(window.max), change: change(window.max, gap.price) })
        : t('headMin', { price: money(window.min!), change: change(window.min!, gap.price) });

    const valueText = ({ skill, value, pass }: GapCheck) => {
        if (value === null) return pass ? t('nowPass') : t('nowFail');
        switch (skill) {
            case 'pbr': case 'per': return t('nowTimes', { value: value.toFixed(1) });
            case 'ncav': return t('nowValue', { value: value.toFixed(2) });
            case 'graham': return t('nowValue', { value: value.toFixed(1) });
            case 'roe': case 'w52': return t('nowPercent', { value: Math.round(value) });
            case 'mktcap': case 'liquid': return country === 'US'
                ? t('nowMillions', { value: Math.round(value).toLocaleString('en-US') })
                : t('nowBillions', { value: Math.round(locale === 'en' ? value / 10 : value).toLocaleString(locale) });
            default: return t('nowValue', { value });
        }
    };
    const note = (check: GapCheck) => {
        const { pass, range, off } = check;
        if (off) return t('noteOff');
        if (!range) return pass ? t('noteAlways') : t('noteNever');
        const bound = target(check, gap.price);
        if (!pass && bound !== null) return t(bound < gap.price ? 'noteFailMax' : 'noteFailMin', { price: money(bound), change: change(bound, gap.price) });
        if (!pass) return t('noteNever');
        return range.max !== null
            ? t('notePassMax', { price: money(range.max), room: change(range.max, gap.price) })
            : t('notePassMin', { price: money(range.min!), room: change(range.min!, gap.price) });
    };
    const badge = (check: GapCheck) => {
        if (check.off) return <b className={styles.badge} data-kind="off">{t('off')}</b>;
        if (check.pass) return <b className={styles.badge} data-kind="pass" aria-hidden>✓</b>;
        const bound = target(check, gap.price);
        return <b className={styles.badge} data-kind="fail">{bound === null ? '✗' : change(bound, gap.price)}</b>;
    };
    const band = (range: PriceRange) => ({ left: percent(range.min ?? 0, end), right: `calc(100% - ${percent(range.max ?? end, end)})` });
    const labelOf = (check: GapCheck) => {
        const skill = skills.find(item => item.id === check.skill)!;
        const preset = desktop ? presetCriterion(check, recipe.strategy, locale) : undefined;
        return preset ? `${words.icon(check.skill)} ${preset}` : words.levelLabel(skill, check.level - 1);
    };

    const renderTree = (id: TreeId) => {
        const treeSkills = skills.filter(skill => skill.tree === id);
        return (
            <div role={desktop ? undefined : "tabpanel"} className={styles.canvas} style={desktop ? { height: treeHeight } : undefined}>
                <svg aria-hidden="true" className={styles.lines} viewBox={`0 0 100 ${treeHeight}`} preserveAspectRatio="none">
                    {treeSkills.filter(skill => skill.requires).map(skill => {
                        const parent = treeSkills.find(other => other.id === skill.requires?.id);
                        return parent && <line key={skill.id} x1={SLOT_X[parent.slot]} y1={tierTop[parent.tier] + (desktop ? 48 : NODE_HEIGHT - 30)}
                            x2={SLOT_X[skill.slot]} y2={tierTop[skill.tier]} data-on={checkOf.has(skill.id)} vectorEffect="non-scaling-stroke" />;
                    })}
                </svg>
                {treeSkills.map(skill => {
                    const check = checkOf.get(skill.id);
                    const position = { left: `${SLOT_X[skill.slot]}%`, top: tierTop[skill.tier] };
                    const pips = <span className={styles.pips} aria-hidden>
                        {Array.from({ length: skill.levels(country).length }, (_, index) => <i key={index} data-on={index < (check?.level ?? 0)} />)}
                    </span>;
                    const inactive = <>
                        <span className={styles.icon} data-long={words.icon(skill.id).length > 3 || undefined}>{words.icon(skill.id)}</span>{pips}<span className={styles.nodeName}>{words.skillName(skill.id)}</span>
                    </>;
                    if (!check) return desktop && isTrendMetric(skill.id)
                        ? <button key={skill.id} type="button" className={styles.node} data-state="unused" style={position}
                            aria-label={`${words.skillName(skill.id)} · ${t('off')}`} aria-pressed={selectedId === skill.id}
                            onClick={() => desktop.onSelect(skill.id)}>{inactive}</button>
                        : <div key={skill.id} className={styles.node} data-state="unused" style={position} aria-hidden>{inactive}</div>;
                    const state = check.off ? 'off' : check.pass ? 'pass' : 'fail';
                    return <button key={skill.id} type="button" className={styles.node} data-state={state} style={position}
                        aria-pressed={(desktop ? selectedId : selected?.skill) === skill.id} aria-label={`${labelOf(check)} · ${note(check)}`}
                        onClick={() => desktop ? desktop.onSelect(skill.id) : setPicked({ tree: id, skill: skill.id })}>
                        <span className={styles.icon} data-long={words.icon(skill.id).length > 3 || undefined}>{words.icon(skill.id)}{badge(check)}</span>{pips}
                        <span className={styles.nodeName}>{words.skillName(skill.id)}</span>
                        {!check.off && <span className={styles.nodeValue}>{valueText(check)}</span>}
                    </button>;
                })}
            </div>
        );
    };
    return (
        <section className={`${buildStyles.build} ${styles.card}`} data-pane={inPane || undefined} data-desktop={!!desktop || undefined} aria-label={t('title')}>
            {!desktop && <>
                {head(recipe)}
                <p className={styles.src}>
                    <span>{t('source', { market: marketName(country) })}</span>
                    <Link href={`/screener?r=${encodeURIComponent(code)}`}>{t('edit')}</Link>
                </p>
                <p className={styles.lead}><b>{t('count', { passed, total: judged.length })}</b> · {headline}</p>
            </>}

            {desktop ? <div className={styles.desktopTrees}>
                {DISCOVERY_TREES.map(id => <section key={id} aria-label={words.tree(id).label}>
                    <h3>{words.tree(id).label}</h3>{renderTree(id)}
                </section>)}
            </div> : <>
                <div role="tablist" aria-label={t('treeTabs')} className={styles.tabs}>
                    {DISCOVERY_TREES.map(id => {
                        const counted = judged.filter(check => treeOf(check.skill) === id);
                        return <button key={id} type="button" role="tab" aria-selected={tree === id} className={styles.tab}
                            data-fail={counted.some(check => !check.pass) || undefined} onClick={() => setPicked({ tree: id })}>
                            {words.tree(id).label}<em>{counted.length ? `${counted.filter(check => check.pass).length}/${counted.length}` : '—'}</em>
                        </button>;
                    })}
                </div>

                {renderTree(tree)}
            </>}

            {selected && <div className={styles.detail} data-fail={!selected.off && !selected.pass}>
                <div className={styles.rowHead}>
                    <b>{labelOf(selected)}</b>
                    <span className={styles.value}>{selected.off ? t('off') : valueText(selected)}</span>
                </div>
                {!desktop && !selected.off && <>
                    <div className={styles.axis} aria-hidden>
                        <span style={{ left: 0 }}>0</span>
                        <span style={{ left: '50%' }}>{money(end / 2)}</span>
                        <span style={{ left: '100%' }}>{money(end)}</span>
                    </div>
                    <div className={styles.track} aria-hidden>
                        {selected.range ? <i className={styles.okZone} style={band(selected.range)} />
                            : selected.pass && <i className={styles.okZone} style={{ left: 0, right: 0 }} />}
                        {(() => {
                            const bound = !selected.pass ? target(selected, gap.price) : null;
                            if (bound === null) return null;
                            return <i className={styles.gapZone} style={bound < gap.price
                                ? { left: percent(bound, end), right: `calc(100% - ${now})` }
                                : { left: now, right: `calc(100% - ${percent(bound, end)})` }} />;
                        })()}
                        <i className={styles.now} style={{ left: now }} />
                    </div>
                </>}
                <p className={styles.note}>{note(selected)}</p>
            </div>}
            {desktop && !selected && selectedId && <p className={styles.note}>{t('noteOff')}</p>}
            {!desktop && <p className={styles.legend} aria-hidden>
                <span><i className={styles.lgOk} />{t('legendPass')}</span>
                <span><i className={styles.lgGap} />{t('legendGap')}</span>
                <span><i className={styles.lgNow} />{t('legendNow', { price: money(gap.price) })}</span>
            </p>}
            {desktop ? <p className={styles.src}>
                <b>{t('count', { passed, total: judged.length })}</b>
                {scanDate && <span>{t('scanClose', { date: scanDate })}</span>}
                <Link href={`/screener?r=${encodeURIComponent(code)}`}>{t('edit')}</Link>
            </p> : scanDate && <p className={styles.source}>{t('scanSource', { date: scanDate })}</p>}
        </section>
    );
}
