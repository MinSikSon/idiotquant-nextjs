import assert from 'node:assert/strict';
import test from 'node:test';
import { applyFilters, type ScreenerFilters } from '../app/(screener)/screener/filters.ts';
import {
    BUILD_POINTS, EMPTY_BUILD, SKILLS, buildCode, buildFilters, buildName, canRaise, lower, raise, readBuildCode, spentPoints, type Build, type SkillId,
} from '../app/(screener)/screener/build.ts';

const climb = (steps: SkillId[], from: Build = EMPTY_BUILD) => steps.reduce(raise, from);

test('선행 스킬을 찍기 전에는 아래 스킬을 찍을 수 없다', () => {
    assert.equal(canRaise(EMPTY_BUILD, 'per'), false);
    assert.equal(raise(EMPTY_BUILD, 'ncav').ncav, 0);
    const build = climb(['pbr', 'per']);
    assert.equal(build.per, 1);
    assert.equal(climb(['ncav'], build).ncav, 0, 'NCAV는 PBR 2레벨이 필요하다');
    assert.equal(climb(['pbr', 'ncav'], build).ncav, 1);
});

test('포인트를 다 쓰면 더 찍을 수 없고 최대 레벨을 넘지 않는다', () => {
    const maxed = climb(['pbr', 'pbr', 'pbr', 'pbr']);
    assert.equal(maxed.pbr, 3);
    const full = climb(['per', 'per', 'per', 'ncav', 'ncav', 'ncav', 'profit'], maxed);
    assert.equal(spentPoints(full), BUILD_POINTS);
    assert.equal(canRaise(full, 'roe'), false);
    assert.equal(climb(['roe'], full).roe, 0);
});

test('선행 스킬을 내리면 잠기는 스킬은 0으로 돌아가 포인트를 돌려준다', () => {
    const build = climb(['clean', 'mktcap', 'w52', 'w52', 'liquid']);
    const next = lower(build, 'clean');
    assert.deepEqual([next.clean, next.mktcap, next.w52, next.liquid], [0, 0, 0, 0]);
    assert.equal(spentPoints(next), 0);
});

test('빌드는 상세 필터 프리셋 값으로 바뀌고 실제 필터 엔진에 그대로 적용된다', () => {
    const build = climb(['pbr', 'pbr', 'profit', 'clean', 'mktcap', 'mktcap']);
    assert.deepEqual(buildFilters(build, 'KR'), {
        maxPbr: 0.7, maxPer: 0, minNcav: 0, excludeDeficit: true, minRoe: 0, excludeCashBurn: false,
        excludeManaged: true, excludeHalted: true, excludeDelisting: true, minMarketCap: 1000, excludeLowLiquidity: false, maxW52Pos: 0,
    });
    assert.equal(buildFilters(build, 'US').minMarketCap, 100);
    const existing: ScreenerFilters = {
        country: 'KR', strategies: new Set(), q: '', excludeHoldings: false, excludeDeficit: false, excludePreferred: false, excludeAdr: false,
        excludeHalted: false, excludeManaged: false, excludeDelisting: false, sectors: new Set(['소재']), markets: new Set(),
        maxW52Pos: 0, minTrAmt: 0, minMarketCap: 0, maxPbr: 0.3, maxPer: 0, minRoe: 0, minNcav: 0,
    };
    const base = { name: '후보', sector: '소재', market_cap: 2000, eps: 1, per: 8, pbr: 0.6, acml_tr_pbmn: 2_000_000_000 };
    const list = [base, { ...base, pbr: 0.9 }, { ...base, eps: -1 }, { ...base, market_cap: 600 }, { ...base, sector: '금융' }];
    assert.deepEqual(applyFilters(list, { ...existing, ...buildFilters(build, 'KR') }), [base], '빌드가 기존 PBR 값을 덮고 업종 필터는 남긴다');
});

test('빌드 이름은 트리마다 가장 높이 찍은 스킬로 짓는다', () => {
    assert.equal(buildName(EMPTY_BUILD, 'KR'), '이름 없는 빌드');
    assert.equal(buildName(climb(['pbr', 'pbr', 'per', 'profit', 'clean', 'mktcap', 'mktcap']), 'KR'), '저PBR 흑자 중형주');
});

test('공유 코드는 같은 빌드를 다시 열고 규칙에 어긋난 코드는 버린다', () => {
    const build = climb(['pbr', 'pbr', 'ncav', 'profit', 'roe']);
    const code = buildCode('US', build);
    assert.equal(code.length, SKILLS.length + 1);
    assert.deepEqual(readBuildCode(code), { country: 'US', build });
    assert.equal(readBuildCode('k0100000000'), null, '선행 스킬 없이 PER을 찍은 코드');
    assert.equal(readBuildCode('k4000000000'), null, '최대 레벨을 넘은 코드');
    assert.equal(readBuildCode('k3331330000'), null, '포인트를 넘은 코드');
    assert.equal(readBuildCode('x0000000000'), null);
});
