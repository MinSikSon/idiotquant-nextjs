'use client';

import { useCallback, useState } from 'react';
import type { RankStep } from '../discovery';
import type { BuildTranslate } from '../buildWords';
import { raceLines, type RaceLine } from '../rankRace';
import styles from './rankRace.module.css';

const WIDTH = 340;
const ROW = 24;
const MAX_ROW = 56;
const TOP = 22;
const BOTTOM = 8;
const LEFT = 64;
const RIGHT = 118;
const NAME_WIDTH = 6;
const LATIN_WIDTH = .75;
const DRAW_ORDER = ['rest', 'drop', 'new', 'up'] as const;

const short = (name: string) => {
    let room = NAME_WIDTH;
    const cut = [...name].findIndex(char => (room -= char > '\u00ff' ? 1 : LATIN_WIDTH) < -.01);
    return cut < 0 ? name : `${name.slice(0, cut - 1).trimEnd()}…`;
};

export function RankRace({ t, steps, size, preview = false, fill = false }: { t: BuildTranslate; steps: RankStep[]; size: number; preview?: boolean; fill?: boolean }) {
    const [row, setRow] = useState(ROW);
    const bindFigure = useCallback((node: HTMLElement | null) => {
        if (!node || !fill) return;
        const observer = new ResizeObserver(([{ contentRect: { width, height } }]) => {
            if (width) setRow(Math.min(MAX_ROW, Math.max(ROW, (height / width * WIDTH - TOP - BOTTOM) / size)));
        });
        observer.observe(node);
        return () => observer.disconnect();
    }, [fill, size]);
    const lines = raceLines(steps);
    const height = TOP + size * row + BOTTOM;
    const x = (index: number) => LEFT + index * (WIDTH - LEFT - RIGHT) / (steps.length - 1);
    const y = (rank: number | null) => TOP + ((rank ?? size + 1) - 1) * row + row / 2 - (rank === null ? row / 2 - 4 : 0);
    const last = steps.length - 1;
    const moveText = (line: RaceLine) => line.move === 'new' ? t('raceNew') : line.shift === null ? '' : line.shift > 0 ? `▲${line.shift}` : line.shift < 0 ? `▼${-line.shift}` : '—';
    const segment = (line: RaceLine, index: number) => {
        const [from, to] = [line.ranks[index - 1], line.ranks[index]];
        if (from === null && to === null) return null;
        const middle = (x(index - 1) + x(index)) / 2;
        return <path key={index} d={`M${x(index - 1)} ${y(from)}C${middle} ${y(from)} ${middle} ${y(to)} ${x(index)} ${y(to)}`}
            data-last={index === last || undefined} data-dashed={(index === last && (preview || line.move === 'drop')) || undefined} />;
    };
    const after = steps[last].stocks;

    return <figure ref={bindFigure} className={styles.race} data-fill={fill || undefined}
        style={fill ? { aspectRatio: `${WIDTH} / ${TOP + size * ROW + BOTTOM}` } : undefined}>
        <svg key={steps.map(step => step.stocks.map(stock => stock.ticker).join()).join('|')} viewBox={`0 0 ${WIDTH} ${height}`} preserveAspectRatio="xMidYMin meet" role="img" aria-label={t('raceTitle')}>
            {steps.map((step, index) => <g key={index} className={styles.column} data-preview={(preview && index === last) || undefined}>
                <line x1={x(index)} y1={TOP - 6} x2={x(index)} y2={height - 6} />
                <text x={x(index)} y={12} textAnchor="middle" data-current={index === last || undefined}>{step.label}</text>
            </g>)}
            <line x1={LEFT - 6} y1={y(null)} x2={WIDTH - RIGHT + 6} y2={y(null)} className={styles.outLine} />
            <text x={WIDTH - RIGHT + 10} y={y(null) + 4} className={styles.outLabel}>{t('raceOut', { size })}</text>
            {DRAW_ORDER.flatMap(move => lines.filter(line => line.move === move).map(line => <g key={line.ticker} className={styles.line} data-move={move}>
                {line.ranks.map((_, index) => index > 0 ? segment(line, index) : null)}
                {line.ranks.map((rank, index) => rank !== null && <circle key={index} cx={x(index)} cy={y(rank)} r={move === 'rest' ? 3.5 : 4.5} data-last={index === last || undefined} />)}
                {line.ranks[0] !== null && <text x={LEFT - 8} y={y(line.ranks[0]) + 4} textAnchor="end" className={styles.startName}>{short(line.name)}</text>}
                {line.ranks[last] !== null && <g data-last>
                    <text x={WIDTH - RIGHT + 10} y={y(line.ranks[last]) + 4} className={styles.endName}>{line.ranks[last]} {short(line.name)}</text>
                    <text x={WIDTH - 2} y={y(line.ranks[last]) + 4} textAnchor="end" className={styles.move}
                        data-rise={line.move === 'new' || (line.shift ?? 0) > 0 || undefined}>{moveText(line)}</text>
                </g>}
            </g>))}
        </svg>
        <ol className="sr-only">
            {after.map((stock, index) => {
                const line = lines.find(item => item.ticker === stock.ticker)!;
                return <li key={stock.ticker}>{index + 1} {stock.name} {moveText(line)}</li>;
            })}
        </ol>
    </figure>;
}
