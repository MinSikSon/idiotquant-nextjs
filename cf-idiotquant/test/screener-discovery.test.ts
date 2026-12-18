import assert from 'node:assert/strict';
import test from 'node:test';
import { BUILD_MAX_POINTS, buildCode, readBuildCode, EMPTY_BUILD, scoreByBuild } from '@/app/(screener)/screener/build';
import {
    DISCOVERY_SKILLS, DISCOVERY_PRESETS, EMPTY_RECIPE, applyDiscovery, changeCondition, conditionUnlocked, discoveryBudget, discoveryCode, discoveryPoints, discoveryRecords, discoverySkillsFor, discoverySteps,
    isDiscoveryStrategy, purchasedPoints, rankDiscovery, readDiscoveryCode, startingConditions, switchStrategy, applyDiscoveryLevel, withDiscoveryBuild, type DiscoveryRecipe,
} from '@/app/(screener)/screener/discovery';

const rows = [
    { ticker: '1', per: 12, pbr: 1.2, eps: 110, bps: 1000, ncav_ratio: 1.1, market_cap: 501, acml_tr_pbmn: 1_200_000_000, income_tax: 1 },
    { ticker: '2', per: 15, pbr: 0.7, eps: 110, bps: 1000, ncav_ratio: 0.5, market_cap: 510, acml_tr_pbmn: 300_000_000, income_tax: 0 },
    { ticker: '3', per: 8, pbr: 0.5, eps: 100, bps: 1000, ncav_ratio: 1.02, market_cap: 520, acml_tr_pbmn: 100_000_000, income_tax: null },
    { ticker: '4', per: 9, pbr: 0.8, eps: 150, bps: 1000, ncav_ratio: 0.6, market_cap: 525, income_tax: -75 },
    { ticker: '5', per: 12, pbr: 2.1, eps: 140, bps: 1000, ncav_ratio: 0.4, market_cap: 590, acml_tr_pbmn: 300_000_000, income_tax: 0 },
];
const tickers = (recipe: DiscoveryRecipe) => applyDiscovery(rows, 'KR', recipe).map(row => row.ticker);
const skill = (id: typeof DISCOVERY_SKILLS[number]['id']) => DISCOVERY_SKILLS.find(entry => entry.id === id)!;

test('기본 전략은 판정식과 선행 스킬 조건을 적용하고 배정한 레벨만큼 포인트를 사용한다', () => {
    const costs = {
        ncav: 4, low_pbr: 3, low_per: 4, s_rim: 3, graham_number: 3,
        magic_formula: 5, quality_value: 5, near_ncav: 3, balanced_value: 3,
    };
    for (const preset of DISCOVERY_PRESETS) {
        assert.ok(isDiscoveryStrategy(preset.id));
        const recipe = switchStrategy(EMPTY_RECIPE, preset.id);
        const extraPbr = { ncav: 0.7, near_ncav: 0.7, low_per: 1, magic_formula: 1, graham_number: 1 };
        const cap = extraPbr[preset.id as keyof typeof extraPbr] ?? Infinity;
        const expected = rows.filter(preset.clientFilter!).filter(row => row.pbr <= cap && (preset.id !== 's_rim' || row.eps > 0));
        assert.deepEqual(tickers(recipe), expected.map(row => row.ticker));
        for (const entry of DISCOVERY_SKILLS) {
            if (recipe.build[entry.id]) assert.ok(conditionUnlocked(recipe.build, entry));
        }
        assert.equal(discoveryPoints(recipe.build), costs[preset.id]);
        assert.equal(purchasedPoints(recipe.build, startingConditions(recipe.strategy)), 0);
        assert.deepEqual(switchStrategy(recipe, preset.id), recipe);
        assert.deepEqual(readDiscoveryCode(discoveryCode('KR', recipe)), {
            country: 'KR', recipe: { ...recipe, build: { ...recipe.build, graham: recipe.build.graham ?? 0, tax: 0 } },
        });
    }
    assert.deepEqual(tickers(switchStrategy(EMPTY_RECIPE, 'magic_formula')), ['4']);
});

test('추가한 조건은 기본 전략과 함께 적용되고 분류별 종목 수에 반영된다', () => {
    const recipe = switchStrategy(EMPTY_RECIPE, 'magic_formula');
    const floor = startingConditions(recipe.strategy);
    let build = changeCondition(floor, floor, skill('pbr'), 2);
    build = changeCondition(build, floor, skill('tax'), 1);
    const narrowed = { ...recipe, build };
    assert.equal(purchasedPoints(build, floor), 2);
    assert.equal(discoveryPoints(build), 7);
    assert.equal(discoveryPoints(build, 'quality'), 4);
    assert.equal(discoveryPoints(switchStrategy(narrowed, null).build), 1);
    assert.deepEqual(discoverySteps(narrowed).map(step => tickers(step.recipe).length), [5, 1, 0, 0]);
    assert.equal(changeCondition(build, floor, skill('roe'), 0).roe, 2);
    assert.equal(switchStrategy(narrowed, null).build.tax, 0);
    assert.equal(switchStrategy(narrowed, null).build.pbr, 1);
});

