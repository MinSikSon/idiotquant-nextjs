import assert from 'node:assert/strict';
import test from 'node:test';
import {
    EMPTY_STAR, STAR_NODES, allocateStar, buildFromStar, decodeStar, encodeStar, isConnectedStar, starFrontier, starFromBuild, starPath, type StarNodeId,
} from '@/app/(screener)/screener/starBuild';

const id = (value: string) => value as StarNodeId;
const QUALITY = new Set(['profit', 'roe', 'cash', 'tax'] as const);

test('처음에는 시작점과 이웃한 별만 찍을 수 있다', () => {
    assert.deepEqual([...starFrontier(EMPTY_STAR)].sort(), ['clean.1', 'mktcap.1', 'ncav.direct_start', 'pbr.1', 'per.direct_start', 'preferred.1', 'profit.1']);
});

test('먼 별을 고르면 가장 짧은 길을 한꺼번에 찍고 그 계열의 가장 센 별이 조건이 된다', () => {
    const star = allocateStar(EMPTY_STAR, id('per.3'), 10);
    assert.deepEqual([...star].sort(), ['pbr.1', 'per.1', 'per.2', 'per.3']);
    assert.equal(buildFromStar(star).per, 3);
    assert.equal(buildFromStar(star).pbr, 1);
});

test('포인트가 모자라면 아무것도 찍지 않는다', () => {
    const star = allocateStar(EMPTY_STAR, id('per.3'), 3);
    assert.equal(star, EMPTY_STAR);
});

test('찍은 별에 이어서 찍으면 새로 필요한 별만 더한다', () => {
    const first = allocateStar(EMPTY_STAR, id('per.3'), 10);
    assert.deepEqual(starPath(first, id('per.5')), ['per.4', 'per.5']);
    assert.equal(allocateStar(first, id('per.5'), 6).size, 6);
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
    assert.equal(code.length, Math.ceil(STAR_NODES.length / 5));
    assert.deepEqual(decodeStar(code), star);
    assert.equal(decodeStar(encodeStar(new Set([id('per.3')]))), null);
    assert.equal(decodeStar(code.slice(1)), null);
    assert.equal(decodeStar(encodeStar(allocateStar(EMPTY_STAR, id('roe.2'), 5)), QUALITY), null);
});

test('예전 레벨 빌드는 같은 조건을 내는 별 집합으로 바뀐다', () => {
    const star = starFromBuild({ pbr: 4, ncav: 2, profit: 1, roe: 6, cash: 1, mktcap: 1, liquid: 1 });
    assert.ok(isConnectedStar(star));
    const build = buildFromStar(star);
    assert.deepEqual([build.pbr, build.ncav, build.roe, build.cash, build.mktcap, build.liquid], [4, 2, 6, 1, 1, 1]);
    assert.equal(star.size, 4 + 2 + 1 + 6 + 1 + 1 + 1, '예전 빌드는 지름길 없이 레벨 수만큼 별을 찍는다');
});
