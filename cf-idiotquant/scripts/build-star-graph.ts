import { writeFileSync } from 'node:fs';
import { KEYSTONES, KEYSTONE_IDS, PROGRESSION_SKILLS } from '../app/(screener)/screener/discovery';

type Point = { x: number; y: number };
type Node = Point & { id: string; condition: string; level: number };

const ANGLES: Record<string, number> = {
    mktcap: 350, liquid: 18, w52: 45, clean: 80, outlier: 95, holding: 115, preferred: 135, adr: 152, china: 162,
    ncav: 183, pbr: 207, graham: 226, per: 243, profit: 285, roe: 292, cash: 314, tax: 327,
};
const ROOT_RADIUS = 85;
const STEP = 34;
const DENSE_STEP = 28;
const SINGLE_GAP = 60;
const MAX_LINK = 112;
const LINK_REACH = 95;
const MAX_DEGREE = 4;
const MIN_LOOP = 6;
const KEYSTONE_RADII = [40, 48, 56];
const KEYSTONE_ANGLES = Array.from({ length: 24 }, (_, index) => index * 15);
const KEYSTONE_CLEARANCE = 24;
const KEYSTONE_EDGE_CLEARANCE = 16;
const KEYSTONE_LABEL_GAP = 26;
const KEYSTONE_LABEL_WIDTH = 72;
const KEYSTONE_LABEL_HEIGHT = 14;
const LABEL_CLEARANCE = 7;

const rad = (degrees: number) => degrees * Math.PI / 180;
const round = (value: number) => Math.round(value * 10) / 10;
const polar = (angle: number, radius: number): Point => ({ x: round(radius * Math.cos(rad(angle))), y: round(radius * Math.sin(rad(angle))) });
const radiusOf = ({ x, y }: Point) => Math.hypot(x, y);
const seedOf = (id: string) => [...id].reduce((sum, char) => sum + char.charCodeAt(0), 0) / 10;

const nodes: Node[] = [{ id: 'root', condition: 'root', level: 0, x: 0, y: 0 }];
const byId = new Map(nodes.map(node => [node.id, node]));
const edges: [string, string][] = [];
const nodeId = (condition: string, level: number) => `${condition}.${level}`;

const pending = [...PROGRESSION_SKILLS];
while (pending.length) {
    const index = pending.findIndex(skill => !skill.requires || byId.has(nodeId(skill.requires.id, skill.requires.level)));
    const [skill] = pending.splice(index, 1);
    const parent = skill.requires ? byId.get(nodeId(skill.requires.id, skill.requires.level))! : byId.get('root')!;
    const count = skill.levels('KR').length;
    const angle = ANGLES[skill.id];
    const step = count > 12 ? DENSE_STEP : STEP;
    const start = parent.id === 'root' ? ROOT_RADIUS : radiusOf(parent) + (count === 1 ? SINGLE_GAP : step);
    const seed = seedOf(skill.id);
    let previous = parent.id;
    for (let level = 1; level <= count; level++) {
        const i = level - 1;
        const wobble = count === 1 ? 0 : 5.5 * Math.sin(i * 1.9 + seed);
        const breathe = count === 1 ? 0 : 7 * Math.sin(i * 2.7 + seed);
        const node = { id: nodeId(skill.id, level), condition: skill.id, level, ...polar(angle + wobble, start + i * step + breathe) };
        nodes.push(node);
        byId.set(node.id, node);
        edges.push([previous, node.id]);
        previous = node.id;
    }
}

const distance = (a: string, b: string) => Math.hypot(byId.get(a)!.x - byId.get(b)!.x, byId.get(a)!.y - byId.get(b)!.y);
const orientation = (p: Point, q: Point, r: Point) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
function crosses([a, b]: [string, string], [c, d]: [string, string]) {
    if (a === c || a === d || b === c || b === d) return false;
    const [p, q, r, s] = [a, b, c, d].map(id => byId.get(id)!);
    return orientation(p, q, r) !== orientation(p, q, s) && orientation(r, s, p) !== orientation(r, s, q);
}
function passesNode([a, b]: [string, string]) {
    const p = byId.get(a)!, q = byId.get(b)!;
    const dx = q.x - p.x, dy = q.y - p.y;
    return nodes.some(node => {
        if (node.id === a || node.id === b) return false;
        const t = ((node.x - p.x) * dx + (node.y - p.y) * dy) / (dx * dx + dy * dy);
        if (t <= 0 || t >= 1) return false;
        return Math.hypot(p.x + t * dx - node.x, p.y + t * dy - node.y) < (node.id === 'root' ? 50 : 9);
    });
}
function hops(from: string, to: string) {
    const depth = new Map([[from, 0]]);
    const queue = [from];
    while (queue.length) {
        const current = queue.shift()!;
        if (current === to) return depth.get(current)!;
        for (const [a, b] of edges) {
            const next = a === current ? b : b === current ? a : null;
            if (next && !depth.has(next)) {
                depth.set(next, depth.get(current)! + 1);
                queue.push(next);
            }
        }
    }
    return Infinity;
}