test('거래대금과 그레이엄 기준은 실제 수집 필드를 사용한다', () => {
    const trade = { ...EMPTY_RECIPE, build: { ...EMPTY_BUILD, mktcap: 1, liquid: 1 } };
    assert.deepEqual(tickers(trade), ['1', '2', '5'], '기준값은 포함하고 거래대금이 없는 종목은 제외한다');
    const graham = { ...EMPTY_RECIPE, build: { ...EMPTY_BUILD, pbr: 1, graham: 1 } };
    assert.deepEqual(tickers(graham), ['2', '3', '4']);
    assert.equal(changeCondition(trade.build, EMPTY_BUILD, skill('mktcap'), 0).liquid, 0);
});

test('기존 그레이엄과 미국 PER 링크의 흑자 조건을 유지하고 명시적으로 끌 수 있다', () => {
    const profitable = { ticker: 'PROFIT', per: 8, pbr: 0.4, eps: 2, bps: 10, net_income: 100, country: 'US' };
    const loss = { ...profitable, ticker: 'LOSS', net_income: -100 };
    for (const id of ['per', 'graham'] as const) {
        const direct = { ...EMPTY_RECIPE, build: { ...EMPTY_BUILD, pbr: 1, [id]: 1 } };
        const code = discoveryCode('US', direct).replace(/^2/, '1').split('.').slice(0, 4).join('.');
        const restored = readDiscoveryCode(code);
        assert.ok(restored);
        assert.deepEqual(applyDiscovery([profitable, loss], 'US', restored.recipe), [profitable]);
        const withProfit = { ...restored.recipe, build: { ...restored.recipe.build, profit: 1 } };
        assert.deepEqual(applyDiscovery([profitable, loss], 'US', applyDiscoveryLevel(withProfit, 'profit', 0)), [profitable, loss]);
    }
});

test('이전 퀄리티 링크의 추가 PBR 투자와 기준값을 그대로 복원한다', () => {
    const caps = [2, 1, 0.7, 0.5];
    const candidates = caps.map(pbr => ({ ticker: String(pbr), per: 8, eps: 20, bps: 100, pbr }));
    const floor = startingConditions('quality_value');
    for (const level of [0, 1, 2, 3]) {
        const legacy = { strategy: 'quality_value', build: { ...EMPTY_BUILD, profit: 1, roe: 3, pbr: level } } as const;
        const code = discoveryCode('KR', legacy).replace(/^2/, '1').split('.').slice(0, 4).join('.');
        const restored = readDiscoveryCode(code);
        assert.ok(restored);
        assert.equal(restored.recipe.build.pbr, level + 1);
        assert.equal(purchasedPoints(restored.recipe.build, floor), level);
        assert.deepEqual(applyDiscovery(candidates, 'KR', restored.recipe), candidates.slice(Math.max(1, level)));
        assert.deepEqual(rankDiscovery(candidates, restored.recipe), scoreByBuild(candidates, legacy.build));
        assert.deepEqual(readDiscoveryCode(discoveryCode('KR', restored.recipe)), restored);
    }
});

test('새 링크는 허용된 레벨만 복원하고 이전 메일 링크 형식을 그대로 읽는다', () => {
    const locked = { ...EMPTY_RECIPE, build: { ...EMPTY_BUILD, liquid: 1 } };
    assert.equal(readDiscoveryCode(discoveryCode('US', locked)), null);
    const earned = { ...EMPTY_RECIPE, build: { ...EMPTY_BUILD, pbr: 3, per: 3, ncav: 3, mktcap: 3, profit: 1, roe: 2 } };
    assert.equal(purchasedPoints(earned.build, EMPTY_BUILD), BUILD_MAX_POINTS);
    assert.ok(readDiscoveryCode(discoveryCode('US', earned)));
    const sharedBeforePresetCosts = switchStrategy(earned, 'magic_formula');
    assert.ok(discoveryPoints(sharedBeforePresetCosts.build) > BUILD_MAX_POINTS);
    assert.ok(readDiscoveryCode(discoveryCode('US', sharedBeforePresetCosts)));
    const overspent = { ...earned, build: { ...earned.build, roe: 3 } };
    assert.equal(readDiscoveryCode(discoveryCode('US', overspent)), null);
    const mail = { ...EMPTY_BUILD, clean: 1, liquid: 1 };
    assert.deepEqual(readBuildCode(buildCode('US', mail)), { country: 'US', build: mail });
    assert.equal(readDiscoveryCode(buildCode('US', mail)), null);
});

