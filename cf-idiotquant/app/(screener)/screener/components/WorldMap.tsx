'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useClientQuery } from '@/lib/utils/clientQuery';
import { useTheme } from '@/lib/themePreference';
import { buildWords } from '../buildWords';
import { LAND_HEIGHT, landCenter, type LandId, type Point } from '../land/grid';
import { gearedImage } from '../land/heroImages';
import { DETAIL, conditionOf, standing, toLand, type GrowthStage } from '../land/realm';
import { PIXEL, clamp, held, type Size, type View } from '../land/view';
import { GREETINGS, VILLAGES, VILLAGE_GROWS_AT, landsOf, villageStage, type Greeting, type VillageId, type WorldHero, type WorldMe, type WorldView } from '../land/worldRules';
import { createWorld } from '../land/world';
import { useDiscoveryText } from './DiscoveryEditor';
import { LandTile } from './LandTile';
import { useMapDrag } from './useMapDrag';
import land from './land.module.css';
import styles from './worldMap.module.css';

type Picked = { kind: 'hero'; index: number } | { kind: 'village'; condition: VillageId } | { kind: 'me' } | null;
type Look = { isNamed: boolean; greeting: Greeting | null };

const START_ZOOM = 1.1;
const FIGURE = { width: 68 / DETAIL, height: 80 / DETAIL };
const SPREAD = [-12, 12, -25, 25, 0];
const SIGN_ABOVE = 5;
const PANEL_SHARE = .16;
const STAGES: readonly GrowthStage[] = [0, 1, 2];

