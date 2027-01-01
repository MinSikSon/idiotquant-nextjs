'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { aheadOf, beatEveryone, changeIn, fullBar, holding, isCompared, pastCurve, PICK_SIZES, type PastPick, type PickSize, type RecordedStop } from '@/lib/pastTrip';
import { useClientQuery } from '@/lib/utils/clientQuery';
import type { RankAnswer } from '@/lib/buildRank';
import { BuildRank } from './BuildRank';
import { percent } from './Changes';
import { HoldButton } from './HoldButton';
import { CompareCurve, CompareTable, dateOf, PastCurve, PastTable } from './PastCurve';
import { ClockTravel, prefersStill, SeasonCalendar } from './TimeScene';
import { WoodSheet } from './WoodSheet';
import land from './land.module.css';
import styles from './expedition.module.css';

const KEEP_ANSWERS = 60 * 60_000;
const answers = new Map<string, { answer: unknown; until: number }>();

export const askPast = async <T,>(query: Record<string, string>, signal: AbortSignal) => {
    const asked = `${new URLSearchParams(query)}`, key = `${document.documentElement.lang}?${asked}`, kept = answers.get(key);
    if (kept && Date.now() < kept.until) return kept.answer as T;
    const response = await fetch(`/api/user/expedition/past?${asked}`, { signal, cache: 'no-store' });
    if (!response.ok) throw new Error('past_trip_unavailable');
    const answer = await response.json() as T;
    answers.set(key, { answer, until: Date.now() + KEEP_ANSWERS });
    return answer;
};
export const loadMonths = async (signal: AbortSignal) => (await askPast<{ months: string[] }>({}, signal)).months;
export const loadStops = async (months: string[], code: string, signal: AbortSignal) =>
    (await Promise.all(months.map(month => askPast<{ stop: RecordedStop | null }>({ month, code }, signal)))).flatMap(({ stop }) => stop ?? []);

