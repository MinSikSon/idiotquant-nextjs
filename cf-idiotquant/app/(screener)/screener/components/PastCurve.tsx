'use client';

import { useState, type PointerEvent, type ReactNode } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { aheadOf, beatEveryone, holding, isCompared, pastCurve, PICK_SIZES, type CurvePoint, type PastStop, type PickSize, type RecordedStop } from '@/lib/pastTrip';
import { percent } from './Changes';
import styles from './expedition.module.css';

const WIDTH = 342, LEFT = 46, TOP = 26, BOTTOM = 24;
const ALONE = { height: 148, right: 76 }, TOGETHER = { height: 168, right: 88 }, PAIR = { height: 176, right: 16 };
const STEPS = [.02, .05, .1, .2, .5, 1, 2, 5], LABEL_GAP = 30, END_GAP = 29, LABEL_STEP = 14;
const EVERYONE = { color: '#80664f', dash: '5 3' };
const SIZE_COLORS: Record<PickSize, string> = { 3: '#1257f5', 5: '#6a34a0', 10: '#a5451a', 20: '#0b9b7f', 30: '#f655b8' };
export const dateOf = (day: string) => new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(4, 6)) - 1, Number(day.slice(6)) || 1));

function scaleOf(points: CurvePoint[]) {
    const values = [0, ...points.flatMap(point => [point.picks, point.everyone])], low = Math.min(...values), high = Math.max(...values);
    const step = STEPS.find(size => (high - low) / size <= 3) ?? 10;
    const bottom = Math.floor(low / step), top = Math.max(bottom + 1, Math.ceil(high / step));
    return { ticks: Array.from({ length: top - bottom + 1 }, (_, index) => (bottom + index) * step), low: bottom * step, high: top * step };
}

function plotOf(points: CurvePoint[], all: { from: string; to: string }[], { height, right }: typeof ALONE) {
    const { ticks, low, high } = scaleOf(points);
    const start = dateOf(all[0].from).getTime(), span = dateOf(all.at(-1)!.to).getTime() - start;
    const x = (day: string) => LEFT + (dateOf(day).getTime() - start) / span * (WIDTH - LEFT - right);
    const y = (value: number) => TOP + (high - value) / (high - low) * (height - TOP - BOTTOM);
    const days = [...all.map(stop => stop.from), all.at(-1)!.to];
    const months = days.reduceRight<string[]>((kept, day) => !kept.length || x(kept[0]) - x(day) >= LABEL_GAP ? [day, ...kept] : kept, []);
    return { ticks, x, y, months, height, right };
}
type Plot = ReturnType<typeof plotOf>;

function Chart({ plot: { ticks, x, y, months, height, right }, days, label, onTouch, children }: { plot: Plot; days: string[]; label: string; onTouch: (day: string | null) => void; children: ReactNode }) {
    const format = useFormatter();
    const point = (event: PointerEvent<SVGSVGElement>) => {
        const box = event.currentTarget.getBoundingClientRect(), at = (event.clientX - box.left) / box.width * WIDTH;
        onTouch(days.reduce((near, next) => Math.abs(x(next) - at) < Math.abs(x(near) - at) ? next : near));
    };
    return <svg className={styles.curve} viewBox={`0 0 ${WIDTH} ${height}`} role="img" aria-label={label} onPointerDown={point} onPointerMove={point} onPointerLeave={() => onTouch(null)}>
        {ticks.map(tick => <g key={tick}>
            <line x1={LEFT} x2={WIDTH - right} y1={y(tick)} y2={y(tick)} stroke={Math.abs(tick) < 1e-9 ? '#5a2a22' : '#d8a868'} />
            <text x={LEFT - 6} y={y(tick) + 4} textAnchor="end">{`${tick > 1e-9 ? '+' : tick < -1e-9 ? '−' : ''}${Math.round(Math.abs(tick) * 100)}%`}</text>
        </g>)}
        {months.map(day => <text key={day} x={x(day)} y={height - 7} textAnchor="middle">{format.dateTime(dateOf(day), { month: 'short', timeZone: 'UTC' })}</text>)}
        {children}
    </svg>;
}

const Marker = ({ x, y, color }: { x: number; y: number; color: string }) => <rect x={x - 4} y={y - 4} width="8" height="8" fill={color} stroke="#ffe0a8" strokeWidth="2" />;
const Guide = ({ plot: { x, height }, day }: { plot: Plot; day: string }) => <line x1={x(day)} x2={x(day)} y1={TOP - 6} y2={height - BOTTOM} stroke="#5a2a22" strokeDasharray="2 2" />;

