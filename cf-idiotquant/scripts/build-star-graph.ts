import { writeFileSync } from 'node:fs';
import { KEYSTONES, KEYSTONE_IDS, PROGRESSION_SKILLS } from '../app/(screener)/screener/discovery';

type Point = { x: number; y: number };
type Node = Point & { id: string; condition: string; level: number };
type Star = [name: string, rightAscensionHours: number, declinationDegrees: number];
type Constellation = { path: Star[]; extra: Star[]; lines: [string, string][]; at: [number, number]; rotate: number; size: number };

const CONSTELLATIONS: Record<string, Constellation> = {
    pbr: {
        path: [['pi', 2.98, 39.66], ['rho', 3.09, 38.84], ['Algol', 3.14, 40.96], ['kappa', 3.16, 44.86], ['Mirfak', 3.40, 49.86], ['delta', 3.72, 47.79], ['epsilon', 3.96, 40.01], ['xi', 3.98, 35.79], ['omicron', 3.74, 32.29], ['zeta', 3.90, 31.88]],
        extra: [['gamma', 3.08, 53.51], ['eta', 2.84, 55.90], ['48', 4.14, 47.71], ['mu', 4.24, 48.41], ['lambda', 4.11, 50.35]],
        lines: [['Mirfak', 'gamma'], ['gamma', 'eta'], ['delta', '48'], ['48', 'mu'], ['mu', 'lambda']],
        at: [-120, -40], rotate: 0, size: 300,
    },
    per: {
        path: [['Alkaid', 13.79, 49.31], ['Mizar', 13.40, 54.93], ['Alioth', 12.90, 55.96], ['Megrez', 12.26, 57.03], ['Phecda', 11.90, 53.69], ['Merak', 11.03, 56.38], ['Dubhe', 11.06, 61.75], ['23', 9.53, 63.06], ['upsilon', 9.85, 59.04], ['theta', 9.55, 51.68], ['iota', 8.99, 48.04]],
        extra: [['omicron', 8.50, 60.72], ['kappa', 9.06, 47.16], ['chi', 11.77, 47.78], ['psi', 11.16, 44.50], ['mu', 10.37, 41.50], ['lambda', 10.28, 42.91]],
        lines: [['Megrez', 'Dubhe'], ['23', 'omicron'], ['iota', 'kappa'], ['Phecda', 'chi'], ['chi', 'psi'], ['psi', 'mu'], ['mu', 'lambda']],
        at: [-110, -290], rotate: 180, size: 330,
    },
    roe: {
        path: [['gamma', 17.94, 51.49], ['beta', 17.51, 52.30], ['nu', 17.54, 55.18], ['xi', 17.89, 56.87], ['delta', 19.21, 67.66], ['epsilon', 19.80, 70.27], ['chi', 18.35, 72.73], ['phi', 18.35, 71.34], ['omega', 17.62, 68.76], ['zeta', 17.15, 65.71], ['eta', 16.40, 61.51], ['theta', 16.03, 58.57], ['iota', 15.42, 58.97], ['Thuban', 14.07, 64.38], ['kappa', 12.56, 69.79], ['lambda', 11.52, 69.33]],
        extra: [],
        lines: [['gamma', 'xi']],
        at: [-20, -190], rotate: 0, size: 330,
    },
    mktcap: {
        path: [['58', 14.84, -27.96], ['pi', 14.11, -26.68], ['gamma', 13.32, -23.17], ['beta', 11.88, -33.91], ['xi', 11.55, -31.86], ['chi1', 11.09, -27.29], ['nu', 10.83, -16.19], ['mu', 10.43, -16.84], ['lambda', 10.18, -12.35], ['upsilon1', 9.86, -14.85], ['Alphard', 9.46, -8.66], ['tau1', 9.48, -2.77], ['iota', 9.67, -1.14], ['theta', 9.24, 2.31], ['zeta', 8.92, 5.95], ['eta', 8.72, 3.40], ['sigma', 8.65, 3.34], ['delta', 8.63, 5.70], ['epsilon', 8.78, 6.42]],
        extra: [],
        lines: [['epsilon', 'zeta']],
        at: [105, 5], rotate: 20, size: 470,
    },
    liquid: {
        path: [['eta', 6.25, 22.51], ['mu', 6.38, 22.51], ['epsilon', 6.73, 25.13], ['tau', 7.19, 30.25], ['Castor', 7.58, 31.89], ['Pollux', 7.76, 28.03], ['upsilon', 7.60, 26.90], ['delta', 7.34, 21.98], ['zeta', 7.07, 20.57], ['gamma', 6.63, 16.40]],
        extra: [['nu', 6.48, 20.21], ['theta', 6.88, 33.96], ['iota', 7.43, 27.80], ['kappa', 7.74, 24.40], ['lambda', 7.30, 16.54], ['xi', 6.75, 12.90]],
        lines: [['epsilon', 'nu'], ['tau', 'theta'], ['tau', 'iota'], ['iota', 'upsilon'], ['Pollux', 'kappa'], ['delta', 'lambda'], ['gamma', 'xi']],
        at: [150, 150], rotate: 180, size: 220,
    },
    ncav: {
        path: [['sigma', 16.35, -25.59], ['Antares', 16.49, -26.43], ['tau', 16.60, -28.22], ['epsilon', 16.84, -34.29], ['mu1', 16.86, -38.05], ['zeta2', 16.91, -42.36], ['eta', 17.20, -43.24], ['theta', 17.62, -43.00], ['iota1', 17.79, -40.13]],
        extra: [['kappa', 17.71, -39.03], ['Shaula', 17.56, -37.10], ['upsilon', 17.51, -37.30], ['delta', 16.01, -22.62], ['beta', 16.09, -19.81], ['pi', 15.98, -26.11]],
        lines: [['iota1', 'kappa'], ['kappa', 'Shaula'], ['Shaula', 'upsilon'], ['sigma', 'delta'], ['delta', 'beta'], ['delta', 'pi']],
        at: [-215, 100], rotate: 0, size: 300,
    },
    w52: {
        path: [['xi', 6.20, 14.21], ['mu', 6.04, 9.65], ['Betelgeuse', 5.92, 7.41], ['Meissa', 5.59, 9.93], ['Bellatrix', 5.42, 6.35], ['Mintaka', 5.53, -0.30], ['Alnilam', 5.60, -1.20], ['Alnitak', 5.68, -1.94], ['Saiph', 5.80, -9.67]],
        extra: [['Rigel', 5.24, -8.20], ['chi1', 5.91, 20.28], ['nu', 6.13, 14.77], ['pi1', 4.91, 10.15], ['pi2', 4.84, 8.90], ['pi3', 4.83, 6.96], ['pi4', 4.85, 5.61], ['pi5', 4.90, 2.44]],
        lines: [['Betelgeuse', 'Alnitak'], ['Mintaka', 'Rigel'], ['xi', 'nu'], ['nu', 'chi1'], ['Bellatrix', 'pi3'], ['pi1', 'pi2'], ['pi2', 'pi3'], ['pi3', 'pi4'], ['pi4', 'pi5']],
        at: [110, 270], rotate: 0, size: 300,
    },
    china: {
        path: [['Procyon', 7.66, 5.22], ['Gomeisa', 7.45, 8.29]],
        extra: [],
        lines: [],
        at: [-150, 160], rotate: 20, size: 60,
    },
};