test('발굴 점수는 선택한 조건의 지표로 계산한다', () => {
    const ncav = switchStrategy(EMPTY_RECIPE, 'ncav');
    const scored = rankDiscovery(applyDiscovery(rows, 'KR', ncav), ncav);
    assert.deepEqual(scored?.map(entry => entry.row.ticker), ['3']);
    const pbrOff = applyDiscoveryLevel(ncav, 'pbr', 0);
    assert.deepEqual(tickers(pbrOff), ['1', '3'], 'PBR을 꺼도 NCAV는 적용한다');
    const ncavOnly = rankDiscovery(applyDiscovery(rows, 'KR', pbrOff), pbrOff);
    assert.deepEqual(ncavOnly?.map(entry => entry.reasons.map(reason => reason.label)), [['NCAV'], ['NCAV']]);
    assert.equal(rankDiscovery(rows, EMPTY_RECIPE), null);
});

test('기본 전략과 충돌하는 조건을 편집하거나 공유 링크로 복원할 수 없다', () => {
    const direct = { ...EMPTY_RECIPE, build: { ...EMPTY_BUILD, pbr: 2, ncav: 3, per: 3 } };
    for (const [strategy, id, limit] of [['near_ncav', 'ncav', 1], ['balanced_value', 'per', 2]] as const) {
        const recipe = switchStrategy(direct, strategy);
        const entry = discoverySkillsFor('KR', strategy).find(skill => skill.id === id)!;
        assert.equal(entry.levels('KR').length, limit);
        assert.equal(recipe.build[id], limit);
        const floor = startingConditions(strategy);
        assert.equal(changeCondition(recipe.build, floor, entry, limit + 1)[id], limit);
        const conflicting = { ...recipe, build: { ...recipe.build, [id]: limit + 1 } };
        assert.equal(readDiscoveryCode(discoveryCode('KR', conflicting)), null);
        assert.ok(readDiscoveryCode(discoveryCode('KR', recipe)));
    }
});


test('선행 스킬을 꺼도 후행 스킬을 추가하고 독립적으로 적용할 수 있다', () => {
    const locked = changeCondition(EMPTY_BUILD, EMPTY_BUILD, skill('tax'), 1);
    assert.equal(locked, EMPTY_BUILD);
    const floor = startingConditions('magic_formula');
    const original = switchStrategy(EMPTY_RECIPE, 'magic_formula');
    const roeOff = applyDiscoveryLevel(original, 'roe', 0);
    assert.equal(discoveryPoints(roeOff.build), discoveryPoints(original.build));
    assert.equal(roeOff.build.roe, 2);
    assert.ok(conditionUnlocked(roeOff.build, skill('tax')));
    assert.deepEqual(tickers(roeOff), ['3', '4'], '프리셋의 ROE 조건만 해제한다');

    const withTax = withDiscoveryBuild(roeOff, changeCondition(roeOff.build, floor, skill('tax'), 1));
    const candidates = tickers(withTax);
    assert.deepEqual(candidates, [], 'ROE가 꺼져도 법인세 조건은 적용한다');
    assert.deepEqual(discoverySteps(withTax).map(step => tickers(step.recipe).length), [5, 2, 0]);
    const bothOff = applyDiscoveryLevel(withTax, 'tax', 0);
    assert.deepEqual(tickers(bothOff), ['3', '4']);
    assert.deepEqual(tickers(applyDiscoveryLevel(bothOff, 'roe', bothOff.build.roe)), ['4'], 'ROE를 켜도 법인세는 꺼져 있다');
    assert.deepEqual(readDiscoveryCode(discoveryCode('KR', bothOff)), {
        country: 'KR', recipe: { ...bothOff, build: { ...bothOff.build, graham: 0 } },
    });
    const released = withDiscoveryBuild(bothOff, changeCondition(bothOff.build, floor, skill('tax'), 0));
    assert.deepEqual(released.applied, { roe: 0 });
});

