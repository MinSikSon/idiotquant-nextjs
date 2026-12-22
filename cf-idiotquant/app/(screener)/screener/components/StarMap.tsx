'use client';

import { useId, useRef, useState, type PointerEvent } from 'react';
import type { ConditionId } from '../build';
import type { KeystoneId } from '../discovery';
import { STAR_GRAPH } from '../starGraph';
import { STAR_NODES, starFrontier, starNode, type StarBuild, type StarNode, type StarNodeId } from '../starBuild';
import styles from './starMap.module.css';

type View = { x: number; y: number; w: number; h: number };
type Point = { x: number; y: number };

const ROOT_RADIUS = 30;
const BIG_RADIUS = 7;
const SMALL_RADIUS = 4;
const FIGURE_RADIUS = 1.8;
const HIT_RADIUS = 19;
const KEYSTONE_SIZE = 11;
const KEYSTONE_READY = 15;
const KEYSTONE_LABEL = 26;
const BADGE_FONT = 15;
const BADGE_GAP = 34;
const TAP_SLOP = 6;
const MARGIN = 70;
const MIN_WIDTH = 160;
const MAX_WIDTH = 1600;
const READABLE_SCALE = 1.18;
const TAPPED_OFFSET = .2;
const MINI_WIDTH = 96;
const MINI_HEIGHT = 76;
const NARROW = '(max-width: 767px)';
const DEFAULT_ASPECT = 1.4;

const position = new Map<string, Point>([...STAR_GRAPH.nodes, ...STAR_GRAPH.figureStars].map(star => [star.id, star]));
const conditionOf = (id: string) => id.split('.')[0] as ConditionId;
const lastLevel = new Map<ConditionId, number>();
for (const node of STAR_NODES) lastLevel.set(node.condition, Math.max(lastLevel.get(node.condition) ?? 0, node.level));
const single = (node: StarNode) => lastLevel.get(node.condition) === 1;
const parents = new Map<string, Point>();
for (const [a, b] of STAR_GRAPH.edges) if (!parents.has(b)) parents.set(b, position.get(a)!);
const centers = new Map<ConditionId, Point>([...lastLevel.keys()].map(condition => {
    const stars = STAR_NODES.filter(node => node.condition === condition);
    return [condition, { x: stars.reduce((sum, node) => sum + node.x, 0) / stars.length, y: stars.reduce((sum, node) => sum + node.y, 0) / stars.length }];
}));

const starsOf = (condition: ConditionId): Point[] => [...STAR_NODES.filter(node => node.condition === condition),
    ...STAR_GRAPH.figureStars.filter(star => star.condition === condition)];

function hull(points: Point[]) {
    const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
    const turn = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
    const half = (list: Point[]) => list.reduce<Point[]>((chain, point) => {
        while (chain.length >= 2 && turn(chain[chain.length - 2], chain[chain.length - 1], point) <= 0) chain.pop();
        return [...chain, point];
    }, []);
    const lower = half(sorted), upper = half([...sorted].reverse());
    const outline = sorted.length < 3 ? sorted : [...lower.slice(0, -1), ...upper.slice(0, -1)];
    return `M${outline.map(point => `${point.x} ${point.y}`).join('L')}Z`;
}

const textWidth = (text: string) => [...text].reduce((sum, char) => sum + (char.charCodeAt(0) < 0x2000 ? .6 : 1), 0) * BADGE_FONT;

function Badge({ x, y, text, kind }: Point & { text: string; kind: 'gain' | 'lock' }) {
    const width = textWidth(text) + 24;
    return <g className={styles.badge} data-kind={kind}>
        <rect x={x - width / 2} y={y - 13} width={width} height={26} rx={13} />
        <text x={x} y={y + 5} textAnchor="middle">{text}</text>
    </g>;
}

const BADGE_HEIGHT = 30;

function spread(badges: (Point & { id: ConditionId; text: string })[]) {
    const placed: (Point & { id: ConditionId; text: string; width: number })[] = [];
    for (const badge of [...badges].sort((a, b) => b.y - a.y)) {
        const width = textWidth(badge.text) + 24;
        let y = badge.y;
        while (placed.some(other => Math.abs(other.x - badge.x) < (other.width + width) / 2 && Math.abs(other.y - y) < BADGE_HEIGHT)) y -= BADGE_HEIGHT;
        placed.push({ ...badge, y, width });
    }
    return placed;
}

