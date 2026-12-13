import assert from 'node:assert/strict';
import test from 'node:test';
import { applyFilters, type ScreenerFilters } from '../app/(screener)/screener/filters.ts';
import {
    BUILD_POINTS, EMPTY_BUILD, SKILLS, activeBuild, buildCode, buildSetting, readBuildSetting, buildDigits, buildFilters, buildName, buildConditions, buildTreeView, buildVariants, canRaise, lower, raise, readBuildCode, scoreByBuild, spentPoints, type Build, type SkillId,
} from '../app/(screener)/screener/build.ts';

const climb = (steps: SkillId[], from: Build = EMPTY_BUILD) => steps.reduce((build, id) => raise(build, id), from);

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
        excludeManaged: true, excludeHalted: true, excludeDelisting: true, minMarketCap: 1000, excludeLowLiquidity: false, maxW52Pos: 0, excludeOutliers: false,
        excludePreferred: false, excludeHoldings: false, excludeAdr: false, excludeChinaSmall: false, excludeChina: false,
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
    assert.equal(readBuildCode('k01000000000'), null, '선행 스킬 없이 PER을 찍은 코드');
    assert.equal(readBuildCode('k40000000000'), null, '최대 레벨을 넘은 코드');
    assert.equal(readBuildCode('k33313300000'), null, '포인트를 넘은 코드');
    assert.equal(readBuildCode('x0000000000'), null);
});

test('낮추거나 꺼 둔 스킬은 빌드 숫자 뒤 꼬리로 적고, 레벨은 두고 조건에서만 낮춘다', () => {
    const build = climb(['pbr', 'pbr', 'ncav', 'profit']);
    assert.equal(buildSetting(build, {}), buildDigits(build), '낮춘 스킬이 없으면 예전처럼 숫자만');
    const setting = buildSetting(build, { ncav: 0 });
    assert.equal(setting, `${buildDigits(build)}.${SKILLS.map(skill => skill.id === 'ncav' ? '1' : '0').join('')}`);
    assert.deepEqual(readBuildSetting(setting), { build, applied: { ncav: 0 } });
    assert.equal(buildSetting(lower(build, 'ncav'), { ncav: 0 }), buildDigits(lower(build, 'ncav')), '레벨이 0이 된 스킬은 꼬리에서 빠진다');
    assert.deepEqual(activeBuild(build, { ncav: 0 }), { ...build, ncav: 0 });
    const lowered = buildSetting(build, { pbr: 1 });
    assert.equal(lowered, `${buildDigits(build)}.${SKILLS.map(skill => skill.id === 'pbr' ? '2' : '0').join('')}`, '2는 1레벨로 적용');
    assert.deepEqual(readBuildSetting(lowered), { build, applied: { pbr: 1 } });
    assert.deepEqual(activeBuild(build, { pbr: 1 }), { ...build, pbr: 1 });
    assert.equal(buildSetting(build, { pbr: 2 }), buildDigits(build), '찍은 레벨로 적용하면 꼬리를 붙이지 않는다');
    assert.equal(readBuildSetting(`${buildDigits(build)}.${SKILLS.map(skill => skill.id === 'pbr' ? '3' : '0').join('')}`), null, '찍은 레벨로 적용한 꼬리');
    assert.equal(spentPoints(readBuildSetting(setting)!.build), spentPoints(build), '끈 스킬도 포인트는 그대로');
    assert.equal(readBuildSetting(`${buildDigits(build)}.${'0'.repeat(SKILLS.length)}`), null, '0 뿐인 꼬리');
    assert.equal(readBuildSetting(`${buildDigits(build)}.${'0'.repeat(SKILLS.length - 1)}1`), null, '레벨 없는 스킬을 끈 꼬리');
    assert.equal(readBuildSetting(`${buildDigits(build)}.1`), null, '길이가 틀린 꼬리');
});