const askWorld = async (method: 'POST' | 'PATCH', body?: Partial<Look>, signal?: AbortSignal) => {
    const response = await fetch('/api/user/world', { method, signal, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
    if (!response.ok) throw new Error('world_unavailable');
    return response.json();
};
const loadWorld = (signal: AbortSignal) => askWorld('POST', undefined, signal) as Promise<WorldView>;

const openModal = (dialog: HTMLDialogElement | null) => { if (dialog && !dialog.open) dialog.showModal(); };

function spotsOf(heroes: readonly { land: LandId }[]): Point[] {
    const crowd = new Map<LandId, number>();
    return heroes.map(hero => {
        const place = crowd.get(hero.land) ?? 0, { x, y } = toLand(standing(hero.land));
        crowd.set(hero.land, place + 1);
        return { x: x + SPREAD[place % SPREAD.length], y: y + Math.floor(place / SPREAD.length) * 7 };
    });
}

export function WorldMap({ onEntered, onClose }: { onEntered: () => void; onClose: () => void }) {
    const t = useTranslations('world');
    const { result, retry } = useClientQuery(loadWorld), world = result?.data;
    const isEntered = !!world;
    useEffect(() => { if (isEntered) onEntered(); }, [isEntered, onEntered]);
    return <dialog ref={openModal} aria-label={t('title')} className={`${land.map} ${styles.world}`} onClose={onClose}>
        {world ? <WorldScene world={world} /> : <div className={`${land.panel} ${styles.panel}`}>
            {result?.error ? <><p role="alert">{t('loadFailed')}</p><button type="button" className={land.pixelButton} onClick={retry}>{t('reload')}</button></> : <p role="status">{t('loading')}</p>}
        </div>}
        <header className={styles.head}>
            <h2 className={land.panel}>{t('title')}</h2>
            <button type="button" className={`${land.pixelButton} ${land.woodKey}`} onClick={onClose}>{t('home')}</button>
        </header>
    </dialog>;
}

function WorldScene({ world }: { world: WorldView }) {
    const t = useTranslations('world'), discovery = useDiscoveryText(), locale = useLocale(), words = buildWords(discovery, 'KR'), theme = useTheme();
    const { heroes } = world;
    const [look, setLook] = useState<Look>({ isNamed: world.me.isNamed, greeting: world.me.greeting });
    const me: WorldMe = { ...world.me, ...look }, everyone: WorldHero[] = [me, ...heroes], spots = spotsOf(everyone);
    const [pick, setPick] = useState<Picked>(null);
    const [size, setSize] = useState<Size | null>(null);
    const at = spots[0], [view, setView] = useState<View>(held({ x: at.x, y: at.y + LAND_HEIGHT * PANEL_SHARE, zoom: START_ZOOM }));
    const { dragged, handlers } = useMapDrag(view, setView);
    const canvas = useRef<HTMLCanvasElement>(null), map = useRef<ReturnType<typeof createWorld> | null>(null);
    const bindBox = useCallback((box: HTMLDivElement | null) => {
        if (!box) return;
        const observer = new ResizeObserver(() => setSize({ width: box.clientWidth, height: box.clientHeight }));
        observer.observe(box);
        return () => observer.disconnect();
    }, []);
    useEffect(() => {
        const made = createWorld(canvas.current!), none = new Set<LandId>();
        map.current = made;
        made.show({
            owned: new Set([...world.me.owned, ...Object.keys(world.lands) as LandId[]]), reachable: none, hidden: none, locked: none, path: none, selected: null, pins: [], hero: 'root', isCrowd: true,
            stageOf: id => { const condition = conditionOf(id); return condition ? villageStage(landsOf(world.lands, condition)) : 0; },
        }, []);
        return () => { made.dispose(); map.current = null; };
    }, [world]);
    useEffect(() => map.current?.dress(theme), [theme, world]);
    const scale = view.zoom * PIXEL;
    useLayoutEffect(() => { if (size) map.current?.look({ x: view.x, y: view.y, scale, ...size }); });
    const toScreen = ({ x, y }: Point) => ({ left: size ? (x - view.x) * scale + size.width / 2 : 0, top: size ? (y - view.y) * scale + size.height / 2 : 0 });
    const lookAt = (spot: Point) => setView(held({ ...view, x: spot.x, y: spot.y + (size ? size.height * PANEL_SHARE / scale : 0) }));
    const press = (action: () => void) => () => { if (!dragged.current) action(); };
    const watch = (index: number) => { setPick({ kind: 'hero', index }); lookAt(spots[index + 1]); };
    const places = (count: number) => t('places', { count: count.toLocaleString(locale) });
    const nameOf = (hero: WorldHero) => hero.name ?? t('neighbor');

    const heroFacts = (hero: WorldHero) => <div className={styles.hero}>
        <span><img alt="" src={gearedImage(hero.form, hero.gear)} /></span>
        <dl>
            <div><dt>{t('form')}</dt><dd>{t('formLevel', { form: discovery(`hero.forms.${hero.form}`), level: hero.level })}</dd></div>
            <div><dt>{t('heroLands')}</dt><dd>{places(hero.lands)}</dd></div>
            {hero.best && <div><dt>{t('best')}</dt><dd>{t('bestLands', { condition: words.icon(hero.best) })}</dd></div>}
        </dl>
    </div>;
    const panel = () => {
        if (pick?.kind === 'hero') return <>
            <h3>{nameOf(heroes[pick.index])}</h3>
            {heroFacts(heroes[pick.index])}
            {heroes.length > 1 && <button type="button" className={land.pixelButton} onClick={() => watch((pick.index + 1) % heroes.length)}>{t('next')}</button>}
        </>;
        if (pick?.kind === 'me') return <><h3>{t('mine')}</h3>{heroFacts(me)}<MyLook hasName={me.hasName} look={look} onLook={setLook} /></>;
        if (pick?.kind === 'village') return <Village condition={pick.condition} count={landsOf(world.lands, pick.condition)} given={me.owned.filter(id => conditionOf(id) === pick.condition).length} kind={words.icon(pick.condition)} places={places} />;
        const total = Object.values(world.lands).reduce((sum, count) => sum + count, 0);
        return <>
            <h3>{t('members', { count: world.members })}</h3>
            <dl><div><dt>{t('lands')}</dt><dd>{places(total)}</dd></div></dl>
            {heroes.length ? <button type="button" className={`${land.pixelButton} ${styles.main}`} onClick={() => watch(0)}>{t('watch')}</button> : <p>{t('alone')}</p>}
            <button type="button" className={land.pixelButton} onClick={() => { setPick({ kind: 'me' }); lookAt(spots[0]); }}>{t('mineFind')}</button>
        </>;
    };

    return <>
        <div ref={bindBox} className={`${land.viewport} ${styles.viewport}`} role="group" aria-label={t('map')} {...handlers}>
            <canvas ref={canvas} aria-hidden="true" className={land.world} />
            {size && VILLAGES.filter(({ land: id }) => world.lands[id]).map(({ condition, land: id }) => {
                const name = t(`villages.${condition}`), stage = villageStage(landsOf(world.lands, condition)) + 1;
                return <button key={condition} type="button" className={styles.village} style={toScreen({ x: landCenter(id).x, y: landCenter(id).y - SIGN_ABOVE })} aria-label={t('villageLabel', { name, stage })}
                    onClick={press(() => setPick({ kind: 'village', condition }))}>{name}<b>{stage}</b></button>;
            })}
            {size && everyone.map((hero, index) => ({ hero, index })).sort((a, b) => spots[a.index].y - spots[b.index].y).map(({ hero, index }) => {
                const isMe = !index, isPicked = pick?.kind === 'hero' ? pick.index === index - 1 : pick?.kind === 'me' && isMe;
                return <button key={index} type="button" className={styles.figure} data-me={isMe || undefined} data-picked={isPicked || undefined} style={toScreen(spots[index])}
                    onClick={press(() => setPick(isMe ? { kind: 'me' } : { kind: 'hero', index: index - 1 }))}>
                    {hero.greeting && <q>{t(`greetings.${hero.greeting}`)}</q>}
                    <img alt="" draggable={false} src={gearedImage(hero.form, hero.gear)} style={{ width: FIGURE.width * scale, height: FIGURE.height * scale }} />
                    <span data-nameless={!isMe && !hero.name || undefined}>{isMe ? t('me') : nameOf(hero)}</span>
                </button>;
            })}
        </div>
        <div key={pick?.kind} className={`${land.panel} ${styles.panel}`} aria-live="polite">
            {pick && <button type="button" className={styles.close} aria-label={t('close')} onClick={() => setPick(null)}>×</button>}
            {panel()}
        </div>
    </>;
}

function Village({ condition, count, given, kind, places }: { condition: VillageId; count: number; given: number; kind: string; places: (count: number) => string }) {
    const t = useTranslations('world'), { land: id } = VILLAGES.find(village => village.condition === condition)!;
    const stage = villageStage(count), goal = stage < 2 ? VILLAGE_GROWS_AT[stage as 0 | 1] : null;
    return <>
        <h3>{t(`villages.${condition}`)}<small>{t('bestLands', { condition: kind })}</small></h3>
        <ol className={styles.stages}>{STAGES.map(step => <li key={step} data-now={step === stage || undefined} data-later={step > stage || undefined}>
            <LandTile land={id} stage={step} />{step === stage ? t('now', { stage: step + 1 }) : step > stage ? places(VILLAGE_GROWS_AT[step - 1]) : t('village', { stage: step + 1 })}
        </li>)}</ol>
        <div className={styles.bar} aria-hidden="true"><i style={{ width: `${goal ? clamp(count / goal, 0, 1) * 100 : 100}%` }} /></div>
        <dl>
            <div><dt>{t('lands')}</dt><dd>{places(count)}</dd></div>
            <div><dt>{t('given')}</dt><dd>{places(given)}</dd></div>
        </dl>
        <p>{goal ? t('toNext', { count: goal - count }) : t('grown')}</p>
    </>;
}

function MyLook({ hasName, look, onLook }: { hasName: boolean; look: Look; onLook: (look: Look) => void }) {
    const t = useTranslations('world');
    const [isSaving, setSaving] = useState(false), [hasFailed, setFailed] = useState(false);
    const change = async (next: Partial<Look>) => {
        setSaving(true);
        setFailed(false);
        try { onLook(await askWorld('PATCH', next) as Look); } catch { setFailed(true); }
        setSaving(false);
    };
    return <div className={styles.look}>
        {hasName ? <label><input type="checkbox" checked={look.isNamed} disabled={isSaving} onChange={event => void change({ isNamed: event.target.checked })} />{t('showName')}</label>
            : <Link href="/profile" className={land.pixelButton}>{t('setName')}</Link>}
        <p>{t('nameOff')}</p>
        <div role="group" aria-label={t('greeting')}>{[null, ...GREETINGS].map((greeting: Greeting | null) => <button key={greeting} type="button" aria-pressed={look.greeting === greeting} disabled={isSaving}
            className={land.pixelButton} onClick={() => void change({ greeting })}>{greeting ? t(`greetings.${greeting}`) : t('quiet')}</button>)}</div>
        {hasFailed && <p role="alert">{t('saveFailed')}</p>}
    </div>;
}