export type KeystoneEffect = { boost: ConditionId; locks: readonly ConditionId[]; gain: string; locked: (count: number) => string };

function fit(points: Point[], aspect: number, margin = MARGIN): View {
    const xs = points.map(point => point.x), ys = points.map(point => point.y);
    let w = Math.max(...xs) - Math.min(...xs) + margin * 2, h = Math.max(...ys) - Math.min(...ys) + margin * 2;
    if (w / h < aspect) w = h * aspect; else h = w / aspect;
    return { x: (Math.max(...xs) + Math.min(...xs)) / 2 - w / 2, y: (Math.max(...ys) + Math.min(...ys)) / 2 - h / 2, w, h };
}

export type StarMapLabels = {
    map: string;
    root: string;
    mine: string;
    all: string;
    name: (condition: ConditionId) => string;
    level: (node: StarNode) => string;
    node: (node: StarNode, state: 'on' | 'blocked' | { cost: number }) => string;
    keystoneName: (id: KeystoneId) => string;
    keystone: (id: KeystoneId, state: 'on' | 'blocked' | { cost: number }) => string;
};

export type KeystoneMark = { state: 'on' | 'ready' | 'off' | 'blocked'; cost: number | null };

const diamond = (x: number, y: number, size: number) => `${x},${y - size * Math.SQRT2} ${x + size * Math.SQRT2},${y} ${x},${y + size * Math.SQRT2} ${x - size * Math.SQRT2},${y}`;

