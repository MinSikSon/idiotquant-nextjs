import assert from 'node:assert/strict';
import test from 'node:test';
import {
    EMPTY_STAR, STAR_NODES, allocateStar, buildFromStar, decodeStar, encodeStar, isConnectedStar, sameStarLevels, starFrontier, starFromBuild, starPath, type StarNodeId,
} from '@/app/(screener)/screener/starBuild';
import { STAR_LINKS } from '@/app/(screener)/screener/land/grid';

const id = (value: string) => value as StarNodeId;
const QUALITY = new Set(['profit', 'roe', 'cash', 'tax'] as const);

test('처음에는 시작점과 이웃한 별만 찍을 수 있다', () => {
    assert.deepEqual([...starFrontier(EMPTY_STAR)].sort(), ['clean.1', 'liquid.1', 'mktcap.1', 'ncav.1', 'pbr.1', 'per.1', 'preferred.1', 'profit.1', 'w52.1']);
});

test('먼 별을 고르면 가장 짧은 길을 한꺼번에 찍고 그 계열의 가장 센 별이 조건이 된다', () => {
    const star = allocateStar(EMPTY_STAR, id('ncav.4'), 10);
    assert.deepEqual([...star].sort(), ['ncav.1', 'ncav.4']);
    assert.equal(buildFromStar(star).ncav, 4);
});

test('포인트가 모자라면 아무것도 찍지 않는다', () => {
    const star = allocateStar(EMPTY_STAR, id('ncav.4'), 1);
    assert.equal(star, EMPTY_STAR);
});

test('찍은 별에 이어서 찍으면 새로 필요한 별만 더한다', () => {
    const first = allocateStar(EMPTY_STAR, id('pbr.4'), 10);
    assert.deepEqual(starPath(first, id('pbr.9')), ['pbr.6', 'pbr.9']);
    assert.equal(allocateStar(first, id('pbr.9'), 5).size, 5);
});

test('막힌 계열의 별은 찍을 수도 지나갈 수도 없다', () => {
    assert.equal(starPath(EMPTY_STAR, id('roe.2'), QUALITY), null);
    assert.ok(![...starFrontier(EMPTY_STAR, QUALITY)].some(node => node.startsWith('profit')));
    const detour = starPath(EMPTY_STAR, id('w52.3'), QUALITY);
    assert.ok(detour && detour.every(node => !node.startsWith('roe') && !node.startsWith('profit')));
});

test('공유 코드는 찍은 별을 그대로 되살리고 끊긴 별은 받지 않는다', () => {
    const star = allocateStar(allocateStar(EMPTY_STAR, id('ncav.2'), 20), id('w52.2'), 20);
    const code = encodeStar(star);
    assert.equal(code.length, 19, '위험 땅을 찍지 않은 코드는 예전 길이 그대로다');
    assert.deepEqual(decodeStar(code), star);
    assert.equal(decodeStar(encodeStar(new Set([id('per.3')]))), null);
    assert.equal(decodeStar(code.slice(1)), null);
    assert.equal(decodeStar(encodeStar(allocateStar(EMPTY_STAR, id('roe.2'), 5)), QUALITY), null);
});

test('레벨만 아는 빌드는 다른 조건을 켜지 않고 맞닿은 땅으로 잇는다', () => {
    const levels = { pbr: 4, ncav: 2, profit: 1, roe: 6, mktcap: 1, liquid: 1 };
    const star = starFromBuild(levels);
    assert.ok(isConnectedStar(star));
    assert.ok(sameStarLevels(star, levels));
});

test('맞닿은 땅은 모두 이어지고 어느 땅이든 여러 갈래로 갈 수 있다', () => {
    const links = (land: string) => STAR_LINKS.filter(pair => (pair as readonly string[]).includes(land)).length;
    for (const node of STAR_NODES) assert.ok(links(node.id) >= 2, node.id);
    assert.equal(starFrontier(new Set(STAR_NODES.map(node => node.id))).size, 0);
    assert.ok(isConnectedStar(new Set(STAR_NODES.map(node => node.id))));
});

test('나중에 더한 땅을 찍은 코드도 되살리고, 더 긴 코드는 받지 않는다', () => {
    const star = allocateStar(EMPTY_STAR, id('equity.1'), 20);
    assert.ok(star.has(id('equity.1')));
    assert.deepEqual(decodeStar(encodeStar(star)), star);
    assert.equal(decodeStar(`${encodeStar(star)}0`), null);
});
