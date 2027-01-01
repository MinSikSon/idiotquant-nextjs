'use client';

import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useClientQuery } from '@/lib/utils/clientQuery';
import { holeHeight, paintHole, type HoleTone } from '../land/blackHole';
import { bakePlates, buildingStage, paintPiles, type Plates } from '../land/chips';
import { bakeContinent } from '../land/continent';
import { FALL_MS, paintFall } from '../land/fall';
import { LAND_MATERIALS } from '../land/forge';
import { gearedImage } from '../land/heroImages';
import { gearedPicture } from '../land/heroes';
import { materialImage } from '../land/images';
import { loadMapArt, shrink } from '../land/mapArt';
import { paintNebula } from '../land/nebula';
import { drawPortal } from '../land/portal';
import type { Point } from '../land/grid';
import { growthStage, isStar } from '../land/realm';
import { landSkill, type HeroSkillId } from '../land/skills';
import { BOARDS, type BoardId, type Ranking, type RankRow, type WorldLands, type WorldMe } from '../land/worldRules';
import { LABEL, PIXEL, placeMiniature, stackLands, worldLayout, type Box, type Size, type WorldEntry } from '../land/worldView';
import type { BuildTranslate } from '../buildWords';
import { LandTcg } from './LandTcg';
import land from './land.module.css';
import styles from './worldMap.module.css';

type Joined = { board: BoardId; ranking?: Ranking; hasFailed?: boolean };
type Shown = { id: HeroSkillId; opener: HTMLElement; tile: Size };
type Miniature = Box & { canvas: HTMLCanvasElement };

const FRAME_MS = 80;
const MAX_HOLE = 300;
const MAX_SKY = 720;
const TONES: Record<BoardId, HoleTone> = { level: 'ember', lands: 'ice', gear: 'rose' };
const PORTAL = { width: 96, height: 96 };
const PORTAL_SCALE = .44;
const SHORTENED_FROM = 10_000;
const at = (left: number, top: number) => ({ left, top });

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
    const image = brush.createImageData(brush.canvas.width, brush.canvas.height);
    paintHole(image, tone, now);
    brush.putImageData(image, 0, 0);
};
const HOLE_PAINTS = { level: holePaint(TONES.level), lands: holePaint(TONES.lands), gear: holePaint(TONES.gear) };
const holeSize = (size: number) => { const width = Math.min(MAX_HOLE, Math.round(size / PIXEL)); return { width, height: holeHeight(width) }; };
const paintGate = (brush: CanvasRenderingContext2D, now: number) => {
    brush.clearRect(0, 0, PORTAL.width, PORTAL.height);
    brush.save();
    brush.scale(PORTAL_SCALE, PORTAL_SCALE);
    drawPortal(brush, { x: PORTAL.width / 2 / PORTAL_SCALE, y: PORTAL.height / 2 / PORTAL_SCALE }, now);
    brush.restore();
};

function Sky({ size }: { size: Size }) {
    const canvas = useRef<HTMLCanvasElement>(null), pixel = Math.max(PIXEL, size.width / MAX_SKY);
    const width = Math.ceil(size.width / pixel), height = Math.ceil(size.height / pixel);
    useEffect(() => {
        const brush = canvas.current!.getContext('2d')!, image = brush.createImageData(width, height), { holes } = worldLayout({ width, height });
        paintNebula(image, Object.values(holes));
        brush.putImageData(image, 0, 0);
    }, [width, height]);
    return <canvas ref={canvas} className={styles.sky} aria-hidden="true" width={width} height={height} />;
}

function MyLand({ picture, map }: { picture: Miniature; map: Box }) {
    const canvas = useRef<HTMLCanvasElement>(null), width = Math.ceil(map.width / PIXEL), height = Math.ceil(map.height / PIXEL);
    useEffect(() => {
        const brush = canvas.current!.getContext('2d')!;
        brush.clearRect(0, 0, width, height);
        brush.drawImage(shrink(picture.canvas, width, height), 0, 0, width, height);
    }, [picture, width, height]);
    return <canvas ref={canvas} className={styles.land} aria-hidden="true" width={width} height={height} style={{ left: map.left, top: map.top, width: map.width, height: map.height }} />;
}

