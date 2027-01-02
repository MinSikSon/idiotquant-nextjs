'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import type { ConditionId } from '../build';
import { useTheme } from '@/lib/themePreference';
import { KEYSTONE_IDS, type KeystoneId } from '../discovery';
import { STAR_NODES, starFrontier, starNode, type StarBuild, type StarNode, type StarNodeId } from '../starBuild';
import { CELL_HEIGHT, CELL_WIDTH, ISLE_CELL, LAND_HEIGHT, LAND_WIDTH, TILE_LIFT, cellCenter, keystoneLand, landCenter, tileCorners, type LandId, type Point } from '../land/grid';
import { PIXEL, clamp, fit, held, inFrame, reveal, type Size, type View } from '../land/view';
import { landSkill } from '../land/skills';
import { GROWS_AT, conditionOf, grownBetween, growthStage, landCells, newVeins, veinLands, seaLane, tileTextShift, type VeinKind } from '../land/realm';
import { portalsOf, reachesMapEnd } from '../land/worldRules';
import type { RelicSpot } from '../land/relicSpots';
import type { Isle } from '../land/isle';
import { relicPicture } from '../land/relics';
import { createWorld } from '../land/world';
import { LandFinds } from './LandFinds';
import { useForge, useForging } from './useForge';
import styles from './land.module.css';

type PopoverStyle = CSSProperties & Record<'--arrow' | '--room', string>;
type Glide = { from: View; aim: () => View };

const READABLE_ZOOM = .92;
const LABEL_ZOOM = .7;
const HOME_MARGIN = 90;
const HOME_ZOOM = { narrow: 1.2, wide: 1.5 };
const TOOL_COLUMN = 64;
const FLOATING_BAR = 72;
const MINI_ROOM = 360;
const GLIDE_MS = 360;
const TAP_SLOP = 6;
const LABEL_FONT = 12;
const TILE_FONT = 9;
const TILE_ROOM = .84;
const TILE_LONG = 7;
const BADGE_ABOVE = 26;
const ARROW_STEP = 44;
const POPOVER = { width: 300, height: 380, edge: 12, above: 14, below: 34 };

export type KeystoneMark = { state: 'on' | 'ready' | 'off' | 'blocked'; cost: number | null };
export type KeystoneEffect = { boost: ConditionId; locks: readonly ConditionId[]; gain: string; locked: (count: number) => string };
export type LandState = 'on' | 'blocked' | { cost: number };
export type LandMapLabels = {
    map: string;
    castle: string;
    mini: string;
    mine: string;
    all: string;
    laneOpened: string;
    laneCourse: string;
    vein: (kind: VeinKind) => { title: string; words: string };
    worldOpened: string;
    worldWay: string;
    grown: (land: LandId) => string;
    grownBy: (condition: ConditionId, count: number) => string;
    condition: (id: ConditionId) => string;
    node: (node: StarNode, state: LandState) => string;
    keystoneName: (id: KeystoneId) => string;
    keystone: (id: KeystoneId, state: LandState) => string;
};

const floating = (map: HTMLElement) => map.closest('[data-map]')?.querySelector('[data-map-cover]');
const coverOf = (map: HTMLElement, over?: Element | null) => {
    const top = over?.getBoundingClientRect();
    return top?.height ? Math.max(0, map.getBoundingClientRect().bottom - top.top) : 0;
};
const sheetCover = (map: HTMLElement) => {
    const sheet = document.querySelector('dialog[open]');
    return Math.max(coverOf(map, floating(map)), sheet && sheet.getBoundingClientRect().bottom >= window.innerHeight ? coverOf(map, sheet) : 0);
};
const labelWidth = (text: string) => [...text].reduce((sum, char) => sum + (char > '~' ? 12 : 7.5), 0) + 6;
const familyTop = (condition: ConditionId) => STAR_NODES.filter(node => node.condition === condition).map(node => landCenter(node.id))
    .reduce((best, point) => point.y < best.y ? point : best);