export function PastCurve({ stops, all, size }: { stops: PastStop[]; all: PastStop[]; size: PickSize }) {
    const t = useTranslations('expedition.past'), format = useFormatter();
    const [day, setDay] = useState<string | null>(null);
    const runs = pastCurve(stops), points = runs.flat(), end = points.at(-1);
    if (!end) return null;
    const plot = plotOf(points, all, ALONE), { x, y } = plot, touched = points.findLast(point => point.date === day);
    const lines = [{ ...EVERYONE, key: 'everyone', width: 2 }, { key: 'picks', color: SIZE_COLORS[size], width: 3, dash: undefined }] as const;
    const apart = Math.max(END_GAP, Math.abs(y(end.picks) - y(end.everyone))) / 2, above = end.picks >= end.everyone ? -1 : 1;
    const middle = Math.min((y(end.picks) + y(end.everyone)) / 2, ALONE.height - BOTTOM - 15 - apart);
    const endY = { picks: middle + above * apart, everyone: middle - above * apart };
    return <Chart plot={plot} days={points.map(({ date }) => date)} onTouch={setDay} label={`${t('picks')} ${percent(end.picks)}, ${t('everyone')} ${percent(end.everyone)}`}>
        {lines.map(({ key, color, width, dash }) => <g key={key}>
            {runs.map(run => <polyline key={run[0].date} points={run.map(step => `${x(step.date)},${y(step[key])}`).join(' ')} fill="none" stroke={color} strokeWidth={width} strokeDasharray={dash} />)}
            {(key === 'picks' ? points : [end]).map((step, index) => <Marker key={index} x={x(step.date)} y={y(step[key])} color={color} />)}
            <rect x={x(end.date) + 6} y={endY[key] - 13} width="66" height="28" fill="#ffe0a8" />
            <text data-strong x={x(end.date) + 8} y={endY[key] - 2}>{t(key === 'picks' ? 'picks' : 'everyoneShort')}</text>
            <text data-strong x={x(end.date) + 8} y={endY[key] + 11}>{percent(end[key])}</text>
        </g>)}
        {touched && <g>
            <Guide plot={plot} day={touched.date} />
            <text data-strong x={WIDTH / 2} y="14" textAnchor="middle">{`${format.dateTime(dateOf(touched.date), { month: 'long', day: 'numeric', timeZone: 'UTC' })} · ${t('picks')} ${percent(touched.picks)} · ${t('everyoneShort')} ${percent(touched.everyone)}`}</text>
        </g>}
    </Chart>;
}

const BUILD_COLORS = { now: '#6a34a0', after: '#b8430a' };

export function BuildCurves({ now, after, all }: { now: CurvePoint[][]; after: CurvePoint[][]; all: PastStop[] }) {
    const t = useTranslations('expedition.past'), format = useFormatter();
    const [day, setDay] = useState<string | null>(null);
    const points = now.flat(), taken = after.flat();
    const plot = plotOf([...points, ...taken], all, PAIR), { x, y } = plot;
    const lines = [
        { name: t('everyoneShort'), ...EVERYONE, width: 2, runs: now, value: (point: CurvePoint) => point.everyone },
        { name: t('compare.now'), color: BUILD_COLORS.now, dash: undefined, width: 3, runs: now, value: (point: CurvePoint) => point.picks },
        { name: t('compare.after'), color: BUILD_COLORS.after, dash: undefined, width: 3, runs: after, value: (point: CurvePoint) => point.picks },
    ];
    const valuesOn = (date: string) => lines.map(({ name, runs, value }) => `${name} ${percent(value(runs.flat().findLast(point => point.date === date)!))}`);
    return <Chart plot={plot} days={points.map(({ date }) => date)} onTouch={setDay} label={valuesOn(points.at(-1)!.date).join(', ')}>
        {lines.map(({ name, color, dash, width, runs, value }) => <g key={name}>
            {runs.map(run => <polyline key={run[0].date} points={run.map(point => `${x(point.date)},${y(value(point))}`).join(' ')} fill="none" stroke={color} strokeWidth={width} strokeDasharray={dash} />)}
            {!dash && <Marker x={x(runs.at(-1)!.at(-1)!.date)} y={y(value(runs.at(-1)!.at(-1)!))} color={color} />}
        </g>)}
        {day && <g>
            <Guide plot={plot} day={day} />
            <text data-strong x={WIDTH / 2} y="14" textAnchor="middle">{[format.dateTime(dateOf(day), { month: 'short', day: 'numeric', timeZone: 'UTC' }), ...valuesOn(day)].join(' · ')}</text>
        </g>}
    </Chart>;
}

function spread(tops: number[], floor: number) {
    const down = tops.reduce<number[]>((placed, top) => [...placed, Math.max(top, (placed.at(-1) ?? -Infinity) + LABEL_STEP)], []);
    return down.map((top, index) => Math.min(top, floor - (down.length - 1 - index) * LABEL_STEP));
}

