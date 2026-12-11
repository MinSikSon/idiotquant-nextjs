import assert from 'node:assert/strict';
import test from 'node:test';
import { BUILD_MAX_POINTS, buildCode, readBuildCode, EMPTY_BUILD } from '@/app/(screener)/screener/build';
import {
    DISCOVERY_SKILLS, DISCOVERY_PRESETS, EMPTY_RECIPE, applyDiscovery, changeCondition, discoveryCode, discoveryPoints, discoverySkillsFor, discoverySteps,
    isDiscoveryStrategy, purchasedPoints, rankDiscovery, readDiscoveryCode, startingConditions, switchStrategy, type DiscoveryRecipe,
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

test('기본 전략은 기존 판정식을 쓰고 활성화한 레벨만큼 포인트를 사용한다', () => {
    const costs = {
        ncav: 4, low_pbr: 3, low_per: 3, s_rim: 2, graham_number: 2,
        magic_formula: 4, quality_value: 4, near_ncav: 3, balanced_value: 3,
    };
    for (const preset of DISCOVERY_PRESETS) {
        assert.ok(isDiscoveryStrategy(preset.id));
        const recipe = switchStrategy(EMPTY_RECIPE, preset.id);
        assert.deepEqual(tickers(recipe), rows.filter(preset.clientFilter!).map(row => row.ticker));
        assert.equal(discoveryPoints(recipe.build), costs[preset.id]);
        assert.equal(purchasedPoints(recipe.build, startingConditions(recipe.strategy)), 0);
        assert.deepEqual(switchStrategy(recipe, preset.id), recipe);
        assert.deepEqual(readDiscoveryCode(discoveryCode('KR', recipe)), {
            country: 'KR', recipe: { ...recipe, build: { ...recipe.build, graham: recipe.build.graham ?? 0, tax: 0 } },
        });
    }
    assert.deepEqual(tickers(switchStrategy(EMPTY_RECIPE, 'magic_formula')), ['1', '4', '5']);
});

test('추가한 조건은 기본 전략과 함께 적용되고 분류별 종목 수에 반영된다', () => {
    const recipe = switchStrategy(EMPTY_RECIPE, 'magic_formula');
    const floor = startingConditions(recipe.strategy);
    let build = changeCondition(floor, floor, skill('pbr'), 1);
    build = changeCondition(build, floor, skill('tax'), 1);
    const narrowed = { ...recipe, build };
    assert.equal(purchasedPoints(build, floor), 2);
    assert.equal(discoveryPoints(build), 6);
    assert.equal(discoveryPoints(build, 'quality'), 4);
    assert.equal(discoveryPoints(switchStrategy(narrowed, null).build), 1);
    assert.deepEqual(discoverySteps(narrowed).map(step => tickers(step.recipe).length), [5, 3, 1, 0]);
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
    assert.deepEqual(scored?.map(entry => entry.row.ticker), ['1', '3'], '선행 PBR 조건은 순위에 영향을 주지 않는다');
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
