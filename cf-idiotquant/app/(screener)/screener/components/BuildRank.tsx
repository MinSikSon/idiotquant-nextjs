'use client';

import { useCallback, useState, type PointerEvent } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { FEWEST_FOUND, rankBuild, spreadOf, topPercent, upperHalf, type Placed, type RankAnswer, type RankedMonth } from '@/lib/buildRank';
import type { PickSize, RecordedStop } from '@/lib/pastTrip';
import { useClientQuery } from '@/lib/utils/clientQuery';
import { percent } from './Changes';
import { dateOf } from './PastCurve';
import styles from './expedition.module.css';

const MINE = '#6a34a0', BUILDS = '#c8844c', EVERYONE = '#80664f';
const WIDTH = 342;
const YEAR_RANGE = { low: -.5, high: .7, step: .05, tick: .2 }, MONTH_RANGE = { low: -.3, high: .4, step: .025, tick: .1 };

export function BuildRank({ stops, size, buildName, load }: { stops: RecordedStop[]; size: PickSize; buildName: string; load: (size: PickSize, signal: AbortSignal) => Promise<RankAnswer> }) {
    const t = useTranslations('expedition.past.rank'), past = useTranslations('expedition.past'), shared = useTranslations('expedition'), format = useFormatter();
    const { result, retry } = useClientQuery(useCallback((signal: AbortSignal) => load(size, signal), [load, size]));
    const [chosen, setChosen] = useState<string | null>(null);
    const monthName = (month: string) => format.dateTime(dateOf(month.replace('-', '')), { month: 'short', timeZone: 'UTC' });
    if (result?.error) return <><p role="alert">{t('loadFailed')}</p><button type="button" className={styles.rankAgain} onClick={retry}>{shared('reload')}</button></>;
    if (!result?.data) return <p role="status">{t('loading')}</p>;
    const rank = rankBuild(stops, size, result.data);
    if (rank.kind === 'preparing') return <p>{t('preparing')}</p>;
    const worn = <div className={styles.build}><span>{t('worn')}</span><strong>{buildName}</strong></div>;
    if (rank.kind === 'unranked') return <>
        {worn}
        <p className={styles.rankPlace}><b>{t('none')}</b><span>{rank.short ? t('short', { least: FEWEST_FOUND, count: rank.short }) : t('skipped', { count: rank.skipped })}</span></p>
        <table className={styles.months}>
            <thead><tr><th scope="col">{past('month')}</th><th scope="col">{t('found')}</th></tr></thead>
            <tbody>{rank.months.map(({ month, found }) => <tr key={month}><th scope="row">{monthName(month)}</th><td>{found === null ? past('passedBy') : t(found < FEWEST_FOUND ? 'few' : 'enough', { count: found })}</td></tr>)}</tbody>
        </table>
        {rank.short > 0 && <p className={styles.quiet}>{t('loosen')}</p>}
    </>;
    const { year, months, since } = rank, month = months.find(item => item.month === chosen), shown = month ?? year;
    return <>
        {worn}
        <p className={styles.rankPlace}><span>{t('year', { count: months.length })}</span><b>{t('top', { percent: topPercent(year.higher) })}</b><span>{t('upper', { total: months.length, count: months.filter(upperHalf).length })}</span></p>
        <div className={styles.since}>
            <span>{since ? t('sinceFrom', { month: monthName(since.month) }) : t('since')}</span>
            <b>{since ? t('top', { percent: topPercent(since.higher) }) : t(result.data.savedDay ? 'soon' : 'unsaved')}</b>
            {since && <small>{t('against', { mine: percent(since.mine), everyone: percent(since.everyone) })}</small>}
        </div>
        <h3 className={styles.rankHead}>{t('byMonth')}</h3>
        <Journey months={months} chosen={chosen} nameOf={monthName} onChoose={item => setChosen(item === chosen ? null : item)} />
        <div className={styles.rankHead}>
            <h3>{month ? t('monthSpread', { month: monthName(month.month) }) : t('yearSpread')}</h3>
            {month ? <button type="button" onClick={() => setChosen(null)}>{t('showYear')}</button> : <small>{t('tapMonth')}</small>}
        </div>
        <Spread key={chosen} placed={shown} range={month ? MONTH_RANGE : YEAR_RANGE} />
        <table className={styles.months}><tbody>
            <tr><th scope="row"><i aria-hidden="true" style={{ background: MINE }} />{month ? t('mineAt', { percent: topPercent(month.higher) }) : t('mine')}</th><td>{percent(shown.mine)}</td></tr>
            <tr><th scope="row"><i aria-hidden="true" style={{ background: BUILDS }} />{t('middle')}</th><td>{percent(shown.middle)}</td></tr>
            <tr><th scope="row"><i aria-hidden="true" style={{ background: EVERYONE }} />{t('everyone')}</th><td>{percent(shown.everyone)}</td></tr>
        </tbody></table>
        <p className={styles.warn}>{t('warning')}</p>
        <p className={styles.quiet}>{t('caution', { count: size })}</p>
    </>;
}

const JOURNEY = { height: 138, left: 56, right: 16, top: 14, bottom: 106 };