export function StarMap({ nodes, blocked, hidden, cost, onTap, keystone, onKeystoneTap, effect, labels, selected, preview = [], strategyLabel }: {
    nodes: StarBuild;
    selected?: StarNodeId | null;
    preview?: readonly StarNodeId[];
    strategyLabel?: (id: StarNodeId) => string | undefined;
    blocked: ReadonlySet<ConditionId>;
    hidden: ReadonlySet<ConditionId>;
    cost: (id: StarNodeId) => number | null;
    onTap: (node: StarNode) => void;
    keystone: (id: KeystoneId) => KeystoneMark;
    onKeystoneTap: (id: KeystoneId) => void;
    effect?: KeystoneEffect;
    labels: StarMapLabels;
}) {
    const shown = STAR_NODES.filter(node => !hidden.has(node.condition));
    const keystones = STAR_GRAPH.keystones.filter(mark => !hidden.has(starNode(mark.anchor).condition))
        .map(mark => ({ ...mark, id: mark.id as KeystoneId, ...keystone(mark.id) }));
    const shownIds = new Set<string>(['root', ...shown.map(node => node.id)]);
    const edges = STAR_GRAPH.edges.filter(([a, b]) => shownIds.has(a) && shownIds.has(b));
    const figureStars = STAR_GRAPH.figureStars.filter(star => !hidden.has(conditionOf(star.id)));
    const figureLines = STAR_GRAPH.figureLines.filter(([a, b]) => !hidden.has(conditionOf(a)) && !hidden.has(conditionOf(b)));
    const frontier = starFrontier(nodes, blocked);
    const previewSet = new Set<string>(preview);
    const taken = (id: string) => id === 'root' || nodes.has(id as StarNodeId);
    const hatch = useId();
    const takenMark = keystones.find(mark => mark.state === 'on');
    const gainStars = effect && !hidden.has(effect.boost) ? starsOf(effect.boost) : [];
    const lockAreas = (effect?.locks ?? []).filter(id => id !== effect?.boost && !hidden.has(id)).map(id => ({ id, stars: starsOf(id) }));
    const lockedConditions = new Set(lockAreas.map(area => area.id));
    const top = (stars: Point[]) => ({ x: stars.reduce((sum, star) => sum + star.x, 0) / stars.length, y: Math.min(...stars.map(star => star.y)) - BADGE_GAP });
    const middle = (stars: Point[]) => ({ x: stars.reduce((sum, star) => sum + star.x, 0) / stars.length, y: stars.reduce((sum, star) => sum + star.y, 0) / stars.length });

    const box = useRef<HTMLDivElement | null>(null);
    const [view, setView] = useState<View | null>(null);
    const aspectOf = () => box.current ? box.current.clientWidth / Math.max(1, box.current.clientHeight) : DEFAULT_ASPECT;
    const allView = () => fit([...shown, ...figureStars], aspectOf(), 110);
    const lockView = () => fit(lockAreas.flatMap(area => area.stars), aspectOf(), 110);
    const mineView = () => fit([{ x: 0, y: 0 }, ...[...nodes].map(id => position.get(id)!)], aspectOf(), 110);
    const narrow = () => window.matchMedia(NARROW).matches;
    const readableView = (center: Point = { x: 0, y: 0 }): View => {
        const w = (box.current?.clientWidth ?? MAX_WIDTH) / READABLE_SCALE, h = w / aspectOf();
        return { x: center.x - w / 2, y: center.y - h / 2, w, h };
    };
    const bindBox = (node: HTMLDivElement | null) => {
        box.current = node;
        if (node && !view) setView(narrow() ? readableView() : allView());
    };
    const current = view ?? fit([...shown, ...figureStars], DEFAULT_ASPECT, 110);

    const pointers = useRef(new Map<number, Point>());
    const gesture = useRef<{ start: Point; moved: boolean; distance: number } | null>(null);
    const toUnits = (pixels: number) => pixels * current.w / Math.max(1, box.current?.clientWidth ?? 1);
    const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
        const start = { x: event.clientX, y: event.clientY };
        pointers.current.set(event.pointerId, start);
        const [a, b] = [...pointers.current.values()];
        gesture.current = { start, moved: pointers.current.size > 1, distance: b ? Math.hypot(a.x - b.x, a.y - b.y) : 0 };
    };
    const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
        const previous = pointers.current.get(event.pointerId);
        if (!previous || !gesture.current) return;
        const next = { x: event.clientX, y: event.clientY };
        if (pointers.current.size > 1) {
            pointers.current.set(event.pointerId, next);
            const [a, b] = [...pointers.current.values()];
            const distance = Math.hypot(a.x - b.x, a.y - b.y);
            if (!gesture.current.distance || !distance) return;
            const w = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, current.w * gesture.current.distance / distance));
            const h = w * current.h / current.w;
            gesture.current = { ...gesture.current, moved: true, distance };
            setView({ x: current.x + (current.w - w) / 2, y: current.y + (current.h - h) / 2, w, h });
            return;
        }
        const { start } = gesture.current;
        if (!gesture.current.moved && Math.hypot(next.x - start.x, next.y - start.y) < TAP_SLOP) return;
        if (!gesture.current.moved) event.currentTarget.setPointerCapture(event.pointerId);
        gesture.current.moved = true;
        pointers.current.set(event.pointerId, next);
        setView({ ...current, x: current.x - toUnits(next.x - previous.x), y: current.y - toUnits(next.y - previous.y) });
    };
    const onPointerEnd = (event: PointerEvent<HTMLDivElement>) => {
        pointers.current.delete(event.pointerId);
        if (!pointers.current.size) setTimeout(() => { if (!pointers.current.size) gesture.current = null; });
    };
    const showAboveSheet = ({ x, y }: Point) => {
        if (!narrow()) return;
        const readable = readableView();
        const { w, h } = current.w > readable.w ? readable : current;
        setView({ x: x - w / 2, y: y - h / 2 + h * TAPPED_OFFSET, w, h });
    };
    const tap = (node: StarNode) => { if (!gesture.current?.moved) { showAboveSheet(node); onTap(node); } };
    const tapKeystone = (mark: Point & { id: KeystoneId }) => { if (!gesture.current?.moved) { showAboveSheet(mark); onKeystoneTap(mark.id); } };
    const whole = fit([...shown, ...figureStars], MINI_WIDTH / MINI_HEIGHT, 40);
    const zoomedOut = current.w > whole.w / 2;

    return <div className={styles.map}>
        <div ref={bindBox} className={styles.viewport} onPointerDown={onPointerDown} onPointerMove={onPointerMove}
            onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd}>
            <svg role="group" aria-label={labels.map} viewBox={`${current.x} ${current.y} ${current.w} ${current.h}`} className={styles.svg}>
                {effect && <g aria-hidden="true">
                    <defs>
                        <pattern id={hatch} width={7} height={7} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                            <rect width={7} height={7} className={styles.hatchFill} />
                            <line x1={0} y1={0} x2={0} y2={7} className={styles.hatchLine} />
                        </pattern>
                    </defs>
                    {lockAreas.map(({ id, stars }) => <path key={id} d={hull(stars)} className={styles.lockArea} fill={`url(#${hatch})`} stroke={`url(#${hatch})`} />)}
                    {gainStars.length > 0 && <path d={hull(gainStars)} className={styles.gainArea} />}
                    {takenMark && gainStars.length > 0 && <line x1={takenMark.x} y1={takenMark.y} x2={middle(gainStars).x} y2={middle(gainStars).y} className={styles.gainLink} />}
                </g>}
                <g aria-hidden="true">
                    {figureLines.map(([a, b]) => {
                        const from = position.get(a)!, to = position.get(b)!;
                        return <line key={`${a}-${b}`} x1={from.x} y1={from.y} x2={to.x} y2={to.y} data-edge="figure" />;
                    })}
                    {figureStars.map(star => <circle key={star.id} cx={star.x} cy={star.y} r={FIGURE_RADIUS} className={styles.figureStar} />)}
                    {edges.map(([a, b]) => {
                        const from = position.get(a)!, to = position.get(b)!;
                        const planned = (previewSet.has(a) && (previewSet.has(b) || taken(b))) || (previewSet.has(b) && taken(a));
                        const state = taken(a) && taken(b) ? 'on' : planned ? 'preview' : taken(a) || taken(b) ? 'near' : 'off';
                        return <line key={`${a}-${b}`} x1={from.x} y1={from.y} x2={to.x} y2={to.y} data-edge={state} />;
                    })}
                    {keystones.map(mark => {
                        const from = position.get(mark.anchor)!;
                        const state = mark.state === 'on' ? 'on' : taken(mark.anchor) ? 'near' : 'off';
                        return <line key={mark.id} x1={from.x} y1={from.y} x2={mark.x} y2={mark.y} data-edge={state} />;
                    })}
                    <circle r={ROOT_RADIUS} className={styles.root} />
                    <circle r={ROOT_RADIUS - 5} className={styles.rootInner} />
                    <text y={4} textAnchor="middle" className={styles.rootLabel}>{labels.root}</text>
                </g>
                {shown.map(node => {
                    const strategy = strategyLabel?.(node.id);
                    const big = single(node) || Boolean(strategy);
                    const radius = big ? BIG_RADIUS : SMALL_RADIUS;
                    const isOn = nodes.has(node.id);
                    const isBlocked = blocked.has(node.condition);
                    const price = isOn || isBlocked ? null : cost(node.id);
                    const state = isOn ? 'on' : isBlocked ? 'blocked' : frontier.has(node.id) ? 'ready' : 'off';
                    const outward = Math.atan2(node.y, node.x);
                    const side = Math.cos(outward + Math.PI / 2) >= 0 ? 1 : -1;
                    const parent = parents.get(node.id)!;
                    const facing = Math.sign(node.x - parent.x || node.x || 1);
                    const label = big ? { x: node.x + facing * (radius + 4), y: node.y + 4, anchor: facing < 0 ? 'end' : 'start' }
                        : { x: node.x + side * -Math.sin(outward) * 9, y: node.y + side * Math.cos(outward) * 9 + 3, anchor: side * -Math.sin(outward) >= 0 ? 'start' : 'end' };
                    const showLevel = !big && (node.level % 2 === 1 || state !== 'off');
                    const end = !big && node.level === lastLevel.get(node.condition);
                    const center = centers.get(node.condition)!;
                    const locked = lockedConditions.has(node.condition);
                    const away = Math.atan2(node.y - center.y, node.x - center.x);
                    return <g key={node.id} role="button" tabIndex={isBlocked ? -1 : 0} data-node={state} data-size={big ? 'big' : 'small'} data-preview={previewSet.has(node.id) || undefined} data-locked={locked || undefined} data-selected={selected === node.id || undefined}
                        aria-label={labels.node(node, isOn ? 'on' : isBlocked || price === null ? 'blocked' : { cost: price })}
                        aria-disabled={isBlocked || undefined} className={styles.node}
                        onClick={() => tap(node)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onTap(node); } }}>
                        <circle cx={node.x} cy={node.y} r={HIT_RADIUS} className={styles.hit} />
                        {(state === 'ready' || selected === node.id || strategy) && <circle cx={node.x} cy={node.y} r={radius + 3.5} className={styles.ready} />}
                        <circle cx={node.x} cy={node.y} r={radius} className={styles.star} />
                        {locked && <path d={`M${node.x - radius * .6} ${node.y - radius * .6}L${node.x + radius * .6} ${node.y + radius * .6}M${node.x + radius * .6} ${node.y - radius * .6}L${node.x - radius * .6} ${node.y + radius * .6}`} className={styles.lockMark} />}
                        {big && !locked && <text x={label.x} y={label.y} textAnchor={label.anchor} className={styles.name}>{strategy ? `${strategy} · ${labels.level(node)}` : labels.name(node.condition)}</text>}
                        {showLevel && <text x={label.x} y={label.y} textAnchor={label.anchor} className={styles.level}>{labels.level(node)}</text>}
                        {end && !locked && <text x={node.x + Math.cos(away) * 14} y={node.y + Math.sin(away) * 14 + 4}
                            textAnchor={Math.cos(away) > 0.3 ? 'start' : Math.cos(away) < -0.3 ? 'end' : 'middle'} className={styles.name}>{labels.name(node.condition)}</text>}
                    </g>;
                })}
                {keystones.map(mark => {
                    const anchor = position.get(mark.anchor)!;
                    const angle = Math.atan2(mark.y - anchor.y, mark.x - anchor.x);
                    const isBlocked = mark.state === 'blocked';
                    return <g key={mark.id} role="button" tabIndex={isBlocked ? -1 : 0} data-keystone={mark.state}
                        aria-label={labels.keystone(mark.id, mark.state === 'on' ? 'on' : isBlocked || mark.cost === null ? 'blocked' : { cost: mark.cost })}
                        aria-disabled={isBlocked || undefined} aria-haspopup="dialog" className={styles.node}
                        onClick={() => tapKeystone(mark)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onKeystoneTap(mark.id); } }}>
                        <circle cx={mark.x} cy={mark.y} r={HIT_RADIUS + 4} className={styles.hit} />
                        {mark.state === 'ready' && <polygon points={diamond(mark.x, mark.y, KEYSTONE_READY)} className={styles.ready} />}
                        <polygon points={diamond(mark.x, mark.y, KEYSTONE_SIZE)} className={styles.keystone} />
                        <text x={mark.x + Math.cos(angle) * KEYSTONE_LABEL} y={mark.y + Math.sin(angle) * KEYSTONE_LABEL + 4}
                            textAnchor={Math.cos(angle) > 0.3 ? 'start' : Math.cos(angle) < -0.3 ? 'end' : 'middle'} className={styles.name}>{labels.keystoneName(mark.id)}</text>
                    </g>;
                })}
                {effect && <g aria-hidden="true">
                    {gainStars.length > 0 && <Badge {...top(gainStars)} text={effect.gain} kind="gain" />}
                    {spread(lockAreas.map(({ id, stars }) => ({ id, ...top(stars), text: `🔒 ${labels.name(id)}` }))).map(badge => <Badge key={badge.id} x={badge.x} y={badge.y} text={badge.text} kind="lock" />)}
                </g>}
            </svg>
        </div>
        <button type="button" className={styles.mini} aria-label={zoomedOut ? labels.mine : labels.all} onClick={() => setView(zoomedOut ? readableView() : allView())}>
            <svg aria-hidden="true" viewBox={`${whole.x} ${whole.y} ${whole.w} ${whole.h}`}>
                {figureLines.map(([a, b]) => <line key={`${a}-${b}`} x1={position.get(a)!.x} y1={position.get(a)!.y} x2={position.get(b)!.x} y2={position.get(b)!.y} />)}
                {edges.map(([a, b]) => <line key={`${a}-${b}`} data-on={taken(a) && taken(b)} x1={position.get(a)!.x} y1={position.get(a)!.y} x2={position.get(b)!.x} y2={position.get(b)!.y} />)}
                <rect x={current.x} y={current.y} width={current.w} height={current.h} rx={24} />
            </svg>
        </button>
        <div className={styles.actions}>
            {effect && lockAreas.length > 0 && <button type="button" className={`service-button min-h-11 px-3 text-sm font-semibold ${styles.lockChip}`} onClick={() => setView(lockView())}>
                🔒 {effect.locked(lockAreas.length)}
            </button>}
            <button type="button" className="service-button min-h-11 px-4 text-sm font-semibold" onClick={() => setView(mineView())}>{labels.mine}</button>
            <button type="button" className="service-button min-h-11 px-4 text-sm font-semibold" onClick={() => setView(allView())}>{labels.all}</button>
        </div>
    </div>;
}
