import { EMPTY_BUILD, type Build, type ConditionId } from './build';
import { STAR_IDS, STAR_LINKS, type StarNodeId } from './land/grid';

export type { StarNodeId };
export type StarNode = { id: StarNodeId; condition: ConditionId; level: number };
export type StarBuild = ReadonlySet<StarNodeId>;
type GraphNodeId = 'root' | StarNodeId;
type Blocked = ReadonlySet<ConditionId>;

const ROOT = 'root';
const NONE: Blocked = new Set();
const CODE_DIGITS = '0123456789abcdefghijklmnopqrstuv';
const BITS_PER_DIGIT = 5;
const FIRST_MAP_LANDS = 95;
const FIRST_MAP_DIGITS = FIRST_MAP_LANDS / BITS_PER_DIGIT;
const MAP_DIGITS = Math.ceil(STAR_IDS.length / BITS_PER_DIGIT);

export const EMPTY_STAR: StarBuild = new Set();
export const STAR_NODES: readonly StarNode[] = STAR_IDS.map(id => {
    const [condition, level] = id.split('.');
    return { id, condition: condition as ConditionId, level: Number(level) };
});
const nodeById = new Map(STAR_NODES.map(node => [node.id, node]));
const neighbors = new Map<GraphNodeId, GraphNodeId[]>([ROOT, ...STAR_IDS].map(id => [id as GraphNodeId, []]));
for (const [a, b] of STAR_LINKS) {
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

export function nearestStarPath(star: StarBuild, targets: StarBuild, blocked = NONE, allowed?: StarBuild): StarNodeId[] | null {
    if ([...targets].some(id => star.has(id))) return [];
    const previous = new Map<GraphNodeId, GraphNodeId | null>([ROOT, ...star].map(id => [id as GraphNodeId, null]));
    const queue = [...previous.keys()];
    for (const current of queue) {
        if (targets.has(current as StarNodeId)) {
            const path: StarNodeId[] = [];
            for (let step = current; previous.get(step); step = previous.get(step)!) path.unshift(step as StarNodeId);
            return path;
        }
        for (const next of neighbors.get(current)!) {
            if (previous.has(next) || !open(next, blocked) || (allowed && !allowed.has(next))) continue;
            previous.set(next, current);
            queue.push(next);
        }
    }
    return null;
}

export const starPath = (star: StarBuild, target: StarNodeId, blocked = NONE, allowed?: StarBuild) =>
    nearestStarPath(star, new Set([target]), blocked, allowed);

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

function joinStars(star: StarBuild, targets: readonly StarNodeId[], blocked: Blocked, allowed: StarBuild): StarBuild {
    const left = targets.filter(id => !star.has(id));
    const path = left.length ? nearestStarPath(star, new Set(left), blocked, allowed) : null;
    return path ? joinStars(new Set([...star, ...path]), left, blocked, allowed) : star;
}

export function starFromBuild(build: Partial<Build>, { owned = EMPTY_STAR, anchor, detourBlocked = NONE }: { owned?: StarBuild; anchor?: StarNodeId; detourBlocked?: Blocked } = {}): StarBuild {
    const levelOf = ({ condition }: StarNode) => build[condition] ?? 0;
    const targets = [...STAR_NODES.filter(node => node.level === levelOf(node)).map(node => node.id), ...anchor ? [anchor] : []];
    const blocked = new Set([...detourBlocked].filter(condition => !build[condition]));
    const within = STAR_NODES.filter(node => node.level <= levelOf(node));
    const detours = STAR_NODES.filter(node => !levelOf(node));
    return [within, [...within, ...detours], STAR_NODES].reduce<StarBuild>((star, allowed) =>
        joinStars(star, targets, blocked, new Set(allowed.map(node => node.id))), owned);
}

export const sameStarLevels = (star: StarBuild, build: Partial<Build>) => {
    const levels = buildFromStar(star);
    return STAR_NODES.every(({ condition }) => (levels[condition] ?? 0) === (build[condition] ?? 0));
};

export function encodeStar(star: StarBuild): string {
    let code = '';
    for (let start = 0; start < STAR_IDS.length; start += BITS_PER_DIGIT) {
        let digit = 0;
        for (let bit = 0; bit < BITS_PER_DIGIT; bit++) if (star.has(STAR_IDS[start + bit])) digit |= 1 << bit;
        code += CODE_DIGITS[digit];
    }
    return code.slice(0, FIRST_MAP_DIGITS) + code.slice(FIRST_MAP_DIGITS).replace(/0+$/, '');
}

function readStars(code: string, ids: readonly StarNodeId[]): StarBuild | null {
    if (code.length !== Math.ceil(ids.length / BITS_PER_DIGIT)) return null;
    const star = new Set<StarNodeId>();
    for (const [index, char] of [...code].entries()) {
        const digit = CODE_DIGITS.indexOf(char);
        if (digit < 0) return null;
        for (let bit = 0; bit < BITS_PER_DIGIT; bit++) {
            if (!(digit & (1 << bit))) continue;
            const id = ids[index * BITS_PER_DIGIT + bit];
            if (!id) return null;
            star.add(id);
        }
    }
    return star;
}

export function decodeStar(code: string, blocked = NONE): StarBuild | null {
    if (code.length < FIRST_MAP_DIGITS || code.length > FIRST_MAP_DIGITS && code.endsWith('0')) return null;
    const star = readStars(code.padEnd(MAP_DIGITS, '0'), STAR_IDS);
    return star && isConnectedStar(star, blocked) ? star : null;
}

const FIRST_MAP_IDS = STAR_IDS.slice(0, FIRST_MAP_LANDS);
const BRANCHED_MAP_IDS: readonly StarNodeId[] = [...FIRST_MAP_IDS, 'ncav.1', 'ncav.4', 'pbr.4', 'ncav.6', 'ncav.9', 'per.1', 'per.6', 'per.6'];

export function readOldMapBuild(code: string, branched: boolean): Build | null {
    const star = readStars(code, branched ? BRANCHED_MAP_IDS : FIRST_MAP_IDS);
    return star && buildFromStar(star);
}