test('찍은 레벨 안에서 낮은 레벨로 적용하고, 링크에 그대로 싣는다', () => {
    const recipe: DiscoveryRecipe = { ...EMPTY_RECIPE, build: { ...EMPTY_BUILD, pbr: 2 } };
    const lowered = applyDiscoveryLevel(recipe, 'pbr', 1);
    assert.deepEqual(lowered.applied, { pbr: 1 });
    assert.equal(lowered.build.pbr, 2, '찍은 레벨과 포인트는 그대로');
    assert.deepEqual(tickers(lowered), tickers({ ...EMPTY_RECIPE, build: { ...EMPTY_BUILD, pbr: 1 } }));
    assert.equal(applyDiscoveryLevel(lowered, 'pbr', 2).applied, undefined, '찍은 레벨로 되돌리면 적용 레벨 표시를 지운다');
    const code = discoveryCode('KR', lowered);
    assert.match(code, /\.2[0]+$/);
    assert.deepEqual(readDiscoveryCode(code)?.recipe, { ...lowered, build: { ...lowered.build, graham: 0, tax: 0 } });
    assert.equal(readDiscoveryCode(code.replace(/\.2([0]+)$/, '.3$1')), null, '찍은 레벨 이상으로 적용한 링크');
    const raised = withDiscoveryBuild(lowered, { ...lowered.build, pbr: 3 });
    assert.equal(raised.applied, undefined, '레벨을 올리면 올린 레벨로 적용한다');
});

test('선행 포인트를 회수하면 꺼 둔 후행 스킬도 해제하고 비활성 표시를 지운다', () => {
    const started = { ...EMPTY_RECIPE, build: { ...EMPTY_BUILD, profit: 1, roe: 2, tax: 1 } };
    const disabled = applyDiscoveryLevel(started, 'tax', 0);
    const next = withDiscoveryBuild(disabled, changeCondition(disabled.build, EMPTY_BUILD, skill('profit'), 0));
    assert.equal(next.build.roe, 0);
    assert.equal(next.build.tax, 0);
    assert.equal(next.applied, undefined);
});

test('기존 공유 링크를 읽고 선행 스킬을 배정하되 원래 꺼져 있던 조건은 그대로 둔다', () => {
    const oldRecipe = { strategy: 'magic_formula', build: { ...EMPTY_BUILD, per: 1, profit: 1, roe: 2 } } as const;
    const oldCode = discoveryCode('KR', oldRecipe).replace(/^2/, '1').split('.').slice(0, 4).join('.');
    const restored = readDiscoveryCode(oldCode);
    assert.ok(restored);
    assert.equal(restored.recipe.build.pbr, 1);
    assert.deepEqual(restored.recipe.applied, { pbr: 0 });
    assert.deepEqual(tickers(restored.recipe), ['1', '4', '5']);
});

test('전략 기록은 빈 빌드에서 숨기고, 남은 한 포인트로 완성하거나 스킬 조합을 채웠을 때만 보여 준다', () => {
    const points = discoveryBudget();
    assert.equal(points, 7);
    assert.equal(discoveryBudget(15), 12);
    assert.deepEqual(discoveryRecords(EMPTY_RECIPE, points), []);
    const near = withDiscoveryBuild(EMPTY_RECIPE, { ...EMPTY_BUILD, pbr: 2 });
    const record = (recipe: DiscoveryRecipe, limit = points) => discoveryRecords(recipe, limit).find(item => item.id === 'near_ncav');
    assert.deepEqual(record(near), {
        id: 'near_ncav', revealed: false, requirements: [{ id: 'pbr', level: 2 }, { id: 'ncav', level: 1 }],
    });
    assert.equal(record(near, 2), undefined);
    const found = withDiscoveryBuild(near, { ...near.build, ncav: 1 });
    assert.equal(record(found)?.revealed, true);
    assert.equal(record(applyDiscoveryLevel(found, 'ncav', 0))?.revealed, true);
    assert.equal(found.strategy, null);
    assert.equal(discoveryRecords(found, points).find(item => item.id === 'ncav')?.revealed, false);
    const legacy = switchStrategy(EMPTY_RECIPE, 'near_ncav');
    assert.equal(record(legacy)?.revealed, true);
    assert.equal(discoveryRecords(legacy, points).find(item => item.id === 'ncav'), undefined);
});

test('출석 레벨 포인트까지 쓴 빌드도 저장 코드로 다시 열린다', async () => {
    const { PROGRESSION_RECIPE, PROGRESSION_SKILLS, discoveryCode, readDiscoveryCode, withDiscoveryBuild } = await import('@/app/(screener)/screener/discovery');
    const build = { ...EMPTY_BUILD };
    for (const skill of PROGRESSION_SKILLS) build[skill.id] = skill.levels('US').length;
    const recipe = withDiscoveryBuild(PROGRESSION_RECIPE, build);
    const started = performance.now();
    const read = readDiscoveryCode(discoveryCode('US', recipe));
    assert.ok(performance.now() - started < 200);
    assert.deepEqual(read?.recipe.build, recipe.build);
});
