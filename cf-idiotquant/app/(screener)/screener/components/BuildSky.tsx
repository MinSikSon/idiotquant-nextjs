import type { ConditionId } from '../build';
import { recipeNodes, type DiscoveryRecipe } from '../discovery';
import { STAR_NODES } from '../starBuild';
import { STAR_GRAPH } from '../starGraph';
import styles from './buildSky.module.css';

type Point = { x: number; y: number };
type Star = Point & { condition: ConditionId; level: number };
type Placement = Point & { width: number; height: number };

const ROOT = { x: 0, y: 0 };
const MARGIN = 28;
const LABEL_MARGIN = 62;
const FONT = 12;
const EDGE_SAMPLES = 25;
const OUTSIDE_PENALTY = 50;

const stars = new Map<string, Star>(STAR_NODES.map(node => [node.id, node]));
const pointOf = (id: string): Point => stars.get(id) ?? ROOT;
const labelWidth = (text: string) => [...text].reduce((sum, char) => sum + (char > '~' ? FONT : 8), 0);

function furthestStars(ids: string[]) {
    const furthest = new Map<ConditionId, string>();
    for (const id of ids) {
        const star = stars.get(id);
        if (star && star.level > (stars.get(furthest.get(star.condition) ?? '')?.level ?? 0)) furthest.set(star.condition, id);
    }
    return furthest;
}

export function BuildSky({ recipe, width, height, dot = 5, state, label, className }: {
    recipe: DiscoveryRecipe;
    width: number;
    height: number;
    dot?: number;
    state?: ReadonlyMap<ConditionId, 'pass' | 'fail'>;
    label?: (id: ConditionId) => string;
    className?: string;
}) {
    const taken = new Set<string>(recipeNodes(recipe));
    const lit = (id: string) => id === 'root' || taken.has(id);
    const points = [ROOT, ...[...taken].map(pointOf)];
    const left = Math.min(...points.map(point => point.x)) - MARGIN;
    const right = Math.max(...points.map(point => point.x)) + (label ? LABEL_MARGIN : MARGIN);
    const top = Math.min(...points.map(point => point.y)) - MARGIN;
    const bottom = Math.max(...points.map(point => point.y)) + MARGIN;
    const unit = Math.max((right - left) / width, (bottom - top) / height);
    const view = { x: (left + right - width * unit) / 2, y: (top + bottom - height * unit) / 2, w: width * unit, h: height * unit };
    const radius = dot * unit;
    const ends = furthestStars([...taken]);
    const route = !label ? [] : STAR_GRAPH.edges.filter(([from, to]) => lit(from) && lit(to)).flatMap(([from, to]) => {
        const start = pointOf(from), end = pointOf(to);
        return Array.from({ length: EDGE_SAMPLES }, (_, index) => {
            const share = index / (EDGE_SAMPLES - 1);
            return { x: start.x + (end.x - start.x) * share, y: start.y + (end.y - start.y) * share };
        });
    });

    const placed: Placement[] = [];
    const placeLabel = (star: Point, text: string) => {
        const box = { width: labelWidth(text) * unit, height: FONT * unit };
        const gap = radius * 2.2, middle = star.y + 4 * unit;
        const cost = ({ x, y }: Point) => {
            const near = (point: Point) => point.x > x - 3 * unit && point.x < x + box.width + 3 * unit && point.y > y - box.height && point.y < y + 4 * unit;
            const outside = x < view.x || x + box.width > view.x + view.w || y - box.height < view.y || y > view.y + view.h;
            const covered = placed.some(other => x < other.x + other.width && x + box.width > other.x && y - box.height < other.y && y > other.y - other.height);
            return route.filter(near).length + (outside || covered ? OUTSIDE_PENALTY : 0);
        };
        const spot = [
            { x: star.x + gap, y: middle },
            { x: star.x - gap - box.width, y: middle },
            { x: star.x - box.width / 2, y: star.y + gap + 11 * unit },
            { x: star.x - box.width / 2, y: star.y - gap },
        ].reduce((best, candidate) => cost(candidate) < cost(best) ? candidate : best);
        placed.push({ ...spot, ...box });
        return spot;
    };

    return <svg className={[styles.sky, className].filter(Boolean).join(' ')} viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} aria-hidden="true">
        {STAR_GRAPH.edges.map(([from, to]) => {
            const start = pointOf(from), end = pointOf(to), on = lit(from) && lit(to);
            return <line key={`${from}-${to}`} x1={start.x} y1={start.y} x2={end.x} y2={end.y} data-on={on} strokeWidth={(on ? 2.2 : .8) * unit} />;
        })}
        {STAR_NODES.map(node => !taken.has(node.id)
            && <circle key={node.id} cx={node.x} cy={node.y} r={radius * .45} data-star="off" strokeWidth={unit} />)}
        <circle r={radius * 1.7} data-star="root" strokeWidth={2 * unit} />
        {[...taken].map(id => {
            const star = stars.get(id)!;
            const end = ends.get(star.condition) === id;
            return <circle key={id} cx={star.x} cy={star.y} r={radius * (end && state ? 1.5 : 1)} strokeWidth={2 * unit}
                data-star={end && state?.get(star.condition) === 'fail' ? 'fail' : 'on'} />;
        })}
        {label && [...ends].map(([condition, id]) => {
            const text = label(condition);
            return <text key={id} {...placeLabel(pointOf(id), text)} fontSize={FONT * unit} strokeWidth={4 * unit}>{text}</text>;
        })}
    </svg>;
}