function Fall({ me, from, hole, size }: { me: WorldMe; from: Point; hole: Point & { size: number }; size: Size }) {
    const canvas = useRef<HTMLCanvasElement>(null), fall = useRef({ me, from, hole });
    useEffect(() => {
        const brush = canvas.current!.getContext('2d')!, { me, from, hole } = fall.current, hero = gearedPicture(me.form, me.gear);
        const start = performance.now(), body = { x: from.x, y: from.y - hero.height / 2 };
        let frame = 0;
        const step = (now: number) => {
            const elapsed = Math.max(0, now - start);
            paintFall(brush, hero, body, hole, elapsed);
            if (elapsed < FALL_MS) frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
        return () => cancelAnimationFrame(frame);
    }, []);
    return <canvas ref={canvas} className={styles.fall} aria-hidden="true" width={size.width} height={size.height} />;
}

function Lands({ lands, size, shown, onShow }: { lands: WorldLands; size: Size; shown?: HeroSkillId; onShow: (shown: Shown) => void }) {
    const t = useTranslations('world'), locale = useLocale();
    const canvas = useRef<HTMLCanvasElement>(null), [plates, setPlates] = useState<Plates | null>(null), { width, height } = size;
    useEffect(() => {
        let isGone = false;
        loadMapArt().then(art => { if (!isGone) setPlates(bakePlates(art, lands)); }).catch(console.error);
        return () => { isGone = true; };
    }, [lands]);
    useEffect(() => { if (plates) paintPiles(canvas.current!.getContext('2d')!, plates, stackLands(lands, { width, height }), PIXEL); }, [plates, lands, width, height]);
    const { piles, width: wide, thick } = stackLands(lands, size), radius = wide / Math.sqrt(3);
    return <>
        <canvas ref={canvas} className={styles.sky} aria-hidden="true" width={Math.ceil(width / PIXEL)} height={Math.ceil(height / PIXEL)} />
        {piles.map(({ id, x, y, chips }) => <button key={id} type="button" className={styles.pile} style={{ ...at(x, y - chips * thick - radius), width: wide, height: chips * thick + radius * 2 + LABEL }} aria-haspopup="dialog" aria-expanded={shown === id}
            onClick={({ currentTarget }) => onShow({ id, opener: currentTarget, tile: { width: wide, height: radius * 2 } })}><span>{t(`lands.${id}`)} {lands[id].toLocaleString(locale, lands[id] < SHORTENED_FROM ? undefined : { notation: 'compact', maximumFractionDigits: 1 })}</span></button>)}
    </>;
}

export function WorldMap({ entry, onEntered, onClose }: { entry: WorldEntry; onEntered: () => void; onClose: () => void }) {
    const t = useTranslations('world');
    const { result, retry } = useClientQuery(loadMe), me = result?.data;
    const isEntered = !!me;
    useEffect(() => { if (isEntered) onEntered(); }, [isEntered, onEntered]);
    const space = useRef<HTMLDivElement>(null), [size, setSize] = useState<Size | null>(null), [picture, setPicture] = useState<Miniature | null>(null);
    useEffect(() => {
        const box = space.current!, observer = new ResizeObserver(() => setSize({ width: box.clientWidth, height: box.clientHeight }));
        observer.observe(box);
        return () => observer.disconnect();
    }, []);
    useEffect(() => {
        let isGone = false;
        loadMapArt().then(art => {
            if (isGone) return;
            const owned = new Set(entry.lands), { canvas, box } = bakeContinent(art, entry.lands, id => growthStage(owned, id));
            setPicture({ canvas, ...box });
        }).catch(console.error);
        return () => { isGone = true; };
    }, [entry]);
    const layout = size && worldLayout(size), mini = layout && picture && placeMiniature(entry, picture, layout.home);
    const [joined, setJoined] = useState<Joined | null>(null), [falling, setFalling] = useState<BoardId | null>(null);
    const [shown, setShown] = useState<Shown | null>(null);
    const closeLand = () => { flushSync(() => setShown(null)); shown?.opener.focus({ preventScroll: true }); };
    const [named, setNamed] = useState<boolean | null>(null);
    const join = async (board: BoardId) => {
        if (falling) return;
        setFalling(board);
        setJoined(null);
        const asked = askWorld<Ranking>('PUT', { board }).then((ranking): Joined => ({ board, ranking }), (): Joined => ({ board, hasFailed: true }));
        await new Promise(done => setTimeout(done, isStill() ? 0 : FALL_MS));
        setJoined({ board });
        setJoined(await asked);
        setFalling(null);
    };
    return <dialog ref={openModal} aria-label={t('title')} className={`${land.map} ${styles.world}`} onCancel={event => { if (shown) { event.preventDefault(); closeLand(); } }} onClose={onClose}>
        <h2 className={`${land.panel} ${styles.title}`}>{t('title')}</h2>
        <div ref={space} className={styles.space} role="group" aria-label={t('map')}>
            {size && layout && <>
                <Sky size={size} />
                {me && <Lands lands={me.lands} size={size} shown={shown?.id} onShow={setShown} />}
                {mini && <MyLand picture={picture} map={mini.map} />}
                {mini?.gate && <div className={styles.gate} style={at(mini.gate.x, mini.gate.y)}><Moving {...PORTAL} paint={paintGate} /></div>}
                <button type="button" className={styles.home} style={layout.home} onClick={onClose}>
                    <span style={mini ? at(mini.label.x - layout.home.left, Math.min(mini.label.y, size.height - LABEL) - layout.home.top) : at(layout.home.width / 2, layout.home.height / 2)}>{t('home')}</span>
                </button>
                {me && BOARDS.map(board => {
                    const { x, y, size } = layout.holes[board], art = holeSize(size);
                    return <button key={board} type="button" className={styles.hole} style={{ ...at(x, y), width: size }} aria-pressed={(falling ?? joined?.board) === board} data-falling={falling === board || undefined} disabled={!!falling} onClick={() => void join(board)}>
                        <Moving key={art.width} {...art} paint={HOLE_PAINTS[board]} /><span>{t(`boards.${board}`)}</span>
                    </button>;
                })}
                {me && mini && <div className={styles.me} data-falling={!!falling || undefined} data-side={mini.hero.x > mini.label.x ? 'left' : 'right'} style={at(mini.hero.x, mini.hero.y)}>
                    <img alt="" draggable={false} src={gearedImage(me.form, me.gear)} /><span>{t('me')}</span>
                </div>}
                {me && mini && falling && !isStill() && <Fall me={me} from={mini.hero} hole={layout.holes[falling]} size={size} />}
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
        {me && shown && <LandPanel {...shown} lands={me.lands} owned={entry.lands} onClose={closeLand} />}
    </dialog>;
}

function LandPanel({ id, opener, tile, lands, owned, onClose }: Shown & { lands: WorldLands; owned: WorldEntry['lands']; onClose: () => void }) {
    const t = useTranslations('world'), words = useTranslations('discovery') as unknown as BuildTranslate, locale = useLocale(), material = LAND_MATERIALS[id];
    const mine = owned.filter(land => isStar(land) && landSkill(land) === id).length;
    return <LandTcg t={words} land={`${id}.1`} stage={buildingStage(lands[id])} name={t(`lands.${id}`)} changes={[]} notes={[t('landNote')]} relics={[]} desc={t(`details.${id}`)}
        liftFrom={() => { const { left, top } = opener.getBoundingClientRect(); return new DOMRect(left, top, tile.width, tile.height); }} onClose={onClose}>
        <span>{t('landAll')} <b>{lands[id].toLocaleString(locale)}</b></span>
        <span>{t('landMine')} <b>{mine.toLocaleString(locale)}</b></span>
        <span><img alt="" src={materialImage(material)} />{words(`forge.materials.${material}`)}</span>
    </LandTcg>;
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
