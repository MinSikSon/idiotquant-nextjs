'use client';

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { ConditionId } from '../build';
import type { KeystoneId } from '../discovery';
import { STAR_GRAPH } from '../starGraph';
import { STAR_NODES, starFrontier, starNode, type StarBuild, type StarNode, type StarNodeId } from '../starBuild';
import { CELL_HEIGHT, CELL_WIDTH, LAND_HEIGHT, LAND_WIDTH, keystoneLand, landCenter, type LandId, type Point } from '../land/grid';
import { seaImage } from '../land/images';
import { SEA_WIDTH } from '../land/sea';
import { drawLand, type LandScene } from '../land/scene';
import { landArt } from '../land/terrain';
import styles from './land.module.css';

type View = Point & { zoom: number };
type Size = { width: number; height: number };
type Label = Point & { id: LandId; text: string; state: 'owned' | 'near'; drop?: number };

const PIXEL = 2;
const READABLE_ZOOM = .92;
const LABEL_ZOOM = .7;
const MIN_ZOOM = .3;
const MAX_ZOOM = 2;
const HOME_MARGIN = 90;
const TOOL_COLUMN = 64;
const SHEET_SHIFT = .14;
const TAP_SLOP = 6;
const SPREAD_MS = 520;
const LABEL_BELOW = 15;
const LABEL_LINE = 14;
const LABEL_GAP = 4;
const BADGE_ABOVE = 26;
const ARROW_STEP = 44;
const NARROW = '(max-width: 767px)';

export type KeystoneMark = { state: 'on' | 'ready' | 'off' | 'blocked'; cost: number | null };
export type KeystoneEffect = { boost: ConditionId; locks: readonly ConditionId[]; gain: string; locked: (count: number) => string };
export type LandState = 'on' | 'blocked' | { cost: number };
export type LandMapLabels = {
    map: string;
    castle: string;
    mini: string;
    mine: string;
    all: string;
    condition: (id: ConditionId) => string;
    short: (node: StarNode) => string;
    node: (node: StarNode, state: LandState) => string;
    keystoneName: (id: KeystoneId) => string;
    keystone: (id: KeystoneId, state: LandState) => string;
};

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const held = ({ x, y, zoom }: View): View => ({ x: clamp(x, 0, LAND_WIDTH), y: clamp(y, 0, LAND_HEIGHT), zoom: clamp(zoom, MIN_ZOOM, MAX_ZOOM) });
const within = (at: number, whole: number, shown: number) => shown >= whole ? whole / 2 : clamp(at, shown / 2, whole - shown / 2);
const inFrame = (view: View, { width, height }: Size): View => width < 768 ? view
    : { ...view, x: within(view.x, LAND_WIDTH, width / PIXEL / view.zoom), y: within(view.y, LAND_HEIGHT, height / PIXEL / view.zoom) };
const labelWidth = (text: string) => [...text].reduce((sum, char) => sum + (char > '~' ? 12 : 7.5), 0) + 6;
const familyTop = (condition: ConditionId) => STAR_NODES.filter(node => node.condition === condition).map(node => landCenter(node.id))
    .reduce((best, point) => point.y < best.y ? point : best);

function middleOf(lands: readonly LandId[]) {
    const points = lands.map(landCenter), xs = points.map(point => point.x), ys = points.map(point => point.y);
    const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
    return { x: (left + right) / 2, y: (top + bottom) / 2, width: right - left, height: bottom - top };
}

function placeLabels(labels: Label[], { width }: Size) {
    const placed: (Label & { width: number; height: number })[] = [];
    for (const label of labels) {
        const wide = labelWidth(label.text), tall = label.drop ? LABEL_LINE * 2 : LABEL_LINE;
        const box = { ...label, x: Math.round(clamp(label.x, wide / 2 + LABEL_GAP, width - wide / 2 - LABEL_GAP)), y: Math.round(label.y), width: wide, height: tall };
        if (placed.every(other => Math.abs(other.x - box.x) >= (other.width + box.width) / 2 || box.y >= other.y + other.height || other.y >= box.y + box.height)) placed.push(box);
    }
    return placed;
}

