import type { CollectionRequirement } from '../discovery';
import { isRouteStar, starPath, EMPTY_STAR } from '../starBuild';
import { STAR_GRAPH } from '../starGraph';
import styles from '../screener.module.css';

type Point = { x: number; y: number };
type Requirement = CollectionRequirement;

const positions = new Map<string, Point>([...STAR_GRAPH.nodes, ...STAR_GRAPH.figureStars].map(star => [star.id, star]));
const skillStars = new Set<string>(STAR_GRAPH.nodes.map(node => node.id));
const parents = new Map<string, string>();
for (const [from, to] of STAR_GRAPH.edges) if (!parents.has(to)) parents.set(to, from);
const conditionOf = (id: string) => id.split('.')[0];
const levelOf = (id: string) => Number(id.split('.')[1]);

export const CONSTELLATION_CONDITIONS = new Set<string>(STAR_GRAPH.figureStars.map(star => star.condition));

export function StrategySky({ requirements, width, height, dot }: { requirements: Requirement[]; width: number; height: number; dot: number }) {
    const required = new Map<string, number>(requirements.map(({ id, level }) => [id, level]));
    const explicitRoute = requirements.some(({ node }) => node && isRouteStar(node));
    const route = new Set<string>(['root']);
    if (explicitRoute) for (const { node } of requirements) if (node) {
        for (const step of starPath(EMPTY_STAR, node) ?? []) route.add(step);
    }
    const lit = (id: string) => explicitRoute ? route.has(id) : id === 'root' || (required.get(conditionOf(id)) ?? 0) >= levelOf(id);
    const stars = explicitRoute ? route : new Set<string>([
        ...STAR_GRAPH.nodes.filter(node => required.has(node.condition) && /^\w+\.\d+$/.test(node.id)).map(node => node.id),
        ...STAR_GRAPH.figureStars.filter(star => required.has(star.condition)).map(star => star.id),
    ]);
    const lines: [string, string, boolean][] = [];
    for (const [from, to] of STAR_GRAPH.edges)
        if (stars.has(from) && stars.has(to) && (explicitRoute || conditionOf(from) === conditionOf(to))) lines.push([from, to, lit(from) && lit(to)]);
    if (!explicitRoute) for (const [from, to] of STAR_GRAPH.figureLines) if (stars.has(from) && stars.has(to)) lines.push([from, to, false]);
    if (!explicitRoute) for (const condition of required.keys()) {
        for (let id = `${condition}.1`; parents.has(id);) {
            const parent = parents.get(id)!;
            lines.push([parent, id, lit(parent) && lit(id)]);
            if (stars.has(parent)) break;
            stars.add(parent);
            id = parent;
        }
    }
    const point = (id: string) => id === 'root' ? { x: 0, y: 0 } : positions.get(id)!;
    const points = [...stars].map(point);
    const left = Math.min(...points.map(p => p.x)), top = Math.min(...points.map(p => p.y));
    const spanX = Math.max(...points.map(p => p.x)) - left || 1, spanY = Math.max(...points.map(p => p.y)) - top || 1;
    const pad = dot * 2;
    const scale = Math.min((width - pad * 2) / spanX, (height - pad * 2) / spanY);
    const place = (id: string) => {
        const p = point(id);
        return [(width - spanX * scale) / 2 + (p.x - left) * scale, (height - spanY * scale) / 2 + (p.y - top) * scale];
    };
    return <svg className={styles.strategySky} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
        {lines.sort((a, b) => Number(a[2]) - Number(b[2])).map(([from, to, on]) => {
            const [x1, y1] = place(from), [x2, y2] = place(to);
            return <line key={`${from}-${to}`} x1={x1} y1={y1} x2={x2} y2={y2} data-on={on} strokeWidth={dot * (on ? .55 : .25)} />;
        })}
        {[...stars].map(id => {
            const [cx, cy] = place(id);
            return id === 'root'
                ? <circle key={id} cx={cx} cy={cy} r={dot * 1.5} data-star="root" strokeWidth={dot * .4} />
                : <circle key={id} cx={cx} cy={cy} r={!skillStars.has(id) ? dot * .4 : lit(id) ? dot : dot * .55} data-on={lit(id)} />;
        })}
    </svg>;
}