test('극단값 제외는 일회성 이익·자료 오류로 보이는 PER·PBR·ROE를 뺀다', () => {
    const build = climb(['clean', 'liquid', 'outlier']);
    assert.equal(build.outlier, 1);
    const filters: ScreenerFilters = {
        country: 'KR', strategies: new Set(), q: '',
        sectors: new Set(), markets: new Set(), minTrAmt: 0, ...buildFilters({ ...EMPTY_BUILD, outlier: 1 }, 'KR'),
    };
    const base = { name: '보통', market_cap: 2000, eps: 100, bps: 1000, per: 8, pbr: 0.6 };
    const list = [base, { ...base, name: '초저PER', per: 1.2 }, { ...base, name: '초저PBR', pbr: 0.05 }, { ...base, name: '초고ROE', eps: 600 }, { ...base, name: '적자', per: -3 }];
    assert.deepEqual(applyFilters(list, filters).map(item => item.name), ['보통', '적자']);
});

test('빌드 점수는 찍은 레벨을 가중치로 순위를 더해 0~100으로 매기고, 줄 세울 스킬이 없으면 null', () => {
    const rows = [{ name: 'A', pbr: 0.3, per: 12 }, { name: 'B', pbr: 0.6, per: 4 }, { name: 'C', pbr: 0.9, per: 8 }];
    const scores = (build: Build) => scoreByBuild(rows, build)!.map(({ row, score }) => [row.name, score]);
    assert.equal(scoreByBuild(rows, { ...EMPTY_BUILD, profit: 1 }), null);
    assert.deepEqual(scores({ ...EMPTY_BUILD, pbr: 1 }), [['A', 100], ['B', 50], ['C', 0]]);
    assert.deepEqual(scores({ ...EMPTY_BUILD, pbr: 1, per: 2 }), [['B', 83], ['A', 33], ['C', 33]], 'PER 2배 가중. 같은 점수는 들어온 순서');
    assert.deepEqual(scoreByBuild(rows, { ...EMPTY_BUILD, pbr: 1, per: 2 })![0].reasons,
        [{ label: 'PBR', text: '2위' }, { label: 'PER', text: '1위' }]);
    const many = Array.from({ length: 20 }, (_, index) => ({ name: `R${index}`, pbr: 0.1 + index / 100 }));
    assert.deepEqual(scoreByBuild(many, { ...EMPTY_BUILD, pbr: 1 })!.slice(0, 2).map(entry => entry.reasons[0].text), ['상위 5%', '상위 10%'], '후보가 10개 이상이면 상위 %');
    const low = scoreByBuild([{ name: 'D', w52_hgpr: 200, w52_lwpr: 100, last_price: 118 }], { ...EMPTY_BUILD, clean: 1, mktcap: 1, w52: 1 })!;
    assert.deepEqual(low[0].reasons, [{ label: '52주', text: '바닥에서 18%' }], '52주는 순위 대신 최저가에서 떨어진 정도');
});

test('메일용 트리는 단마다 스킬을 왼쪽부터 놓고, 찍은 레벨과 잠김을 담는다', () => {
    const build = { ...EMPTY_BUILD, clean: 1, mktcap: 1, w52: 1 };
    const safety = buildTreeView(build)[2];
    assert.equal(safety.label, '안전');
    assert.equal(safety.points, 3);
    assert.deepEqual(safety.tiers.map(tier => tier.map(node => `${node.icon}:${node.level}/${node.max}${node.locked ? ' 잠김' : ''}`)),
        [['관리:1/1'], ['시총:1/3', '거래:0/1'], ['52주:1/3', '극단:0/1 잠김']]);
    assert.deepEqual(buildConditions(build, 'KR'), ['상폐 예정까지 제외', '시가총액 500억 이상', '52주 위치 50% 이하']);
});

test('미리보기 빌드 목록에는 지금 빌드·트리 단계·스킬 레벨마다의 빌드가 한 번씩 들어 있다', () => {
    const build = climb(['pbr', 'profit']);
    const codes = buildVariants(build).map(buildDigits);
    assert.equal(new Set(codes).size, codes.length);
    for (const expected of [build, EMPTY_BUILD, { ...build, pbr: 3 }, { ...build, roe: 2 }]) assert.ok(codes.includes(buildDigits(expected)));
});
