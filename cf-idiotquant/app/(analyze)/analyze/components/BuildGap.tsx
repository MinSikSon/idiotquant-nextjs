'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import type { ConditionId } from '@/app/(screener)/screener/build';
import { buildWords } from '@/app/(screener)/screener/buildWords';
import { discoverySkillsFor, readDiscoveryCode, type DiscoveryRecipe } from '@/app/(screener)/screener/discovery';
import { LandSnapshot } from '@/app/(screener)/screener/components/LandSnapshot';
import { useDiscoveryText } from '@/app/(screener)/screener/components/DiscoveryEditor';
import { useRecipeText } from '@/app/(screener)/screener/components/useRecipeText';
import buildStyles from '@/app/(screener)/screener/components/build.module.css';
import { readSavedScreenerBuild } from '@/app/(screener)/screener/savedBuild';
import { shortScanDate } from '@/lib/mailingPreferences';
import { useClientQuery } from '@/lib/utils/clientQuery';
import type { BuildGap as Gap, GapCheck, PriceRange } from '@/lib/research/buildGap';
import styles from './BuildGap.module.css';
import widgetStyles from '../analyze.module.css';
import { initialTrendMetric, presetCriterion } from './MetricComparison';

type Country = 'KR' | 'US';
export type Loaded =
    | { state: 'none' }
    | { state: 'market'; market: Country; recipe: DiscoveryRecipe }
    | { state: 'gap'; code: string; recipe: DiscoveryRecipe; gap: Gap };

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

export function useBuildGap(country: Country, ticker: string | null) {
    const load = useCallback((signal: AbortSignal) => loadGap(country, ticker ?? '', signal), [country, ticker]);
    return useClientQuery(ticker ? load : null).result?.data;
}

const formatMoney = (country: Country, value: number, won: (value: string) => string) => country === 'US'
    ? `$${value.toLocaleString('en-US', { maximumFractionDigits: 2 })}`
    : won(Math.round(value).toLocaleString('ko-KR'));

function axisEnd(price: number) {
    const unit = 10 ** Math.floor(Math.log10(price * 2));
    return [1, 2, 2.5, 5, 10].map(step => step * unit).find(value => value >= price * 2)!;
}

const percent = (value: number, end: number) => `${Math.min(100, Math.max(0, value / end * 100))}%`;
const change = (to: number, from: number) => { const n = Math.round((to / from - 1) * 100); return `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}%`; };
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
                    <b data-long={words.icon(check.skill).length > 3 || undefined}>{words.icon(check.skill)}</b>
                    <span className="sr-only">{words.skillName(check.skill)} · {t(check.pass ? 'nowPass' : 'nowFail')}</span>
                </span>)}
            </span>}
            <span className={widgetStyles.tileLine}>{line}</span>
        </span>
    );
}

const LAND = { width: 366, height: 240 };
const DESKTOP_LAND = { width: 560, height: 250 };

export function BuildGap({ country, loaded, desktop }: {
    country: Country;
    loaded: Loaded | null | undefined;
    desktop?: { selected: ConditionId | null; onSelect: (id: ConditionId) => void };
}) {
    const t = useTranslations('analysis.buildGap');
    if (!loaded) return null;
    const card = `${buildStyles.build} ${styles.card}`;
    const marketName = (market: Country) => t(market === 'US' ? 'marketUS' : 'marketKR');
    if (loaded.state === 'none') return <section className={card} data-desktop={!!desktop || undefined} aria-label={t('title')}>
        <p className={styles.lead}>{t('emptyText')}</p>
        <Link href="/screener" className={styles.cta}>{t('emptyCta')}</Link>
    </section>;
    if (loaded.state === 'market') return <section className={card} data-desktop={!!desktop || undefined} aria-label={t('title')}>
        <p className={styles.lead}>{t('marketText', { market: marketName(loaded.market), here: marketName(country) })}</p>
        <Link href="/screener" className={styles.cta}>{t('marketCta', { here: marketName(country) })}</Link>
    </section>;
    return <GapResult country={country} loaded={loaded} desktop={desktop} className={card} />;
}