const ANGLES: Record<string, number> = {
    clean: 80, outlier: 95, holding: 115, preferred: 135, adr: 152, graham: 226, profit: 285, cash: 314, tax: 327,
};
const ROOT_RADIUS = 85;
const SINGLE_GAP = 60;
const SINGLE_CLEARANCE = 40;
const SINGLE_REACH = 90;
const SPREAD = 0.09;
const DENSE_SPREAD = 0.075;
const DENSE_COUNT = 12;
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

function project(stars: Star[], spread: number): Point[] {
    const ra0 = rad(stars.reduce((sum, [, ra]) => sum + ra, 0) / stars.length * 15);
    const dec0 = rad(stars.reduce((sum, [, , dec]) => sum + dec, 0) / stars.length);
    const flat = stars.map(([, ra, dec]) => {
        const a = rad(ra * 15) - ra0, d = rad(dec);
        const c = Math.acos(Math.max(-1, Math.min(1, Math.sin(dec0) * Math.sin(d) + Math.cos(dec0) * Math.cos(d) * Math.cos(a))));
        const k = c > 1e-9 ? c / Math.sin(c) : 1;
        return { x: -k * Math.cos(d) * Math.sin(a), y: -k * (Math.cos(dec0) * Math.sin(d) - Math.sin(dec0) * Math.cos(d) * Math.cos(a)) };
    });
    const xs = flat.map(point => point.x), ys = flat.map(point => point.y);
    const extent = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
    const points = flat.map(point => ({ x: (point.x - Math.min(...xs)) / extent, y: (point.y - Math.min(...ys)) / extent }));
    for (let pass = 0; pass < 200; pass++) for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) {
        const dx = points[j].x - points[i].x, dy = points[j].y - points[i].y, gap = Math.hypot(dx, dy) || 1e-6;
        if (gap >= spread) continue;
        const push = (spread - gap) / 4;
        points[i] = { x: points[i].x - dx / gap * push, y: points[i].y - dy / gap * push };
        points[j] = { x: points[j].x + dx / gap * push, y: points[j].y + dy / gap * push };
    }
    return points;
}