export function PastTrip({ code, buildName, conditions, hero, sword, onLeave, onClose, onFinish }: {
    code: string;
    buildName: string;
    conditions: string[];
    hero: string;
    sword: string;
    onLeave: () => void;
    onClose: () => void;
    onFinish: () => void;
}) {
    const t = useTranslations('expedition.past'), shared = useTranslations('expedition'), format = useFormatter();
    const months = useClientQuery(loadMonths), known = months.result?.data;
    const loadKnown = useCallback((signal: AbortSignal) => loadStops(known!, code, signal), [known, code]);
    const trip = useClientQuery(known?.length ? loadKnown : null), found = trip.result?.data;
    const loadRank = useCallback((size: PickSize, signal: AbortSignal) => askPast<RankAnswer>({ rank: String(size), code }, signal), [code]);
    const left = useRef(false);
    useEffect(() => {
        if (!found?.length || left.current) return;
        left.current = true;
        onLeave();
    }, [found, onLeave]);
    const [size, setSize] = useState<PickSize>(5);
    const [comparing, setComparing] = useState(false);
    const stops = found?.map(stop => holding(stop, size));
    const [still] = useState(prefersStill);
    const [arrived, setArrived] = useState(false);
    const [skipping, setSkipping] = useState(false);
    const [seen, setSeen] = useState(1);
    const [at, setAt] = useState(0);
    const [tab, setTab] = useState<'month' | 'all' | 'rank'>('month');
    const page = useRef<HTMLDivElement>(null);
    useEffect(() => { page.current?.parentElement?.scrollTo(0, 0); }, [at, tab]);

    const monthName = (month: string) => format.dateTime(dateOf(month.replace('-', '')), { month: 'short', timeZone: 'UTC' });
    const dayName = (day: string) => format.dateTime(dateOf(day), { month: 'long', day: 'numeric', timeZone: 'UTC' });
    const visit = (index: number) => { if (stops && index >= 0 && index < seen) { setAt(index); setTab('month'); } };

    const shown = (): { title: string; tabbed?: boolean; body: ReactNode; action?: { label: string; primary: boolean; hold?: boolean; run: () => void } } => {
        const failed = months.result?.error || trip.result?.error, first = known?.[0];
        if (failed) return { title: t('past'), body: <p role="alert">{t('loadFailed')}</p>, action: { label: shared('reload'), primary: true, run: () => { months.retry(); trip.retry(); } } };
        if (known?.length === 0 || stops?.length === 0) return { title: t('past'), body: <p>{t('noRecords')}</p>, action: { label: shared('done'), primary: true, run: onClose } };
        if (!stops || !(arrived || still || skipping)) return {
            title: first ? t('rewinding', { month: monthName(first) }) : t('past'),
            body: <>
                {still ? <p role="status">{t('loading')}</p> : <ClockTravel label={t('clock')} hero={hero} sword={sword} first={first} ready={!!stops} onArrive={() => setArrived(true)} />}
                <div className={styles.build}><span>{shared('wearing')}</span><strong>{buildName}</strong><Conditions conditions={conditions} /></div>
            </>,
            action: still ? undefined : { label: t(skipping ? 'opening' : 'skip'), primary: false, run: () => setSkipping(true) },
        };
        const stop = stops[at], compared = stops.slice(0, seen).filter(isCompared), next = stops[seen], done = !next;
        const changeWith = (count: PickSize) => {
            const held = found!.slice(0, seen).map(item => holding(item, count)), month = held[at];
            return tab === 'all' ? pastCurve(held).at(-1)?.at(-1)?.picks ?? null : month.kind === 'visited' ? month.average : null;
        };
        const choose = (next: PickSize) => { setSize(next); setComparing(false); };
        const sizes = <Sizes size={tab === 'all' && comparing ? null : size} changeWith={changeWith} onSize={choose} onAll={tab === 'all' ? () => setComparing(true) : undefined} />;
        const together = pastCurve(stops.slice(0, seen)).at(-1)?.at(-1);
        return {
            title: done && tab !== 'month' ? t('journal') : t('arrived', { month: monthName(stop.month) }), tabbed: true,
            body: tab === 'month' ? <>
                <div className={styles.wall}>
                    <SeasonCalendar label={`${t('calendar', { month: monthName(stop.month) })}, ${t('between', { from: dayName(stop.from), to: dayName(stop.to) })}`} hero={hero} sword={sword} page={stop} tabbed={done} onSwipe={step => visit(at + step)} />
                    {done && <div className={styles.monthTabs}>{stops.map((item, index) => <button key={item.month} type="button" aria-pressed={index === at} onClick={() => visit(index)}>{monthName(item.month)}</button>)}</div>}
                </div>
                <div className={styles.board}>
                    <Against size={size} everyone={stop.kind === 'visited' ? stop.everyone : null} changeWith={changeWith} onSize={choose} />
                    <div key={`${stop.month}:${size}`} tabIndex={0} role="group" aria-label={t('picks')}>
                        {stop.kind === 'skipped' ? <><p>{t('skipped')}</p><p className={styles.quiet}>{t('missing', { conditions: stop.missing.join(' · ') })}</p></>
                            : stop.found === 0 ? <p>{t('nothing')}</p>
                                : <><PastPicks picks={stop.picks} />{stop.found < size && <p className={styles.quiet}>{t('onlyFound', { count: stop.found })}</p>}</>}
                    </div>
                </div>
            </> : tab === 'rank' ? <BuildRank stops={found!} size={size} buildName={buildName} load={loadRank} /> : comparing ? <>
                <p className={styles.headline}>{t('compareTitle')}</p>
                {sizes}
                <CompareCurve stops={found!.slice(0, seen)} all={found!} />
                <CompareTable stops={found!.slice(0, seen)} onSize={choose} />
                <p className={styles.quiet}>{t('caution')}</p>
            </> : <>
                <p className={styles.headline}>{!compared.length ? t('nothingCompared')
                    : done ? t.rich('wins', { total: compared.length, wins: compared.filter(beatEveryone).length, b: words => <b>{words}</b> })
                        : t.rich('soFar', { count: compared.length, change: percent(together!.picks), b: words => <b>{words}</b> })}</p>
                {sizes}
                <PastCurve stops={stops.slice(0, seen)} all={stops} size={size} />
                <PastTable stops={stops} seen={seen} onMonth={visit} />
                <p className={styles.quiet}>{t('caution')}</p>
            </>,
            action: next ? { label: t('turnTo', { month: monthName(next.month) }), primary: true, run: () => { setSeen(seen + 1); setAt(seen); setTab('month'); } }
                : { label: t('comeHome'), primary: true, hold: true, run: onFinish },
        };
    };
    const { title, tabbed, body, action } = shown(), allSeen = !!stops && seen >= stops.length;

    return <WoodSheet tall tabsBeside={tabbed && 'always'} label={title} closeLabel={shared('close')} onClose={onClose}
        tabs={tabbed && <div role="tablist" className={land.sheetTabs}>{(['month', 'all', ...allSeen ? ['rank' as const] : []] as const).map(item =>
            <button key={item} type="button" role="tab" aria-selected={item === tab} onClick={() => setTab(item)}>{t(`tabs.${item}`)}</button>)}</div>}
        footer={action && (action.hold ? <HoldButton key={action.label} label={action.label} className={styles.action} onHeld={action.run} />
            : <button type="button" className={`${land.pixelButton} ${styles.action} ${action.primary ? land.primary : ''}`} onClick={action.run}>{action.label}</button>)}>
        <div ref={page} className={styles.trip} data-view={tabbed && tab}>{body}</div>
    </WoodSheet>;
}

