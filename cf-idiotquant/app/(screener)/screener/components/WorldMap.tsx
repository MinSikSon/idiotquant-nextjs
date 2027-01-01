'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useClientQuery } from '@/lib/utils/clientQuery';
import { HOLE, paintHole, type HoleTone } from '../land/blackHole';
import { gearedImage } from '../land/heroImages';
import { drawPortal } from '../land/portal';
import { BOARDS, type BoardId, type Ranking, type RankRow, type WorldMe } from '../land/worldRules';
import land from './land.module.css';
import styles from './worldMap.module.css';

type Cell = { column: number; row: number };
type Joined = { board: BoardId; ranking?: Ranking; hasFailed?: boolean };

const FRAME_MS = 80;
const FALL_MS = 620;
const PORTAL = { width: 150, height: 173 };
const HOME: Cell = { column: -1, row: 0 };
const HOLES: Record<BoardId, Cell & { tone: HoleTone }> = {
    level: { column: 0, row: -2, tone: 'ember' }, lands: { column: .5, row: 1.75, tone: 'ice' }, gear: { column: -.5, row: 3.5, tone: 'rose' },
};
const placeOf = ({ column, row }: Cell) => ({ '--column': column, '--row': row }) as CSSProperties;

async function askWorld<T>(method: 'POST' | 'PUT' | 'PATCH', body?: object, signal?: AbortSignal) {
    const response = await fetch('/api/user/world', { method, signal, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
    if (!response.ok) throw new Error('world_unavailable');
    return await response.json() as T;
}
const loadMe = (signal: AbortSignal) => askWorld<WorldMe>('POST', undefined, signal);
const openModal = (dialog: HTMLDialogElement | null) => { if (dialog && !dialog.open) dialog.showModal(); };
const isStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function Moving({ width, height, paint }: { width: number; height: number; paint: (brush: CanvasRenderingContext2D, now: number) => void }) {
    const canvas = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        const brush = canvas.current!.getContext('2d')!;
        let painted = -FRAME_MS, frame = 0;
        const step = (now: number) => {
            if (now - painted >= FRAME_MS) { painted = now; paint(brush, now); }
            if (!isStill()) frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
        return () => cancelAnimationFrame(frame);
    }, [paint]);
    return <canvas ref={canvas} aria-hidden="true" width={width} height={height} />;
}

const holePaint = (tone: HoleTone) => (brush: CanvasRenderingContext2D, now: number) => {
    const image = brush.createImageData(HOLE.width, HOLE.height);
    paintHole(image, tone, now);
    brush.putImageData(image, 0, 0);
};
const HOLE_PAINTS = { level: holePaint(HOLES.level.tone), lands: holePaint(HOLES.lands.tone), gear: holePaint(HOLES.gear.tone) };
const paintGate = (brush: CanvasRenderingContext2D, now: number) => {
    brush.clearRect(0, 0, PORTAL.width, PORTAL.height);
    drawPortal(brush, { x: PORTAL.width / 2, y: PORTAL.height * .44 }, now);
};

export function WorldMap({ onEntered, onClose }: { onEntered: () => void; onClose: () => void }) {
    const t = useTranslations('world');
    const { result, retry } = useClientQuery(loadMe), me = result?.data;
    const isEntered = !!me;
    useEffect(() => { if (isEntered) onEntered(); }, [isEntered, onEntered]);
    const [joined, setJoined] = useState<Joined | null>(null), [falling, setFalling] = useState<BoardId | null>(null);
    const [named, setNamed] = useState<boolean | null>(null);
    const join = async (board: BoardId) => {
        if (falling) return;
        setFalling(board);
        setJoined({ board });
        const fall = new Promise(done => setTimeout(done, isStill() ? 0 : FALL_MS));
        try {
            const [ranking] = await Promise.all([askWorld<Ranking>('PUT', { board }), fall]);
            setJoined({ board, ranking });
        } catch { setJoined({ board, hasFailed: true }); }
        setFalling(null);
    };
    return <dialog ref={openModal} aria-label={t('title')} className={`${land.map} ${styles.world}`} onClose={onClose}>
        <h2 className={`${land.panel} ${styles.title}`}>{t('title')}</h2>
        <div className={styles.space} role="group" aria-label={t('map')}>
            <div className={styles.board} aria-hidden="true" />
            <button type="button" className={styles.home} style={placeOf(HOME)} onClick={onClose}><Moving {...PORTAL} paint={paintGate} /><span>{t('home')}</span></button>
            {me && <>
                {BOARDS.map(board => <button key={board} type="button" className={styles.hole} style={placeOf(HOLES[board])} aria-pressed={joined?.board === board} disabled={!!falling} onClick={() => void join(board)}>
                    <Moving {...HOLE} paint={HOLE_PAINTS[board]} /><span>{t(`boards.${board}`)}</span>
                </button>)}
                <div className={styles.me} data-falling={!!falling || undefined} style={placeOf(falling ? HOLES[falling] : { column: 0, row: 0 })}>
                    <img alt="" draggable={false} src={gearedImage(me.form, me.gear)} /><span>{t('me')}</span>
                </div>
            </>}
        </div>
        {!me && <div className={`${land.panel} ${styles.panel}`}>
            {result?.error ? <><p role="alert">{t('loadFailed')}</p><button type="button" className={land.pixelButton} onClick={retry}>{t('reload')}</button></> : <p role="status">{t('loading')}</p>}
        </div>}
        {me && joined && <div className={`${land.panel} ${styles.panel}`} aria-live="polite">
            <button type="button" className={styles.close} aria-label={t('close')} onClick={() => setJoined(null)}>×</button>
            <h3>{t(`boards.${joined.board}`)}</h3>
            {joined.ranking ? <><p>{t('joined', { rank: joined.ranking.mine.rank })}</p><Ranks board={joined.board} ranking={joined.ranking} /><NameSwitch hasName={me.hasName} isNamed={named ?? me.isNamed} onChange={setNamed} /></>
                : joined.hasFailed ? <p role="alert">{t('joinFailed')}</p> : <p>{t('joining')}</p>}
        </div>}
    </dialog>;
}

function Ranks({ board, ranking: { top, mine } }: { board: BoardId; ranking: Ranking }) {
    const t = useTranslations('world'), locale = useLocale();
    const row = (hero: RankRow, index: number) => <li key={index} data-me={hero.isMe || undefined}>
        <b>{hero.rank}</b><img alt="" src={gearedImage(hero.form, hero.gear)} /><span>{hero.isMe ? t('me') : hero.name ?? t('neighbor')}</span><b>{t(`scores.${board}`, { score: hero.score.toLocaleString(locale) })}</b>
    </li>;
    return <ol className={styles.ranks}>{top.map(row)}{!top.some(hero => hero.isMe) && row(mine, top.length)}</ol>;
}

function NameSwitch({ hasName, isNamed, onChange }: { hasName: boolean; isNamed: boolean; onChange: (isNamed: boolean) => void }) {
    const t = useTranslations('world');
    const [isSaving, setSaving] = useState(false), [hasFailed, setFailed] = useState(false);
    const change = async (next: boolean) => {
        setSaving(true);
        setFailed(false);
        try { onChange((await askWorld<{ isNamed: boolean }>('PATCH', { isNamed: next })).isNamed); } catch { setFailed(true); }
        setSaving(false);
    };
    return <div className={styles.name}>
        {hasName ? <label><input type="checkbox" checked={isNamed} disabled={isSaving} onChange={event => void change(event.target.checked)} />{t('showName')}</label>
            : <Link href="/profile" className={land.pixelButton}>{t('setName')}</Link>}
        <p>{t('nameOff')}</p>
        {hasFailed && <p role="alert">{t('saveFailed')}</p>}
    </div>;
}
