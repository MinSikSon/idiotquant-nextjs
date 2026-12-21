import assert from 'node:assert/strict';
import test from 'node:test';
import { KEYSTONES, KEYSTONE_IDS, PROGRESSION_SKILLS } from '@/app/(screener)/screener/discovery';
import { STAR_GRAPH } from '@/app/(screener)/screener/starGraph';

type Point = { x: number; y: number };
const nodes = new Map<string, Point & { condition: string; level: number }>(STAR_GRAPH.nodes.map(node => [node.id, node]));
const edges = STAR_GRAPH.edges.map(([a, b]) => [a, b] as const);
const has = (a: string, b: string) => edges.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
const length = ([a, b]: readonly [string, string]) => Math.hypot(nodes.get(a)!.x - nodes.get(b)!.x, nodes.get(a)!.y - nodes.get(b)!.y);
const chainEdge = ([a, b]: readonly [string, string]) => {
    const [p, q] = [nodes.get(a)!, nodes.get(b)!];
    return p.condition === q.condition || a === 'root' || b === 'root'
        || PROGRESSION_SKILLS.some(skill => skill.requires && [`${skill.id}.1`, `${skill.requires.id}.${skill.requires.level}`].every(id => id === a || id === b));
};

test('진행형 스킬의 모든 기존 레벨에 별이 있고 대체 경로도 유효하다', () => {
    const expected = PROGRESSION_SKILLS.flatMap(skill => skill.levels('KR').map((_, index) => `${skill.id}.${index + 1}`));
    assert.deepEqual([...nodes.keys()].filter(id => /^\w+\.\d+$/.test(id)).sort(), expected.sort());
    for (const node of STAR_GRAPH.nodes) if (node.id !== 'root') {
        const skill = PROGRESSION_SKILLS.find(skill => skill.id === node.condition);
        assert.ok(skill && node.level >= 1 && node.level <= skill.levels('KR').length, node.id);
    }
    assert.ok(PROGRESSION_SKILLS.every(skill => skill.levels('KR').length === skill.levels('US').length));
});

test('같은 조건의 다음 레벨과 선행 조건이 줄로 이어진다', () => {
    for (const skill of PROGRESSION_SKILLS) {
        const count = skill.levels('KR').length;
        for (let level = 1; level < count; level++) assert.ok(has(`${skill.id}.${level}`, `${skill.id}.${level + 1}`), `${skill.id}.${level}`);
        assert.ok(has(`${skill.id}.1`, skill.requires ? `${skill.requires.id}.${skill.requires.level}` : 'root'), skill.id);
    }
});

const turn = (p: Point, q: Point, r: Point) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));

test('엣지끼리 교차하지 않는다', () => {
    for (const [i, [a, b]] of edges.entries()) for (const [c, d] of edges.slice(i + 1)) {
        if (new Set([a, b, c, d]).size < 4) continue;
        const [p, q, r, s] = [a, b, c, d].map(id => nodes.get(id)!);
        assert.ok(turn(p, q, r) === turn(p, q, s) || turn(r, s, p) === turn(r, s, q), `${a}-${b} × ${c}-${d}`);
    }
});

test('별자리 장식 선은 같은 별자리 별끼리만 잇고 엣지와 서로를 건너지 않는다', () => {
    const points = new Map<string, Point>([...STAR_GRAPH.nodes, ...STAR_GRAPH.figureStars].map(star => [star.id, star]));
    const lines = [...edges, ...STAR_GRAPH.figureLines.map(([a, b]) => [a, b] as const)];
    for (const [a, b] of STAR_GRAPH.figureLines) {
        assert.ok(points.has(a) && points.has(b), `${a}-${b}`);
        assert.equal(a.split('.')[0], b.split('.')[0], `${a}-${b}`);
    }
    for (const [i, [a, b]] of lines.entries()) for (const [c, d] of lines.slice(i + 1)) {
        if (new Set([a, b, c, d]).size < 4) continue;
        const [p, q, r, s] = [a, b, c, d].map(id => points.get(id)!);
        assert.ok(turn(p, q, r) === turn(p, q, s) || turn(r, s, p) === turn(r, s, q), `${a}-${b} × ${c}-${d}`);
    }
});

test('모든 별이 시작점에 닿고 엣지는 있는 별끼리만 잇는다', () => {
    assert.ok(edges.every(([a, b]) => nodes.has(a) && nodes.has(b)));
    const seen = new Set(['root']);
    for (let grew = true; grew;) {
        grew = false;
        for (const [a, b] of edges) if (seen.has(a) !== seen.has(b)) { seen.add(a); seen.add(b); grew = true; }
    }
    assert.equal(seen.size, nodes.size);
});

test('계열을 건너는 연결은 짧고 드물다', () => {
    const links = edges.filter(edge => !chainEdge(edge));
    assert.ok(links.every(edge => length(edge) <= 112), links.map(edge => `${edge.join('-')}:${Math.round(length(edge))}`).join(' '));
    const loops = edges.length - nodes.size + 1;
    assert.ok(loops >= 2 && loops <= 10, `loops ${loops}`);
});

test('키스톤은 기준 별에 매달리고, 잇는 줄은 엣지를 건너지 않으며 다른 별과 떨어져 있다', () => {
    assert.deepEqual(STAR_GRAPH.keystones.map(keystone => [keystone.id, keystone.anchor]), KEYSTONE_IDS.map(id => [id, KEYSTONES[id].anchor]));
    for (const keystone of STAR_GRAPH.keystones) {
        const anchor = nodes.get(keystone.anchor)!;
        for (const [a, b] of edges) {
            if (a === keystone.anchor || b === keystone.anchor) continue;
            const [r, s] = [nodes.get(a)!, nodes.get(b)!];
            assert.ok(turn(anchor, keystone, r) === turn(anchor, keystone, s) || turn(r, s, anchor) === turn(r, s, keystone), `${keystone.id} × ${a}-${b}`);
        }
        const others = [...[...nodes].filter(([id]) => id !== keystone.anchor).map(([, node]) => node), ...STAR_GRAPH.keystones.filter(other => other !== keystone)];
        assert.ok(others.every(other => Math.hypot(other.x - keystone.x, other.y - keystone.y) >= 24), keystone.id);
    }
});
