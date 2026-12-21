import { EMPTY_BUILD, type Build, type ConditionId } from './build';
import { STAR_GRAPH } from './starGraph';
import { ROUTE_STARS } from './starRoutes';

type GraphNodeId = (typeof STAR_GRAPH.nodes)[number]['id'];
export type StarNodeId = Exclude<GraphNodeId, 'root'>;
export type StarNode = { id: StarNodeId; condition: ConditionId; level: number; x: number; y: number };
export type StarBuild = ReadonlySet<StarNodeId>;
type Blocked = ReadonlySet<ConditionId>;

const ROOT = 'root';
const NONE: Blocked = new Set();
const CODE_DIGITS = '0123456789abcdefghijklmnopqrstuv';
const BITS_PER_DIGIT = 5;

export const EMPTY_STAR: StarBuild = new Set();
export const STAR_NODES = STAR_GRAPH.nodes.filter(node => node.id !== ROOT) as readonly StarNode[];
const legacyNodes = STAR_NODES.filter(node => /^\w+\.\d+$/.test(node.id));
const routeIds = new Set<string>(ROUTE_STARS.map(node => node.id));
export const isRouteStar = (id: StarNodeId) => routeIds.has(id);
export const hasRouteStars = (star: StarBuild) => [...star].some(isRouteStar);
const nodeById = new Map(STAR_NODES.map(node => [node.id, node]));
const neighbors = new Map<GraphNodeId, GraphNodeId[]>(STAR_GRAPH.nodes.map(node => [node.id, []]));
for (const [a, b] of STAR_GRAPH.edges) {
    neighbors.get(a)!.push(b);
    neighbors.get(b)!.push(a);
}

export const starNode = (id: StarNodeId) => nodeById.get(id)!;
export const starNodeId = (condition: ConditionId, level: number) =>
    nodeById.has(`${condition}.${level}` as StarNodeId) ? `${condition}.${level}` as StarNodeId : null;
const open = (id: GraphNodeId, blocked: Blocked): id is StarNodeId => id !== ROOT && !blocked.has(starNode(id as StarNodeId).condition);

export function starFrontier(star: StarBuild, blocked = NONE): Set<StarNodeId> {
    const frontier = new Set<StarNodeId>();
    for (const from of [ROOT, ...star] as GraphNodeId[]) {
        for (const next of neighbors.get(from)!) if (open(next, blocked) && !star.has(next)) frontier.add(next);
    }
    return frontier;
}

export function starPath(star: StarBuild, target: StarNodeId, blocked = NONE, allowed?: StarBuild): StarNodeId[] | null {
    if (star.has(target)) return [];
    if (!open(target, blocked) || (allowed && !allowed.has(target))) return null;
    const previous = new Map<GraphNodeId, GraphNodeId | null>([ROOT, ...star].map(id => [id as GraphNodeId, null]));
    const queue: GraphNodeId[] = [ROOT, ...star];
    while (queue.length) {
        const current = queue.shift()!;
        if (current === target) break;
        for (const next of neighbors.get(current)!) {
            if (previous.has(next) || !open(next, blocked) || (allowed && !allowed.has(next))) continue;
            previous.set(next, current);
            queue.push(next);
        }
    }
    if (!previous.has(target)) return null;
    const path: StarNodeId[] = [];
    for (let current: GraphNodeId | null = target; current && previous.get(current) !== null; current = previous.get(current)!) path.unshift(current as StarNodeId);
    return path;
}

export function allocateStar(star: StarBuild, target: StarNodeId, budget: number, blocked = NONE): StarBuild {
    const path = starPath(star, target, blocked);
    if (!path || star.size + path.length > budget) return star;
    return new Set([...star, ...path]);
}

export function isConnectedStar(star: StarBuild, blocked = NONE) {
    if ([...star].some(id => !nodeById.has(id) || !open(id, blocked))) return false;
    const seen = new Set<GraphNodeId>([ROOT]);
    const queue: GraphNodeId[] = [ROOT];
    while (queue.length) {
        for (const next of neighbors.get(queue.shift()!)!) {
            if (seen.has(next) || !star.has(next as StarNodeId)) continue;
            seen.add(next);
            queue.push(next);
        }
    }
    return seen.size === star.size + 1;
}

export function buildFromStar(star: StarBuild): Build {
    const build: Build = { ...EMPTY_BUILD };
    for (const { condition } of STAR_NODES) build[condition] = 0;
    for (const id of star) {
        const { condition, level } = starNode(id);
        build[condition] = Math.max(build[condition] ?? 0, level);
    }
    return build;
}

export function starFromBuild(build: Partial<Build>): StarBuild {
    return new Set(legacyNodes.filter(node => node.level <= (build[node.condition] ?? 0)).map(node => node.id));
}

export const sameStarLevels = (star: StarBuild, build: Partial<Build>) => {
    const levels = buildFromStar(star);
    return STAR_NODES.every(({ condition }) => (levels[condition] ?? 0) === (build[condition] ?? 0));
};

export function encodeStar(star: StarBuild, legacy = false): string {
    const nodes = legacy ? legacyNodes : STAR_NODES;
    let code = '';
    for (let start = 0; start < nodes.length; start += BITS_PER_DIGIT) {
        let digit = 0;
        for (let bit = 0; bit < BITS_PER_DIGIT; bit++) {
            const node = nodes[start + bit];
            if (node && star.has(node.id)) digit |= 1 << bit;
        }
        code += CODE_DIGITS[digit];
    }
    return code;
}

export function decodeStar(code: string, blocked = NONE, legacy = false): StarBuild | null {
    const nodes = legacy ? legacyNodes : STAR_NODES;
    if (code.length !== Math.ceil(nodes.length / BITS_PER_DIGIT)) return null;
    const star = new Set<StarNodeId>();
    for (const [index, char] of [...code].entries()) {
        const digit = CODE_DIGITS.indexOf(char);
        if (digit < 0) return null;
        for (let bit = 0; bit < BITS_PER_DIGIT; bit++) {
            if (!(digit & (1 << bit))) continue;
            const node = nodes[index * BITS_PER_DIGIT + bit];
            if (!node) return null;
            star.add(node.id);
        }
    }
    return isConnectedStar(star, blocked) ? star : null;
}