const nodes: Node[] = [{ id: 'root', condition: 'root', level: 0, x: 0, y: 0 }];
const figureStars: (Point & { id: string; condition: string })[] = [];
const byId = new Map<string, Point & { id: string }>(nodes.map(node => [node.id, node]));
const edges: [string, string][] = [];
const figureLines: [string, string][] = [];
const nodeId = (condition: string, level: number) => `${condition}.${level}`;
const points = () => [...nodes, ...figureStars];

const pending = [...PROGRESSION_SKILLS];
while (pending.length) {
    const index = pending.findIndex(skill => !skill.requires || byId.has(nodeId(skill.requires.id, skill.requires.level)));
    const [skill] = pending.splice(index, 1);
    const parentId = skill.requires ? nodeId(skill.requires.id, skill.requires.level) : 'root';
    const parent = byId.get(parentId)!;
    const count = skill.levels('KR').length;
    const sky = CONSTELLATIONS[skill.id];
    if (!sky) {
        if (count !== 1) throw new Error(`no constellation for ${skill.id}`);
        const angle = ANGLES[skill.id];
        const turns = Array.from({ length: 24 }, (_, i) => angle + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 15);
        const outward = polar(angle, Math.hypot(parent.x, parent.y) + SINGLE_GAP);
        const clear = (point: Point) => points().every(other => other === parent || Math.hypot(other.x - point.x, other.y - point.y) > SINGLE_CLEARANCE);
        const spot = parentId === 'root' ? polar(angle, ROOT_RADIUS)
            : [outward, ...turns.map(turn => ({ x: round(parent.x + Math.cos(rad(turn)) * SINGLE_GAP), y: round(parent.y + Math.sin(rad(turn)) * SINGLE_GAP) }))]
                .find(point => clear(point) && Math.hypot(point.x - parent.x, point.y - parent.y) <= SINGLE_REACH);
        if (!spot) throw new Error(`no spot for ${skill.id}`);
        const node = { id: nodeId(skill.id, 1), condition: skill.id, level: 1, ...spot };
        nodes.push(node); byId.set(node.id, node); edges.push([parentId, node.id]);
        continue;
    }
    if (sky.path.length !== count) throw new Error(`${skill.id} has ${count} levels but ${sky.path.length} path stars`);
    const stars = [...sky.path, ...sky.extra];
    const unit = project(stars, count > DENSE_COUNT ? DENSE_SPREAD : SPREAD);
    const turn = rad(sky.rotate);
    const placed = unit.map(point => {
        const dx = (point.x - unit[0].x) * sky.size, dy = (point.y - unit[0].y) * sky.size;
        return { x: round(sky.at[0] + dx * Math.cos(turn) - dy * Math.sin(turn)), y: round(sky.at[1] + dx * Math.sin(turn) + dy * Math.cos(turn)) };
    });
    const ids = stars.map(([name], i) => i < count ? nodeId(skill.id, i + 1) : `${skill.id}.${name}`);
    let previous = parentId;
    placed.forEach((point, i) => {
        const star = i < count ? { id: ids[i], condition: skill.id, level: i + 1, ...point } : { id: ids[i], condition: skill.id, ...point };
        if ('level' in star) { nodes.push(star); edges.push([previous, star.id]); previous = star.id; } else figureStars.push(star);
        byId.set(star.id, star);
    });
    const idOf = (name: string) => ids[stars.findIndex(([star]) => star === name)];
    for (const [a, b] of sky.lines) figureLines.push([idOf(a), idOf(b)]);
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
    return points().some(node => {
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
    if ([...edges, ...figureLines].some(edge => crosses(link, edge)) || passesNode(link) || hops(...link) < MIN_LOOP) continue;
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
        ...[...edges, ...figureLines].map(([a, b]) => [byId.get(a)!, byId.get(b)!] as const),
        ...keystones.map(keystone => [byId.get(keystone.anchor)!, keystone] as const),
    ];
    const labelClear = (point: Point) => labelSamples(anchor, point).every(sample =>
        points().every(node => Math.hypot(node.x - sample.x, node.y - sample.y) >= LABEL_CLEARANCE)
        && segments.every(([p, q]) => segmentDistance(sample, p, q) >= LABEL_CLEARANCE / 2));
    const options = KEYSTONE_RADII.flatMap(radius => KEYSTONE_ANGLES.map(angle => {
        const point = { x: round(anchor.x + radius * Math.cos(rad(angle))), y: round(anchor.y + radius * Math.sin(rad(angle))) };
        return { radius, away: Math.cos(rad(angle) - outward), clear: labelClear(point), point };
    })).filter(({ point }) =>
        points().every(node => node === anchor || Math.hypot(node.x - point.x, node.y - point.y) >= KEYSTONE_CLEARANCE)
        && keystones.every(keystone => Math.hypot(keystone.x - point.x, keystone.y - point.y) >= KEYSTONE_CLEARANCE)
        && segments.every(([p, q]) => segmentDistance(point, p, q) >= KEYSTONE_EDGE_CLEARANCE
            && (p === anchor || q === anchor || !segmentsCross(anchor, point, p, q))))
        .sort((a, b) => Number(b.clear) - Number(a.clear) || a.radius - b.radius || b.away - a.away);
    if (!options.length) throw new Error(`no keystone spot for ${id}`);
    keystones.push({ id, anchor: anchor.id, ...options[0].point });
}

const tsNodes = nodes.map(({ id, condition, level, x, y }) => `    { id: '${id}', condition: '${condition}', level: ${level}, x: ${x}, y: ${y} },`).join('\n');
const tsEdges = edges.map(([a, b]) => `    ['${a}', '${b}'],`).join('\n');
const tsFigureStars = figureStars.map(({ id, condition, x, y }) => `    { id: '${id}', condition: '${condition}', x: ${x}, y: ${y} },`).join('\n');
const tsFigureLines = figureLines.map(([a, b]) => `    ['${a}', '${b}'],`).join('\n');
const tsKeystones = keystones.map(({ id, anchor, x, y }) => `    { id: '${id}', anchor: '${anchor}', x: ${x}, y: ${y} },`).join('\n');
writeFileSync(new URL('../app/(screener)/screener/starGraph.ts', import.meta.url), `import { ROUTE_STARS, ROUTE_EDGES } from './starRoutes';

export const STAR_GRAPH = {
    nodes: [
${tsNodes}
    ...ROUTE_STARS,
    ],
    edges: [
${tsEdges}
    ...ROUTE_EDGES,
    ],
    keystones: [
${tsKeystones}
    ],
    figureStars: [
${tsFigureStars}
    ],
    figureLines: [
${tsFigureLines}
    ],
} as const;
`);
console.log(`nodes ${nodes.length} edges ${edges.length} loops ${edges.length - nodes.length + 1}`);