export function Conditions({ conditions }: { conditions: string[] }) {
    return conditions.length > 0 && <ul className={styles.conditions}>{conditions.map(condition => <li key={condition}>{condition}</li>)}</ul>;
}

export function Sizes({ size, changeWith, onSize, onAll }: { size: PickSize | null; onAll?: () => void; changeWith: (size: PickSize) => number | null; onSize: (size: PickSize) => void }) {
    const t = useTranslations('expedition.past');
    return <div role="group" aria-label={t('sizes')} className={styles.sizes}>{PICK_SIZES.map(count => {
        const change = changeWith(count);
        return <button key={count} type="button" aria-pressed={count === size} onClick={() => onSize(count)}><span>{t('top', { count })}</span><b>{change === null ? '–' : percent(change)}</b></button>;
    })}{onAll && <button type="button" aria-pressed={size === null} onClick={onAll}><span>{t('together')}</span><b>{t('togetherShort')}</b></button>}</div>;
}

const HALF_PLOT = 18;

function Against({ size, everyone, changeWith, onSize }: { size: PickSize; everyone: number | null; changeWith: (size: PickSize) => number | null; onSize: (size: PickSize) => void }) {
    const t = useTranslations('expedition.past');
    const columns = PICK_SIZES.map(count => {
        const change = changeWith(count);
        return { count, change, ahead: change === null || everyone === null ? 0 : aheadOf(change, everyone) };
    });
    const widest = Math.max(.01, ...columns.map(({ ahead }) => Math.abs(ahead)));
    return <div role="group" aria-label={t('sizes')} className={styles.against} style={{ '--half': `${HALF_PLOT}px` } as CSSProperties}>
        <p><em>{t('base')}</em><span>{t('everyoneShort')}</span><b>{everyone === null ? '–' : percent(everyone)}</b></p>
        {columns.map(({ count, change, ahead }) => <button key={count} type="button" aria-pressed={count === size} onClick={() => onSize(count)}>
            {ahead !== 0 && <i aria-hidden="true" data-down={ahead < 0 || undefined} style={{ height: Math.max(2, Math.round(Math.abs(ahead) / widest * HALF_PLOT)) }} />}
            <span>{t('top', { count })}</span><b>{change === null ? '–' : percent(change)}</b>
        </button>)}
    </div>;
}

function PastPicks({ picks }: { picks: PastPick[] }) {
    const t = useTranslations('expedition.past'), format = useFormatter();
    const won = (price: number) => format.number(price);
    const left = picks.filter(pick => changeIn(pick) === null).length, full = fullBar(picks.map(changeIn));
    return <>
        <ul className={styles.rises}>{picks.map(pick => {
            const change = changeIn(pick), width = Math.abs(change ?? 0) / full;
            return <li key={pick.ticker} data-way={change ? change < 0 ? 'down' : 'up' : undefined}>
                <i aria-hidden="true" data-cut={width > 1 || undefined} style={{ width: `${Math.min(1, width) * 100}%` }} />
                <span>{pick.name}<small>{pick.kind === 'unclear' ? t('unclearWhy') : pick.kind === 'delisted' || pick.kind === 'left' ? t(pick.kind, { was: won(pick.was) }) : pick.now === null ? t('price', { was: won(pick.was) }) : t(pick.converted ? 'convertedPrices' : 'prices', { was: won(pick.was), now: won(pick.now) })}</small></span>
                <b>{change === null ? t(pick.kind === 'unclear' ? 'unclear' : 'gone') : percent(change)}</b>
            </li>;
        })}</ul>
        {left > 0 && left < picks.length && <p className={styles.quiet}>{t('averageFrom', { count: picks.length - left })}</p>}
        {picks.some(pick => pick.converted) && <p className={styles.quiet}>{t('convertedWhy')}</p>}
    </>;
}
