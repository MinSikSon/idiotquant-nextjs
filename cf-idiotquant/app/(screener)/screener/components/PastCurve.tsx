'use client';

import { useState, type PointerEvent } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { isCompared, pastCurve, type CurvePoint, type PastStop } from '@/lib/pastTrip';
import { percent } from './Changes';
import styles from './expedition.module.css';

const WIDTH = 342, HEIGHT = 160, LEFT = 46, RIGHT = 76, TOP = 26, BOTTOM = 24;
const STEPS = [.02, .05, .1, .2, .5, 1, 2, 5], LABEL_GAP = 30, END_GAP = 29;
const LINES = [{ key: 'everyone', color: '#80664f', width: 2, dash: '5 3' }, { key: 'picks', color: '#6a34a0', width: 3, dash: undefined }] as const;
export const dateOf = (day: string) => new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(4, 6)) - 1, Number(day.slice(6)) || 1));

function scaleOf(points: CurvePoint[]) {
    const values = [0, ...points.flatMap(point => [point.picks, point.everyone])], low = Math.min(...values), high = Math.max(...values);
    const step = STEPS.find(size => (high - low) / size <= 3) ?? 10;
    const bottom = Math.floor(low / step), top = Math.max(bottom + 1, Math.ceil(high / step));
    return { ticks: Array.from({ length: top - bottom + 1 }, (_, index) => (bottom + index) * step), low: bottom * step, high: top * step };
}

export function PastCurve({ stops, all }: { stops: PastStop[]; all: PastStop[] }) {
    const t = useTranslations('expedition.past'), format = useFormatter();
    const [touched, setTouched] = useState<CurvePoint | null>(null);
    const runs = pastCurve(stops), points = runs.flat(), end = points.at(-1);
    if (!end) return null;
    const { ticks, low, high } = scaleOf(points);
    const start = dateOf(all[0].from).getTime(), span = dateOf(all.at(-1)!.to).getTime() - start;
    const x = (day: string) => LEFT + (dateOf(day).getTime() - start) / span * (WIDTH - LEFT - RIGHT);
    const y = (value: number) => TOP + (high - value) / (high - low) * (HEIGHT - TOP - BOTTOM);
    const days = [...all.map(stop => stop.from), all.at(-1)!.to];
    const months = days.reduceRight<string[]>((kept, day) => !kept.length || x(kept[0]) - x(day) >= LABEL_GAP ? [day, ...kept] : kept, []);
    const apart = Math.max(END_GAP, Math.abs(y(end.picks) - y(end.everyone))) / 2, above = end.picks >= end.everyone ? -1 : 1;
    const middle = Math.min((y(end.picks) + y(end.everyone)) / 2, HEIGHT - BOTTOM - 15 - apart);
    const endY = { picks: middle + above * apart, everyone: middle - above * apart };
    const point = (event: PointerEvent<SVGSVGElement>) => {
        const box = event.currentTarget.getBoundingClientRect(), at = (event.clientX - box.left) / box.width * WIDTH;
        setTouched(points.reduce((near, next) => Math.abs(x(next.date) - at) < Math.abs(x(near.date) - at) ? next : near));
    };
    return <svg className={styles.curve} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" onPointerDown={point} onPointerMove={point} onPointerLeave={() => setTouched(null)}
        aria-label={`${t('picks')} ${percent(end.picks)}, ${t('everyone')} ${percent(end.everyone)}`}>
        {ticks.map(tick => <g key={tick}>
            <line x1={LEFT} x2={WIDTH - RIGHT} y1={y(tick)} y2={y(tick)} stroke={Math.abs(tick) < 1e-9 ? '#5a2a22' : '#d8a868'} />
            <text x={LEFT - 6} y={y(tick) + 4} textAnchor="end">{`${tick > 1e-9 ? '+' : tick < -1e-9 ? '−' : ''}${Math.round(Math.abs(tick) * 100)}%`}</text>
        </g>)}
        {months.map(day => <text key={day} x={x(day)} y={HEIGHT - 7} textAnchor="middle">{format.dateTime(dateOf(day), { month: 'short', timeZone: 'UTC' })}</text>)}
        {LINES.map(({ key, color, width, dash }) => <g key={key}>
            {runs.map(run => <polyline key={run[0].date} points={run.map(step => `${x(step.date)},${y(step[key])}`).join(' ')} fill="none" stroke={color} strokeWidth={width} strokeDasharray={dash} />)}
            {(key === 'picks' ? points : [end]).map((step, index) => <rect key={index} x={x(step.date) - 4} y={y(step[key]) - 4} width="8" height="8" fill={color} stroke="#ffe0a8" strokeWidth="2" />)}
            <rect x={x(end.date) + 6} y={endY[key] - 13} width="66" height="28" fill="#ffe0a8" />
            <text data-strong x={x(end.date) + 8} y={endY[key] - 2}>{t(key === 'picks' ? 'picks' : 'everyoneShort')}</text>
            <text data-strong x={x(end.date) + 8} y={endY[key] + 11}>{percent(end[key])}</text>
        </g>)}
        {touched && <g>
            <line x1={x(touched.date)} x2={x(touched.date)} y1={TOP - 6} y2={HEIGHT - BOTTOM} stroke="#5a2a22" strokeDasharray="2 2" />
            <text data-strong x={WIDTH / 2} y="14" textAnchor="middle">{`${format.dateTime(dateOf(touched.date), { month: 'long', day: 'numeric', timeZone: 'UTC' })} · ${t('picks')} ${percent(touched.picks)} · ${t('everyoneShort')} ${percent(touched.everyone)}`}</text>
        </g>}
    </svg>;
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
                {isCompared(stop) ? <><td><b>{percent(stop.average)}</b></td><td><b>{percent(stop.everyone)}</b></td><td>{t(stop.average > stop.everyone ? 'better' : 'worse')}</td></>
                    : <td colSpan={3}>{t(stop.kind === 'skipped' ? 'passedBy' : 'nothingToCompare')}</td>}
            </tr>;
        })}</tbody>
    </table>;
}