function middleOf(lands: readonly LandId[]) {
    const points = lands.map(landCenter), xs = points.map(point => point.x), ys = points.map(point => point.y);
    const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
    return { x: (left + right) / 2, y: (top + bottom) / 2, width: right - left, height: bottom - top };
}

function tileLines(text: string) {
    const words = text.split(' ');
    if (text.length < TILE_LONG || words.length < 2) return [text];
    const cut = Math.ceil(words.length / 2);
    return [words.slice(0, cut).join(' '), words.slice(cut).join(' ')];
}

function middlemost(points: readonly (Point & { id: LandId })[]) {
    const x = points.reduce((sum, point) => sum + point.x, 0) / points.length, y = points.reduce((sum, point) => sum + point.y, 0) / points.length;
    return points.reduce((best, point) => Math.hypot(point.x - x, point.y - y) < Math.hypot(best.x - x, best.y - y) ? point : best);
}

export function LandMap({ userId, nodes, blocked, hidden, cost, onTap, keystone, onKeystoneTap, onCastle, onHero, effect, labels, selected, path, pins, relics, isle, world: worldGate, drops, popover }: {
    userId: string | undefined;
    nodes: StarBuild;
    selected: LandId | null;
    path: readonly LandId[];
    pins: readonly LandId[];
    relics: readonly RelicSpot[];
    isle?: Isle & { name: string; label: string; onOpen: () => void };
    world?: { isOpened: boolean; name: string; label: string; onEnter: (door: LandId) => void };
    drops: ReadonlyMap<LandId, number>;
    blocked: ReadonlySet<ConditionId>;
    hidden: ReadonlySet<ConditionId>;
    cost: (id: StarNodeId) => number | null;
    onTap: (node: StarNode) => void;
    keystone: (id: KeystoneId) => KeystoneMark;
    onKeystoneTap: (id: KeystoneId) => void;
    onCastle: () => void;
    onHero?: (land: LandId) => void;
    effect?: KeystoneEffect;
    labels: LandMapLabels;
    popover?: ReactNode;
}) {
    const shown = STAR_NODES.filter(node => !hidden.has(node.condition));
    const keystones = KEYSTONE_IDS.map(id => ({ id, land: keystoneLand(id), ...keystone(id) }));
    const locks = (effect?.locks ?? []).filter(id => id !== effect?.boost && !hidden.has(id));
    const owned: LandId[] = [...nodes, ...keystones.filter(mark => mark.state === 'on').map(mark => mark.land)];
    const reachable: LandId[] = [...starFrontier(nodes, blocked), ...keystones.filter(mark => mark.state !== 'on' && mark.cost === 1).map(mark => mark.land)];
    const locked: LandId[] = effect ? [...shown.filter(node => locks.includes(node.condition)).map(node => node.id), ...keystones.filter(mark => mark.state === 'blocked').map(mark => mark.land)] : [];
    const hiddenLands: LandId[] = STAR_NODES.filter(node => hidden.has(node.condition)).map(node => node.id);
    const portals = worldGate ? portalsOf(owned) : [];
    const ownedSet = new Set(owned), nearSet = new Set([...reachable, ...path]);

    const forging = useForging(), { forge } = useForge(userId), gear = forging?.gear === 'sword' ? undefined : forging?.gear;
    const sources = gear && forge ? forge.lands.filter(id => nodes.has(id) && landSkill(id) === gear) : [];
    const ghosts = gear && !sources.length ? shown.filter(node => landSkill(node.id) === gear && reachable.includes(node.id)).map(node => node.id) : [];
    const focus: LandId[] = gear ? [...forge?.gear[gear] !== undefined && sources.length ? [] : ['root' as const], ...sources, ...ghosts] : [];
    const focusKey = focus.join();

    const [size, setSize] = useState<Size | null>(null);
    const [cover, setCover] = useState(0);
    const [moved, setMoved] = useState<View | null>(null);
    const canvas = useRef<HTMLCanvasElement>(null), mini = useRef<HTMLCanvasElement>(null), world = useRef<{ map: ReturnType<typeof createWorld>; shown: { key: string; owned: LandId[]; hero: LandId } | null } | null>(null);
    const theme = useTheme();
    const [glide, setGlide] = useState<Glide | null>(null);
    const ownedKey = [...owned].sort().join();
    const [seen, setSeen] = useState({ owned, ownedKey, selected, cover, focusKey });
    const [rest, setRest] = useState<View | null>(null);
    const bindBox = useCallback((box: HTMLDivElement | null) => {
        if (!box) return;
        const over = floating(box);
        const observer = new ResizeObserver(() => {
            setSize({ width: box.clientWidth, height: box.clientHeight });
            setCover(coverOf(box, over));
        });
        observer.observe(box);
        if (over) observer.observe(over);
        return () => observer.disconnect();
    }, []);

    const home = ({ width, height }: Size): View => {
        const area = middleOf(['root', ...owned]), bar = width < 768 ? FLOATING_BAR : 0;
        const zoom = clamp(Math.min(width / PIXEL / (area.width + HOME_MARGIN), (height - bar) / PIXEL / (area.height + HOME_MARGIN)), READABLE_ZOOM, width < 768 ? HOME_ZOOM.narrow : HOME_ZOOM.wide);
        return held({ x: area.x + (width < 768 ? TOOL_COLUMN / 4 / zoom / PIXEL : 0), y: area.y + bar / 2 / zoom / PIXEL, zoom });
    };
    const wanted = moved ?? (size && home(size));
    const view = wanted && size && inFrame(wanted, size);
    const [news, setNews] = useState<readonly { title: string; words: string }[]>([]);
    if (seen.ownedKey !== ownedKey || seen.selected !== selected || seen.cover !== cover || seen.focusKey !== focusKey) {
        setSeen({ owned, ownedKey, selected, cover, focusKey });
        if (seen.ownedKey !== ownedKey) {
            const before = new Set(seen.owned), isLaneNew = !seaLane(before).length && seaLane(ownedSet).length > 0;
            setNews([
                ...newVeins(before, ownedSet).map(labels.vein),
                ...worldGate && !worldGate.isOpened && !reachesMapEnd(before) && reachesMapEnd(ownedSet) ? [{ title: labels.worldOpened, words: labels.worldWay }] : [],
                ...isLaneNew ? [{ title: labels.laneOpened, words: labels.laneCourse }] : [],
                ...grownBetween(before, ownedSet).map(land => ({ title: labels.grown(land), words: labels.grownBy(conditionOf(land)!, GROWS_AT[growthStage(ownedSet, land) - 1]) })),
            ]);
        }
        const portal = seen.ownedKey !== ownedKey && portals.find(({ land }) => !seen.owned.includes(land));
        const vein = seen.ownedKey !== ownedKey && newVeins(new Set(seen.owned), ownedSet)[0];
        if (vein && size && view) {
            setMoved(view);
            setGlide({ from: view, aim: () => fit(veinLands(vein, ownedSet).flatMap(landCells).map(cellCenter), size, sheetCover(canvas.current!.parentElement!)) });
        } else if (portal && size && view) {
            setMoved(view);
            setGlide({ from: view, aim: () => inFrame(held({ ...view, ...portal.at }), size) });
        } else if (focusKey !== seen.focusKey && size && view && (focusKey || !selected || selected === seen.selected)) {
            const back = rest ?? view;
            setMoved(view);
            setRest(focusKey ? back : null);
            setGlide({ from: view, aim: () => focusKey ? fit(focus.map(landCenter), size, sheetCover(canvas.current!.parentElement!)) : back });
        } else if (selected && (selected !== seen.selected || cover > seen.cover) && size && view) {
            setMoved(view);
            setGlide({ from: view, aim: () => reveal(view, landCenter(selected), size, sheetCover(canvas.current!.parentElement!)) });
        } else if (!seen.owned.every(id => ownedSet.has(id))) setMoved(null);
    }

    useEffect(() => {
        if (!glide) return;
        const { from } = glide, first = glide.aim();
        if (first.x === from.x && first.y === from.y && first.zoom === from.zoom) return;
        const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        let started = 0;
        const step = (now: number) => {
            started ||= now;
            const left = still ? 0 : (1 - Math.min(1, (now - started) / GLIDE_MS)) ** 3, to = glide.aim();
            setMoved({ x: to.x + (from.x - to.x) * left, y: to.y + (from.y - to.y) * left, zoom: to.zoom + (from.zoom - to.zoom) * left });
            if (left) frame = requestAnimationFrame(step);
            else setGlide(null);
        };
        let frame = requestAnimationFrame(step);
        return () => cancelAnimationFrame(frame);
    }, [glide]);

    useEffect(() => {
        const map = createWorld(canvas.current!, mini.current!);
        world.current = { map, shown: null };
        return () => { map.dispose(); world.current = null; };
    }, []);
    useEffect(() => world.current?.map.dress(theme), [theme]);

    const sceneKey = [ownedKey, reachable, locked, hiddenLands, path, selected, pins, relics.map(relic => relic.id), isle && [isle.isLit, isle.lead], !!worldGate, forge?.gear.pbr].join('|');
    useEffect(() => {
        const { map, shown: last } = world.current!;
        if (last?.key === sceneKey) return;
        const fresh = last ? owned.filter(id => !last.owned.includes(id)) : [];
        const hero = fresh.at(-1) ?? (last && owned.includes(last.hero) ? last.hero : 'root');
        world.current!.shown = { key: sceneKey, owned, hero };
        onHero?.(hero);
        map.show({ owned: new Set(owned), reachable: new Set(reachable), hidden: new Set(hiddenLands), locked: new Set(locked), path: new Set(path), selected, pins, hero, gear: forge?.gear, relics: relics.map(relic => ({ ...relic, picture: relicPicture(relic.id) })), isle: isle && { isLit: isle.isLit, lead: isle.lead }, portals }, fresh);
    });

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
    const miniAim = useRef<View | null>(null);
    const jump = (event: PointerEvent<HTMLButtonElement>) => {
        event.stopPropagation();
        if (event.type === 'pointerdown') event.currentTarget.setPointerCapture(event.pointerId);
        if (!view || !size || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
        const box = event.currentTarget.getBoundingClientRect();
        const to = inFrame(held({ ...view, x: (event.clientX - box.x) / box.width * LAND_WIDTH, y: (event.clientY - box.y) / box.height * LAND_HEIGHT }), size);
        miniAim.current = to;
        if (event.type === 'pointerdown') setGlide({ from: view, aim: () => miniAim.current ?? to });
        else if (!glide) setMoved(to);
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
    useLayoutEffect(() => { if (view && size) world.current?.map.look({ x: view.x, y: view.y, scale, ...size }); });
    const toScreen = ({ x, y }: Point): Point => view && size ? { x: (x - view.x) * scale + size.width / 2, y: (y - view.y) * scale + size.height / 2 } : { x: 0, y: 0 };
    const onScreen = ({ x, y }: Point) => !!size && x > 0 && y > 0 && x < size.width && y < size.height;
    const hitAt = (center: Point) => {
        const { x, y } = toScreen(center);
        return { x: x - CELL_WIDTH * scale / 2, y: y - CELL_HEIGHT * scale / 2, width: CELL_WIDTH * scale, height: CELL_HEIGHT * scale };
    };
    const hit = (id: LandId) => hitAt(landCenter(id)), isleCenter = cellCenter(ISLE_CELL);
    const lands = [...shown.map(node => ({ id: node.id as LandId, text: labels.condition(node.condition) })),
        ...keystones.map(mark => ({ id: mark.land as LandId, text: labels.keystoneName(mark.id) }))];
    const isReadable = !!size && !!view && !focusKey && view.zoom >= LABEL_ZOOM;
    const tileTexts = !isReadable ? [] : lands.filter(({ id }) => !ownedSet.has(id) && (nearSet.has(id) || id === selected) && onScreen(toScreen(landCenter(id)))).map(({ id, text }) => {
        const rows = tileLines(text), drop = drops.get(id), { x, y } = landCenter(id), line = Math.min(TILE_FONT, CELL_WIDTH * TILE_ROOM * LABEL_FONT / Math.max(...rows.map(labelWidth)));
        const lift = id === selected ? TILE_LIFT : 0, middle = y + tileTextShift(id, ownedSet) - lift, count = rows.length + (drop === undefined ? 0 : 1);
        return { id, rows, drop, line: line * scale, ...toScreen({ x, y: middle - (count / 2 - .85) * line }) };
    });
    const areas = isReadable || focusKey ? [] : [...new Set(shown.map(node => node.condition))].flatMap(condition => {
        const far = shown.filter(node => node.condition === condition && !ownedSet.has(node.id) && !nearSet.has(node.id) && node.id !== selected && !locked.includes(node.id)).map(node => ({ id: node.id as LandId, ...landCenter(node.id) }));
        return far.length < 2 ? [] : [{ condition, ...toScreen(middlemost(far)) }];
    });
    const badges = effect ? [
        ...hidden.has(effect.boost) ? [] : [{ id: effect.boost, text: effect.gain, kind: 'gain' }],
        ...locks.map(id => ({ id, text: `🔒 ${labels.condition(id)}`, kind: 'lock' })),
    ].map(badge => { const top = familyTop(badge.id); return { ...badge, ...toScreen({ x: top.x, y: top.y - BADGE_ABOVE }), width: labelWidth(badge.text) + 14 }; }) : [];
    const lockView = () => {
        if (!size) return;
        const area = middleOf(shown.filter(node => locks.includes(node.condition)).map(node => node.id));
        setMoved(held({ x: area.x, y: area.y, zoom: Math.min(1, size.width / PIXEL / (area.width + HOME_MARGIN), size.height / PIXEL / (area.height + HOME_MARGIN)) }));
    };
    const popoverPlace = () => {
        if (!popover || !selected || !view || !size) return;
        const at = toScreen(landCenter(selected)), half = CELL_HEIGHT * scale / 2;
        if (!onScreen(at)) return;
        const above = at.y - half - POPOVER.above, below = size.height - at.y - half - POPOVER.below;
        const up = above >= POPOVER.height ? below < POPOVER.height || at.y < toScreen(landCenter('root')).y : above > below;
        const left = clamp(at.x - POPOVER.width / 2, POPOVER.edge, size.width - POPOVER.width - POPOVER.edge);
        return {
            side: up ? 'above' : 'below',
            style: { left, width: POPOVER.width, '--arrow': `${at.x - left}px`, '--room': `${(up ? above : below) - POPOVER.edge}px`, ...up ? { bottom: size.height - above } : { top: size.height - below } } satisfies PopoverStyle,
        };
    };
    const place = popoverPlace();

    return <div className={styles.map} style={{ '--cover': `${cover}px` } as CSSProperties} onPointerDownCapture={() => setGlide(null)}>
        <div ref={bindBox} className={styles.viewport} onPointerDown={onPointerDown} onPointerMove={onPointerMove}
            onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd}>
            <canvas ref={canvas} aria-hidden="true" className={styles.world} />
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
                {isle && <rect role="button" tabIndex={0} data-isle aria-haspopup="dialog" aria-label={isle.label} {...hitAt(isleCenter)} {...press(isle.onOpen)}
                    onFocus={event => { if (event.currentTarget.matches(':focus-visible') && !onScreen(toScreen(isleCenter))) setMoved(held({ ...view, ...isleCenter })); }} />}
                {portals.map(({ land, at }) => <rect key={land} role="button" tabIndex={0} data-portal={land} aria-haspopup="dialog" aria-label={worldGate?.label} {...hitAt(at)} {...press(() => worldGate?.onEnter(land))}
                    onFocus={event => { if (event.currentTarget.matches(':focus-visible') && !onScreen(toScreen(at))) setMoved(held({ ...view, ...at })); }} />)}
                <g aria-hidden="true">
                    {sources.flatMap(landCells).map(cell => <polygon key={cell} className={styles.ring} points={tileCorners(cell, 2).map(toScreen).map(({ x, y }) => `${x},${y}`).join(' ')} />)}
                    {areas.map(area => <text key={area.condition} x={area.x} y={area.y + 5} data-area>{labels.condition(area.condition)}</text>)}
                    {tileTexts.map(({ id, rows, drop, line, x, y }) => <text key={id} data-name={id} data-state="near" style={{ fontSize: line }}>
                        {rows.map((row, index) => <tspan key={row} x={x} y={y + index * line}>{row}</tspan>)}
                        {drop !== undefined && <tspan x={x} y={y + rows.length * line + scale} data-drop={drop ? 'some' : 'none'}>{drop ? `−${drop.toLocaleString()}` : 0}</tspan>}
                    </text>)}
                    {portals.map(({ land, at }) => { const spot = toScreen({ x: at.x, y: at.y - CELL_HEIGHT * .5 }); return <text key={land} x={spot.x} y={spot.y}>{worldGate?.name}</text>; })}
                    {isle && (() => { const at = toScreen({ x: isleCenter.x, y: isleCenter.y + CELL_HEIGHT * 1.16 }); return <text x={at.x} y={at.y} data-area>{isle.name}</text>; })()}
                    {badges.map(badge => <g key={badge.id} data-badge={badge.kind}>
                        <rect x={badge.x - badge.width / 2} y={badge.y - 12} width={badge.width} height={24} />
                        <text x={badge.x} y={badge.y + 5}>{badge.text}</text>
                    </g>)}
                </g>
            </svg>}
            {view && size && <LandFinds userId={userId} owned={nodes} ghosts={ghosts} focus={gear} size={clamp(view.zoom / LABEL_ZOOM, .55, 1)}
                press={action => () => { if (!dragged.current) action(); }}
                place={id => { const at = toScreen(landCenter(id)); return at.x > -40 && at.y > -40 && at.x < size.width + 40 && at.y < size.height + 40 ? at : null; }} />}
        </div>
        <button type="button" className={styles.mini} hidden={!!focusKey || !!size && !!cover && size.height - cover < MINI_ROOM} aria-label={labels.mini} onPointerDown={jump} onPointerMove={jump} onKeyDown={steer}>
            <canvas ref={mini} width={LAND_WIDTH} height={LAND_HEIGHT} />
            {view && size && <i style={{
                left: `${(view.x - size.width / scale / 2) / LAND_WIDTH * 100}%`, top: `${(view.y - size.height / scale / 2) / LAND_HEIGHT * 100}%`,
                width: `${size.width / scale / LAND_WIDTH * 100}%`, height: `${size.height / scale / LAND_HEIGHT * 100}%`,
            }} />}
        </button>
        <div className={styles.actions}>
            {effect && locks.length > 0 && <button type="button" className={`${styles.pixelButton} ${styles.lockChip}`} onClick={lockView}>🔒 {effect.locked(locks.length)}</button>}
            <button type="button" className={`${styles.pixelButton} ${styles.woodKey}`} onClick={() => setMoved(null)}>{labels.mine}</button>
            <button type="button" className={`${styles.pixelButton} ${styles.woodKey}`} onClick={() => {
                if (size) setMoved(held({ x: LAND_WIDTH / 2, y: LAND_HEIGHT / 2, zoom: Math.min(size.width / LAND_WIDTH, size.height / LAND_HEIGHT) / PIXEL }));
            }}>{labels.all}</button>
        </div>
        {news.length > 0 && <div key={news[0].title} role="status" className={`${styles.itemToast} ${styles.panel}`} onAnimationEnd={() => setNews(news.slice(1))}><p><strong>{news[0].title}</strong>{news[0].words}</p></div>}
        {place && !forging && <div className={`${styles.popover} ${styles.panel}`} data-side={place.side} style={place.style}>{popover}</div>}
    </div>;
}

const castleBox = ({ x, y }: Point, scale: number) => ({ x: x - 26 * scale, y: y - 32 * scale, width: 52 * scale, height: 56 * scale });