function Journey({ months, chosen, nameOf, onChoose }: { months: RankedMonth[]; chosen: string | null; nameOf: (month: string) => string; onChoose: (month: string) => void }) {
    const t = useTranslations('expedition.past.rank');
    const { height, left, right, top, bottom } = JOURNEY, gap = months.length > 1 ? (WIDTH - left - right) / (months.length - 1) : 0;
    const x = (index: number) => left + index * gap, y = (higher: number) => top + higher * (bottom - top);
    const hit = Math.min(gap || 44, 44);
    return <div className={styles.journey}>
        <svg className={styles.curve} viewBox={`0 0 ${WIDTH} ${height}`} aria-hidden="true">
            <rect x={left - 8} y={top} width={WIDTH - left - right + 16} height={(bottom - top) / 2} fill="#fff0cc" />
            {([['best', 0], ['half', .5], ['worst', 1]] as const).map(([name, higher]) => <g key={name}>
                <line x1={left - 8} x2={WIDTH - right + 8} y1={y(higher)} y2={y(higher)} stroke="#d8a868" />
                <text x={left - 13} y={y(higher) + 4} textAnchor="end">{t(name)}</text>
            </g>)}
            <polyline points={months.map(({ higher }, index) => `${x(index)},${y(higher)}`).join(' ')} fill="none" stroke={MINE} strokeWidth="2" />
            {months.map(({ month, higher }, index) => <g key={month}>
                <rect x={x(index) - 5} y={y(higher) - 5} width="10" height="10" fill={month === chosen ? '#f7a501' : MINE} stroke={month === chosen ? '#5a2a22' : '#ffe0a8'} strokeWidth="2" />
                <text data-strong x={x(index)} y={height - 10} textAnchor="middle">{nameOf(month)}</text>
            </g>)}
        </svg>
        {months.map(({ month, higher }, index) => <button key={month} type="button" aria-pressed={month === chosen} aria-label={`${nameOf(month)} ${t('top', { percent: topPercent(higher) })}`}
            style={{ left: `${(x(index) - hit / 2) / WIDTH * 100}%`, width: `${hit / WIDTH * 100}%` }} onClick={() => onChoose(month)} />)}
    </div>;
}

const SPREAD = { height: 180, side: 8, top: 44, bottom: 152 };
const whole = (change: number) => `${change > 1e-9 ? '+' : change < -1e-9 ? '−' : ''}${Math.round(Math.abs(change) * 1000) / 10}%`;

function Spread({ placed: { marks, mine, everyone }, range: { low, high, step, tick } }: { placed: Placed; range: typeof YEAR_RANGE }) {
    const t = useTranslations('expedition.past.rank');
    const [touched, setTouched] = useState<number | null>(null);
    const { height, side, top, bottom } = SPREAD, inner = WIDTH - side * 2, bars = spreadOf(marks, low, high, step), tallest = Math.max(...bars), wide = inner / bars.length;
    const x = (change: number) => side + (Math.min(high, Math.max(low, change)) - low) / (high - low) * inner;
    const ticks = Array.from({ length: Math.floor((high - 1e-9) / tick) - Math.ceil((low + 1e-9) / tick) + 1 }, (_, index) => (Math.ceil((low + 1e-9) / tick) + index) * tick);
    const point = (event: PointerEvent<SVGSVGElement>) => {
        const box = event.currentTarget.getBoundingClientRect();
        setTouched(Math.min(bars.length - 1, Math.max(0, Math.floor(((event.clientX - box.left) / box.width * WIDTH - side) / wide))));
    };
    const from = low + (touched ?? 0) * step, share = touched === null ? '' : `${(bars[touched] * 100).toFixed(1)}%`;
    const tip = touched === null ? t('tapBar') : touched === 0 ? t('barBelow', { to: whole(from + step), share })
        : touched === bars.length - 1 ? t('barAbove', { from: whole(from), share }) : t('bar', { from: whole(from), to: whole(from + step), share });
    return <>
        <svg className={styles.curve} viewBox={`0 0 ${WIDTH} ${height}`} role="img" aria-label={`${t('mine')} ${percent(mine)}, ${t('everyone')} ${percent(everyone)}`} onPointerDown={point} onPointerMove={point}>
            {bars.map((bar, index) => <rect key={index} x={side + index * wide + 1} y={bottom - bar / tallest * (bottom - top)} width={wide - 2} height={bar / tallest * (bottom - top)} fill={index === touched ? '#8a3c0c' : BUILDS} />)}
            <line x1={side} x2={WIDTH - side} y1={bottom} y2={bottom} stroke="#5a2a22" />
            {ticks.map(value => <text key={value} x={x(value)} y={height - 10} textAnchor="middle">{whole(value)}</text>)}
            <Flag at={x(everyone)} y={37} floor={bottom} color={EVERYONE} name={t('everyone')} dash="5 3" clearOf={x(mine)} />
            <Flag at={x(mine)} y={17} floor={bottom} color={MINE} name={t('mine')} />
        </svg>
        <p className={styles.quiet} aria-live="polite">{tip}</p>
    </>;
}

const letterWidth = (letter: string) => letter === ' ' ? 4 : letter.charCodeAt(0) > 0x2000 ? 11 : 7;

function Flag({ at, y, floor, color, name, dash, clearOf }: { at: number; y: number; floor: number; color: string; name: string; dash?: string; clearOf?: number }) {
    const wide = [...name].reduce((sum, letter) => sum + letterWidth(letter), 8), centered = at - wide / 2;
    const beside = clearOf === undefined || Math.abs(clearOf - at) > wide / 2 + 4 ? centered : clearOf < at ? clearOf + 4 : clearOf - 4 - wide;
    const left = Math.min(WIDTH - 4 - wide, Math.max(4, beside));
    return <g>
        <line x1={at} x2={at} y1={y} y2={floor} stroke={color} strokeWidth={dash ? 2 : 3} strokeDasharray={dash} />
        <rect x={left} y={y - 13} width={wide} height="18" fill={color} />
        <text data-flag x={left + wide / 2} y={y} textAnchor="middle">{name}</text>
    </g>;
}