export function CompareCurve({ stops, all }: { stops: RecordedStop[]; all: RecordedStop[] }) {
    const t = useTranslations('expedition.past'), format = useFormatter();
    const [touched, setTouched] = useState<string | null>(null);
    const held = PICK_SIZES.map(size => ({ size, runs: pastCurve(stops.map(stop => holding(stop, size))) }));
    const widest = held.at(-1)!.runs, days = widest.flat().map(({ date }) => date), last = days.at(-1);
    if (!last) return null;
    const plot = plotOf(held.flatMap(({ runs }) => runs.flat()), all, TOGETHER), { x, y } = plot, day = touched ?? last;
    const lines = [
        { ...EVERYONE, name: t('everyoneShort'), runs: widest.map(run => run.map(({ date, everyone }) => ({ date, value: everyone }))) },
        ...held.map(({ size, runs }) => ({ name: t('topShort', { count: size }), color: SIZE_COLORS[size], dash: undefined, runs: runs.map(run => run.map(({ date, picks }) => ({ date, value: picks }))) })),
    ];
    const labels = lines.flatMap(({ name, color, runs }) => {
        const point = runs.flat().findLast(({ date }) => date === day);
        return point ? [{ name, color, value: point.value }] : [];
    }).sort((a, b) => b.value - a.value);
    const tops = spread(labels.map(({ value }) => y(value)), TOGETHER.height - BOTTOM);
    return <Chart plot={plot} days={days} onTouch={setTouched} label={labels.map(({ name, value }) => `${name} ${percent(value)}`).join(', ')}>
        <Guide plot={plot} day={day} />
        <text data-strong x={LEFT} y="14">{t('until', { day: format.dateTime(dateOf(day), { month: 'long', day: 'numeric', timeZone: 'UTC' }) })}</text>
        {lines.flatMap(({ name, color, dash, runs }) => runs.map(run => <polyline key={`${name}${run[0].date}`} points={run.map(({ date, value }) => `${x(date)},${y(value)}`).join(' ')} fill="none" stroke={color} strokeWidth="2" strokeDasharray={dash} />))}
        {labels.map(({ name, color, value }, index) => <g key={name}>
            <Marker x={x(day)} y={y(value)} color={color} />
            <line x1={WIDTH - TOGETHER.right + 6} x2={WIDTH - TOGETHER.right + 14} y1={tops[index]} y2={tops[index]} stroke={color} strokeWidth="3" />
            <text data-strong x={WIDTH - TOGETHER.right + 17} y={tops[index] + 4}>{name}</text>
            <text data-strong x={WIDTH - 3} y={tops[index] + 4} textAnchor="end">{percent(value).replace('%', '')}</text>
        </g>)}
    </Chart>;
}

export function CompareTable({ stops, onSize }: { stops: RecordedStop[]; onSize: (size: PickSize) => void }) {
    const t = useTranslations('expedition.past');
    const rows = PICK_SIZES.map(size => {
        const held = stops.map(stop => holding(stop, size)), compared = held.filter(isCompared), end = pastCurve(held).at(-1)?.at(-1);
        return { size, end, wins: compared.filter(beatEveryone).length, total: compared.length };
    });
    const everyone = rows.at(-1)!.end?.everyone;
    return <table className={styles.months}>
        <thead><tr><th scope="col">{t('sizes')}</th><th scope="col">{t('joined')}</th><th scope="col">{t('betterMonths')}</th></tr></thead>
        <tbody>
            {rows.map(({ size, end, wins, total }) => <tr key={size}>
                <th scope="row"><i aria-hidden="true" style={{ background: SIZE_COLORS[size] }} /><button type="button" onClick={() => onSize(size)}>{t('top', { count: size })}</button></th>
                <td><b>{end ? percent(end.picks) : '–'}</b></td><td>{t('ofMonths', { wins, total })}</td></tr>)}
            <tr><th scope="row"><i aria-hidden="true" style={{ background: EVERYONE.color }} />{t('everyone')}</th><td><b>{everyone === undefined ? '–' : percent(everyone)}</b></td><td /></tr>
        </tbody>
    </table>;
}

export function PastTable({ stops, seen, onMonth }: { stops: PastStop[]; seen: number; onMonth: (index: number) => void }) {
    const t = useTranslations('expedition.past'), format = useFormatter();
    return <table className={styles.months}>
        <thead><tr><th scope="col">{t('month')}</th><th scope="col">{t('picks')}</th><th scope="col">{t('everyone')}</th><th scope="col"><span className="sr-only">{t('result')}</span></th></tr></thead>
        <tbody>{stops.map((stop, index) => {
            const month = format.dateTime(dateOf(stop.from), { month: 'short', timeZone: 'UTC' });
            if (index >= seen) return <tr key={stop.month}><th scope="row">{month}</th><td colSpan={3}>{t('notYet')}</td></tr>;
            return <tr key={stop.month}>
                <th scope="row"><button type="button" onClick={() => onMonth(index)}>{month}</button></th>
                {isCompared(stop) ? <><td><b>{percent(stop.average)}</b></td><td><b>{percent(stop.everyone)}</b></td><td>{t(aheadOf(stop.average, stop.everyone) === 0 ? 'even' : beatEveryone(stop) ? 'better' : 'worse')}</td></>
                    : <td colSpan={3}>{t(stop.kind === 'skipped' ? 'passedBy' : 'nothingToCompare')}</td>}
            </tr>;
        })}</tbody>
    </table>;
}