const degree = (id: string) => edges.filter(edge => edge.includes(id)).length;
const candidates: [string, string][] = [];
for (const a of nodes) for (const b of nodes) {
    if (a.id < b.id && a.id !== 'root' && b.id !== 'root' && a.condition !== b.condition && distance(a.id, b.id) < LINK_REACH) candidates.push([a.id, b.id]);
}
candidates.sort((x, y) => distance(...x) - distance(...y));
for (const link of candidates) {
    if (distance(...link) > MAX_LINK || degree(link[0]) >= MAX_DEGREE || degree(link[1]) >= MAX_DEGREE) continue;
    if (edges.some(edge => crosses(link, edge)) || passesNode(link) || hops(...link) < MIN_LOOP) continue;
    edges.push(link);
}

function segmentsCross(p: Point, q: Point, r: Point, s: Point) {
    return orientation(p, q, r) !== orientation(p, q, s) && orientation(r, s, p) !== orientation(r, s, q);
}
function segmentDistance(point: Point, p: Point, q: Point) {
    const dx = q.x - p.x, dy = q.y - p.y;
    const t = Math.max(0, Math.min(1, ((point.x - p.x) * dx + (point.y - p.y) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(p.x + t * dx - point.x, p.y + t * dy - point.y);
}

function labelSamples(anchor: Point, point: Point) {
    const angle = Math.atan2(point.y - anchor.y, point.x - anchor.x);
    const x = point.x + Math.cos(angle) * KEYSTONE_LABEL_GAP, y = point.y + Math.sin(angle) * KEYSTONE_LABEL_GAP;
    const left = Math.cos(angle) > 0.3 ? x : Math.cos(angle) < -0.3 ? x - KEYSTONE_LABEL_WIDTH : x - KEYSTONE_LABEL_WIDTH / 2;
    return Array.from({ length: 9 }, (_, column) => [-1, 0, 1].map(row => ({
        x: left + column * KEYSTONE_LABEL_WIDTH / 8, y: y + row * KEYSTONE_LABEL_HEIGHT / 2,
    }))).flat();
}

const keystones: (Point & { id: string; anchor: string })[] = [];
for (const id of KEYSTONE_IDS) {
    const anchor = byId.get(KEYSTONES[id].anchor)!;
    const outward = Math.atan2(anchor.y, anchor.x);
    const segments = [
        ...edges.map(([a, b]) => [byId.get(a)!, byId.get(b)!] as const),
        ...keystones.map(keystone => [byId.get(keystone.anchor)!, keystone] as const),
    ];
    const labelClear = (point: Point) => labelSamples(anchor, point).every(sample =>
        nodes.every(node => Math.hypot(node.x - sample.x, node.y - sample.y) >= LABEL_CLEARANCE)
        && segments.every(([p, q]) => segmentDistance(sample, p, q) >= LABEL_CLEARANCE / 2));
    const options = KEYSTONE_RADII.flatMap(radius => KEYSTONE_ANGLES.map(angle => {
        const point = { x: round(anchor.x + radius * Math.cos(rad(angle))), y: round(anchor.y + radius * Math.sin(rad(angle))) };
        return { radius, away: Math.cos(rad(angle) - outward), clear: labelClear(point), point };
    })).filter(({ point }) =>
        nodes.every(node => node === anchor || Math.hypot(node.x - point.x, node.y - point.y) >= KEYSTONE_CLEARANCE)
        && keystones.every(keystone => Math.hypot(keystone.x - point.x, keystone.y - point.y) >= KEYSTONE_CLEARANCE)
        && segments.every(([p, q]) => segmentDistance(point, p, q) >= KEYSTONE_EDGE_CLEARANCE
            && (p === anchor || q === anchor || !segmentsCross(anchor, point, p, q))))
        .sort((a, b) => Number(b.clear) - Number(a.clear) || a.radius - b.radius || b.away - a.away);
    if (!options.length) throw new Error(`no keystone spot for ${id}`);
    keystones.push({ id, anchor: anchor.id, ...options[0].point });
}

const tsNodes = nodes.map(({ id, condition, level, x, y }) => `    { id: '${id}', condition: '${condition}', level: ${level}, x: ${x}, y: ${y} },`).join('\n');
const tsEdges = edges.map(([a, b]) => `    ['${a}', '${b}'],`).join('\n');
const tsKeystones = keystones.map(({ id, anchor, x, y }) => `    { id: '${id}', anchor: '${anchor}', x: ${x}, y: ${y} },`).join('\n');
writeFileSync(new URL('../app/(screener)/screener/starGraph.ts', import.meta.url), `export const STAR_GRAPH = {
    nodes: [
${tsNodes}
    ],
    edges: [
${tsEdges}
    ],
    keystones: [
${tsKeystones}
    ],
} as const;
`);
console.log(`nodes ${nodes.length} edges ${edges.length} loops ${edges.length - nodes.length + 1}`);