export function LandMap({ nodes, blocked, hidden, cost, onTap, keystone, onKeystoneTap, onCastle, effect, labels, selected, path, drops }: {
    nodes: StarBuild;
    selected: LandId | null;
    path: readonly LandId[];
    drops: ReadonlyMap<LandId, number>;
    blocked: ReadonlySet<ConditionId>;
    hidden: ReadonlySet<ConditionId>;
    cost: (id: StarNodeId) => number | null;
    onTap: (node: StarNode) => void;
    keystone: (id: KeystoneId) => KeystoneMark;
    onKeystoneTap: (id: KeystoneId) => void;
    onCastle: () => void;
    effect?: KeystoneEffect;
    labels: LandMapLabels;
}) {
    const shown = STAR_NODES.filter(node => !hidden.has(node.condition));
    const keystones = STAR_GRAPH.keystones.filter(mark => !hidden.has(starNode(mark.anchor).condition))
        .map(mark => ({ id: mark.id as KeystoneId, land: keystoneLand(mark.id as KeystoneId), ...keystone(mark.id) }));
    const locks = (effect?.locks ?? []).filter(id => id !== effect?.boost && !hidden.has(id));
    const owned: LandId[] = [...nodes, ...keystones.filter(mark => mark.state === 'on').map(mark => mark.land)];
    const reachable: LandId[] = [...starFrontier(nodes, blocked), ...keystones.filter(mark => mark.state !== 'on' && mark.cost === 1).map(mark => mark.land)];
    const locked: LandId[] = effect ? [...shown.filter(node => locks.includes(node.condition)).map(node => node.id), ...keystones.filter(mark => mark.state === 'blocked').map(mark => mark.land)] : [];
    const hiddenLands: LandId[] = [...STAR_NODES.filter(node => hidden.has(node.condition)).map(node => node.id),
        ...STAR_GRAPH.keystones.filter(mark => hidden.has(starNode(mark.anchor).condition)).map(mark => keystoneLand(mark.id as KeystoneId))];
    const ownedSet = new Set(owned), nearSet = new Set([...reachable, ...path]);

    const [size, setSize] = useState<Size | null>(null);
    const [moved, setMoved] = useState<View | null>(null);
    const ownedKey = [...owned].sort().join();
    const [seen, setSeen] = useState({ owned, ownedKey, selected });
    const bindBox = useCallback((box: HTMLDivElement | null) => {
        if (!box) return;
        const observer = new ResizeObserver(() => setSize({ width: box.clientWidth, height: box.clientHeight }));
        observer.observe(box);
        return () => observer.disconnect();
    }, []);

    const home = ({ width, height }: Size): View => {
        const area = middleOf(['root', ...owned]);
        const zoom = clamp(Math.min(width / PIXEL / (area.width + HOME_MARGIN), height / PIXEL / (area.height + HOME_MARGIN)), READABLE_ZOOM, 1);
        return held({ x: area.x + (width < 768 ? TOOL_COLUMN / 4 / zoom / PIXEL : 0), y: area.y, zoom });
    };
    const wanted = moved ?? (size && home(size));
    const view = wanted && size && inFrame(wanted, size);
    if (seen.ownedKey !== ownedKey || seen.selected !== selected) {
        setSeen({ owned, ownedKey, selected });
        if (selected && selected !== seen.selected && size && view) {
            const area = middleOf([selected, ...path]);
            const zoom = clamp(view.zoom, READABLE_ZOOM, MAX_ZOOM);
            const near = size.width / PIXEL / zoom > area.width + HOME_MARGIN ? area : landCenter(selected);
            setMoved(held({ x: near.x, y: landCenter(selected).y + (window.matchMedia(NARROW).matches ? size.height * SHEET_SHIFT / PIXEL / zoom : 0), zoom }));
        } else if (!seen.owned.every(id => ownedSet.has(id))) setMoved(null);
    }

    const canvas = useRef<HTMLCanvasElement>(null);
    const mini = useRef<HTMLCanvasElement>(null);
    const painted = useRef<{ key: string; owned: LandId[]; hero: LandId; frame: number } | null>(null);
    const sceneKey = [ownedKey, reachable, locked, hiddenLands, path, selected].join('|');
    useEffect(() => {
        const last = painted.current;
        if (last?.key === sceneKey) return;
        if (last) cancelAnimationFrame(last.frame);
        const fresh = last ? owned.filter(id => !last.owned.includes(id)) : [];
        const hero = fresh.at(-1) ?? (last && owned.includes(last.hero) ? last.hero : 'root');
        const scene: LandScene = { owned: new Set(owned), reachable: new Set(reachable), hidden: new Set(hiddenLands), locked: new Set(locked), path: new Set(path), selected, hero };
        const still = !fresh.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const context = canvas.current!.getContext('2d')!, image = context.createImageData(LAND_WIDTH, LAND_HEIGHT);
        const current = { key: sceneKey, owned, hero, frame: 0 };
        painted.current = current;
        let started = 0;
        const draw = (now: number) => {
            started ||= now;
            const progress = still ? 1 : Math.min(1, (now - started) / SPREAD_MS);
            drawLand(image, landArt(), progress < 1 ? { ...scene, spreading: { lands: new Set(fresh), progress } } : scene);
            context.putImageData(image, 0, 0);
            if (progress < 1) current.frame = requestAnimationFrame(draw);
            else mini.current?.getContext('2d')?.drawImage(canvas.current!, 0, 0);
        };
        current.frame = requestAnimationFrame(draw);
    });
    useEffect(() => () => {
        if (painted.current) cancelAnimationFrame(painted.current.frame);
        painted.current = null;
    }, []);

    const pointers = useRef(new Map<number, Point>());
    const dragged = useRef(false);
    const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
        pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
        dragged.current = pointers.current.size > 1;
    };
    const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
        const previous = pointers.current.get(event.pointerId);
        if (!previous || !view) return;
        const next = { x: event.clientX, y: event.clientY };
        const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1];
        if (other) {
            const stretch = Math.hypot(next.x - other.x, next.y - other.y) / Math.max(1, Math.hypot(previous.x - other.x, previous.y - other.y));
            setMoved(held({ ...view, zoom: view.zoom * stretch }));
        } else {
            if (!dragged.current && Math.hypot(next.x - previous.x, next.y - previous.y) < TAP_SLOP) return;
            if (!dragged.current) event.currentTarget.setPointerCapture(event.pointerId);
            dragged.current = true;
            setMoved(held({ ...view, x: view.x - (next.x - previous.x) / view.zoom / PIXEL, y: view.y - (next.y - previous.y) / view.zoom / PIXEL }));
        }
        pointers.current.set(event.pointerId, next);
    };
    const onPointerEnd = (event: PointerEvent<HTMLDivElement>) => {
        pointers.current.delete(event.pointerId);
        setTimeout(() => { if (!pointers.current.size) dragged.current = false; });
    };
    const jump = (event: PointerEvent<HTMLButtonElement>) => {
        event.stopPropagation();
        if (event.type === 'pointerdown') event.currentTarget.setPointerCapture(event.pointerId);
        if (!view || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
        const box = event.currentTarget.getBoundingClientRect();
        setMoved(held({ ...view, x: (event.clientX - box.x) / box.width * LAND_WIDTH, y: (event.clientY - box.y) / box.height * LAND_HEIGHT }));
    };
    const steer = (event: KeyboardEvent<HTMLButtonElement>) => {
        const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
        if (!step || !view) return;
        event.preventDefault();
        setMoved(held({ ...view, x: view.x + step[0] * ARROW_STEP, y: view.y + step[1] * ARROW_STEP }));
    };
    const press = (action: () => void) => ({
        onClick: () => { if (!dragged.current) action(); },
        onKeyDown: (event: KeyboardEvent) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); action(); } },
    });

    const scale = (view?.zoom ?? 1) * PIXEL;
    const toScreen = ({ x, y }: Point): Point => view && size ? { x: (x - view.x) * scale + size.width / 2, y: (y - view.y) * scale + size.height / 2 } : { x: 0, y: 0 };
    const onScreen = ({ x, y }: Point) => !!size && x > 0 && y > 0 && x < size.width && y < size.height;
    const hit = (id: LandId) => {
        const { x, y } = toScreen(landCenter(id));
        return { x: x - CELL_WIDTH * scale / 2, y: y - CELL_HEIGHT * scale / 2, width: CELL_WIDTH * scale, height: CELL_HEIGHT * scale };
    };
    const lands = [...shown.map(node => ({ id: node.id as LandId, text: labels.short(node) })),
        ...keystones.map(mark => ({ id: mark.land as LandId, text: labels.keystoneName(mark.id) }))];
    const rank = (id: LandId) => id === selected ? 0 : path.includes(id) ? 1 : ownedSet.has(id) ? 3 : 2;
    const named = !size || !view || view.zoom < LABEL_ZOOM ? [] : placeLabels([
        { id: 'root', text: labels.castle, state: 'owned', ...toScreen({ x: landCenter('root').x, y: landCenter('root').y + 23 }) },
        ...lands.filter(({ id }) => (ownedSet.has(id) || nearSet.has(id) || id === selected) && onScreen(toScreen(landCenter(id))))
            .sort((a, b) => rank(a.id) - rank(b.id))
            .map(({ id, text }): Label => {
                const center = landCenter(id);
                return { id, text, state: ownedSet.has(id) ? 'owned' : 'near', drop: ownedSet.has(id) ? undefined : drops.get(id), ...toScreen({ x: center.x, y: center.y + LABEL_BELOW }) };
            }),
    ], size);
    const badges = effect ? [
        ...hidden.has(effect.boost) ? [] : [{ id: effect.boost, text: effect.gain, kind: 'gain' }],
        ...locks.map(id => ({ id, text: `🔒 ${labels.condition(id)}`, kind: 'lock' })),
    ].map(badge => { const top = familyTop(badge.id); return { ...badge, ...toScreen({ x: top.x, y: top.y - BADGE_ABOVE }), width: labelWidth(badge.text) + 14 }; }) : [];
    const lockView = () => {
        if (!size) return;
        const area = middleOf(shown.filter(node => locks.includes(node.condition)).map(node => node.id));
        setMoved(held({ x: area.x, y: area.y, zoom: Math.min(1, size.width / PIXEL / (area.width + HOME_MARGIN), size.height / PIXEL / (area.height + HOME_MARGIN)) }));
    };
    const corner = toScreen({ x: 0, y: 0 });

    return <div className={styles.map}>
        <div ref={bindBox} className={styles.viewport} style={view && size ? { backgroundImage: `url(${seaImage()})`, backgroundSize: `${SEA_WIDTH * scale}px`, backgroundPosition: `${Math.round(corner.x)}px ${Math.round(corner.y)}px` } : undefined} onPointerDown={onPointerDown} onPointerMove={onPointerMove}
            onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd}>
            <canvas ref={canvas} aria-hidden="true" width={LAND_WIDTH} height={LAND_HEIGHT} className={styles.land}
                style={{ transform: `translate(${Math.round(corner.x)}px, ${Math.round(corner.y)}px) scale(${scale})` }} />
            {view && size && <svg role="group" aria-label={labels.map} className={styles.overlay} onFocus={event => {
                const id = (event.target as Element).getAttribute('data-land') as LandId | null;
                if (id && event.target.matches(':focus-visible') && !onScreen(toScreen(landCenter(id)))) setMoved(held({ ...view, ...landCenter(id) }));
            }}>
                {shown.map(node => {
                    const isOn = nodes.has(node.id), isBlocked = blocked.has(node.condition);
                    const price = isOn || isBlocked ? null : cost(node.id);
                    return <rect key={node.id} role="button" tabIndex={isBlocked ? -1 : 0} data-land={node.id} aria-disabled={isBlocked || undefined}
                        aria-label={labels.node(node, isOn ? 'on' : price === null ? 'blocked' : { cost: price })} {...hit(node.id)} {...press(() => onTap(node))} />;
                })}
                {keystones.map(mark => <rect key={mark.id} role="button" tabIndex={mark.state === 'blocked' ? -1 : 0} data-land={mark.land} aria-disabled={mark.state === 'blocked' || undefined}
                    aria-haspopup="dialog" aria-label={labels.keystone(mark.id, mark.state === 'on' ? 'on' : mark.cost === null ? 'blocked' : { cost: mark.cost })}
                    {...hit(mark.land)} {...press(() => onKeystoneTap(mark.id))} />)}
                <rect role="button" tabIndex={0} data-land="root" aria-haspopup="dialog" aria-label={labels.castle} {...castleBox(toScreen(landCenter('root')), scale)} {...press(onCastle)} />
                <g aria-hidden="true">
                    {named.map(label => <text key={label.id} x={label.x} y={label.y} data-state={label.state}>
                        {label.text}{!!label.drop && <tspan x={label.x} dy={LABEL_LINE}>−{label.drop.toLocaleString()}</tspan>}
                    </text>)}
                    {badges.map(badge => <g key={badge.id} data-badge={badge.kind}>
                        <rect x={badge.x - badge.width / 2} y={badge.y - 12} width={badge.width} height={24} />
                        <text x={badge.x} y={badge.y + 5}>{badge.text}</text>
                    </g>)}
                </g>
            </svg>}
        </div>
        <button type="button" className={styles.mini} aria-label={labels.mini} onPointerDown={jump} onPointerMove={jump} onKeyDown={steer}>
            <canvas ref={mini} width={LAND_WIDTH} height={LAND_HEIGHT} />
            {view && size && <i style={{
                left: `${(view.x - size.width / scale / 2) / LAND_WIDTH * 100}%`, top: `${(view.y - size.height / scale / 2) / LAND_HEIGHT * 100}%`,
                width: `${size.width / scale / LAND_WIDTH * 100}%`, height: `${size.height / scale / LAND_HEIGHT * 100}%`,
            }} />}
        </button>
        <div className={styles.actions}>
            {effect && locks.length > 0 && <button type="button" className={`${styles.pixelButton} ${styles.lockChip}`} onClick={lockView}>🔒 {effect.locked(locks.length)}</button>}
            <button type="button" className={styles.pixelButton} onClick={() => setMoved(null)}>{labels.mine}</button>
            <button type="button" className={styles.pixelButton} onClick={() => {
                if (size) setMoved(held({ x: LAND_WIDTH / 2, y: LAND_HEIGHT / 2, zoom: Math.min(size.width / LAND_WIDTH, size.height / LAND_HEIGHT) / PIXEL }));
            }}>{labels.all}</button>
        </div>
    </div>;
}

const castleBox = ({ x, y }: Point, scale: number) => ({ x: x - 26 * scale, y: y - 32 * scale, width: 52 * scale, height: 56 * scale });