function GapResult({ country, loaded, desktop, className }: {
    country: Country;
    loaded: Extract<Loaded, { state: 'gap' }>;
    desktop?: { selected: ConditionId | null; onSelect: (id: ConditionId) => void };
    className: string;
}) {
    const t = useTranslations('analysis.buildGap');
    const locale = useLocale();
    const words = buildWords(useDiscoveryText(), country);
    const { gap, recipe, code } = loaded;
    const { name } = useRecipeText(country, recipe);
    const [picked, setPicked] = useState<ConditionId | null>(null);

    const skills = new Map(discoverySkillsFor(country, recipe.strategy, recipe.progression).map(skill => [skill.id, skill]));
    const judged = gap.checks.filter(check => !check.off);
    const passed = judged.filter(check => check.pass);
    const ordered = [...judged.filter(check => !check.pass), ...passed, ...gap.checks.filter(check => check.off)];
    const selected = desktop ? desktop.selected ?? initialTrendMetric(loaded) : picked ?? ordered[0]?.skill;
    const select = desktop?.onSelect ?? setPicked;

    const money = (value: number) => formatMoney(country, value, value => t('won', { value }));
    const scanDate = shortScanDate(gap.scanDate);
    const end = axisEnd(gap.price);
    const now = percent(gap.price, end);
    const { window } = gap;
    const headline = gap.passesAll ? t('headAll')
        : !window ? t('headNever')
        : window.max !== null && gap.price > window.max ? t('headMax', { price: money(window.max), change: change(window.max, gap.price) })
        : t('headMin', { price: money(window.min!), change: change(window.min!, gap.price) });

    const valueText = ({ skill, value, pass, off }: GapCheck) => {
        if (off) return t('off');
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
    const band = (range: PriceRange) => ({ left: percent(range.min ?? 0, end), right: `calc(100% - ${percent(range.max ?? end, end)})` });
    const labelOf = (check: GapCheck) => {
        const preset = presetCriterion(check, recipe.strategy, locale);
        return preset ? `${words.icon(check.skill)} ${preset}` : words.levelLabel(skills.get(check.skill)!, check.level - 1);
    };
    const track = (check: GapCheck) => {
        const bound = check.pass ? null : target(check, gap.price);
        return check.range && <div className={styles.track} aria-hidden="true">
            <i className={styles.okZone} style={band(check.range)} />
            {bound !== null && <i className={styles.gapZone} style={bound < gap.price
                ? { left: percent(bound, end), right: `calc(100% - ${now})` }
                : { left: now, right: `calc(100% - ${percent(bound, end)})` }} />}
            <i className={styles.now} style={{ left: now }} />
        </div>;
    };

    return (
        <section className={className} data-desktop={!!desktop || undefined} aria-label={t('title')}>
            <LandSnapshot className={styles.land} country={country} recipe={recipe} {...(desktop ? DESKTOP_LAND : LAND)} labels
                failed={new Set(judged.filter(check => !check.pass).map(check => check.skill))} />
            <div className={styles.verdict}>
                <p className={styles.lead}>
                    <b><mark>{name}</mark> {t('count', { passed: passed.length, total: judged.length })}</b>
                    <span>{headline}</span>
                </p>
                <ul className={styles.checks}>
                    {ordered.map(check => {
                        const open = selected === check.skill;
                        const state = check.off ? 'off' : check.pass ? 'pass' : 'fail';
                        return <li key={check.skill} data-state={state}>
                            <button type="button" aria-expanded={open} onClick={() => select(check.skill)}>
                                <i aria-hidden="true">{{ off: '–', pass: '✓', fail: '✗' }[state]}</i>
                                <strong>{labelOf(check)}</strong>
                                {!check.off && <span className="sr-only">{t(check.pass ? 'nowPass' : 'nowFail')}</span>}
                                <span>{valueText(check)}</span>
                            </button>
                            {open && <div className={styles.detail}>{track(check)}<p>{note(check)}</p></div>}
                        </li>;
                    })}
                </ul>
            </div>
            <p className={styles.src}>
                <span>{scanDate && t(desktop ? 'scanClose' : 'scanSource', { date: scanDate })}</span>
                <Link href={`/screener?r=${encodeURIComponent(code)}`}>{t('edit')}</Link>
            </p>
        </section>
    );
}
