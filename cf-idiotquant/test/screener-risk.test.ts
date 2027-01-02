import { test } from 'node:test';
import assert from 'node:assert/strict';
import { screenerRisks } from '@/app/(screener)/screener/risk';
import { applyFilters } from '@/app/(screener)/screener/filters';
import { PROGRESSION_RECIPE, PROGRESSION_SKILLS, applyDiscovery, applyDiscoveryLevel, discoveryCode, discoverySkillsFor, readDiscoveryCode, withStar } from '@/app/(screener)/screener/discovery';
import { EMPTY_STAR, allocateStar, type StarNodeId } from '@/app/(screener)/screener/starBuild';
import { emptyFilters } from './screener-empty-filters.ts';

const annual = (values: unknown[], years = [2025, 2024, 2023]) => values.map((value, i) => ({ fiscal_year: years[i], value }));
const us = (over = {}) => ({ country: 'US', scan_date: '20261117', market_cap: 100_000_000, ...over });

test('중국 소재 소형주: 상장 시장과 본사 소재지를 구별하고 ADR·이름을 근거로 삼지 않는다', () => {
    assert.equal(screenerRisks(us({ headquarters_country: 'CN' })).chinaSmall, true);
    assert.equal(screenerRisks(us({ headquarters_country: 'CN', market_cap: 300_000_000 })).chinaSmall, false);
    assert.equal(screenerRisks(us({ headquarters_country: 'US', name: 'China ADR' })).chinaSmall, false);
    assert.equal(screenerRisks(us({ headquarters_country: 'HK' })).chinaSmall, true, '홍콩 본사도 중국 기업으로 본다');
    assert.equal(screenerRisks(us({ name: 'China ADR' })).chinaSmall, null);
    assert.equal(screenerRisks(us({ headquarters_country: 'CN', market_cap: null })).chinaSmall, null);
    assert.equal(screenerRisks({ headquarters_country: 'CN' }, 'KR').chinaSmall, false);
});

test('저유동성: 시장별 단위, 0, 경계값, 미수집을 구별한다', () => {
    for (const [country, limit] of [['KR', 300_000_000], ['US', 100_000]] as const) {
        assert.equal(screenerRisks({ country, acml_tr_pbmn: 0 }).lowLiquidity, true);
        assert.equal(screenerRisks({ country, acml_tr_pbmn: limit - 1 }).lowLiquidity, true);
        assert.equal(screenerRisks({ country, acml_tr_pbmn: limit }).lowLiquidity, false);
        for (const value of [null, undefined, '', ' ', -1, 'NaN']) {
            assert.equal(screenerRisks({ country, acml_tr_pbmn: value }).lowLiquidity, null);
        }
    }
});

test('지속 소진: 최근 3개 연도 연속 음수만 판별하고 누락·중복·오래된 자료는 미확인이다', () => {
    const check = (history: unknown) => screenerRisks(us({ operating_cash_flow_history: history })).cashBurn;
    assert.equal(check(annual([-1, -2, -3])), true);
    assert.equal(check(annual([-1, 0, -3])), false);
    assert.equal(check(annual([-1, 2, -3])), false);
    for (const history of [[], annual([-1, null, -3]), annual([-1, '', -3]), annual([-1, -2, -3], [2025, 2025, 2023]), annual([-1, -2, -3], [2025, 2023, 2022]), annual([-1, -2, -3], [2022, 2021, 2020])]) {
        assert.equal(check(history), null);
    }
});

test('위험 제외는 확인된 대상만 제거하고 미확인과 해제 상태를 보존한다', () => {
    const filters = emptyFilters('US');
    const unknown = us({ ticker: 'UNKNOWN' });
    const china = us({ ticker: 'CN', headquarters_country: 'CN' });
    const liquid = us({ ticker: 'LIQ', acml_tr_pbmn: 1_000_000 });
    const illiquid = us({ ticker: 'LOW', acml_tr_pbmn: 0 });
    const burn = us({ ticker: 'BURN', operating_cash_flow_history: annual([-1, -2, -3]) });
    const list = [unknown, china, liquid, illiquid, burn];
    assert.deepEqual(applyFilters(list, filters), list);
    assert.deepEqual(applyFilters(list, { ...filters, excludeChinaSmall: true }), [unknown, liquid, illiquid, burn]);
    assert.deepEqual(applyFilters(list, { ...filters, excludeLowLiquidity: true }), [unknown, china, liquid, burn]);
    assert.deepEqual(applyFilters(list, { ...filters, excludeCashBurn: true }), [unknown, china, liquid, illiquid]);
    assert.deepEqual(applyFilters(list, { ...filters, excludeChinaSmall: true, excludeLowLiquidity: true, excludeCashBurn: true }), [unknown, liquid]);
});

const reach = (land: string) => withStar(PROGRESSION_RECIPE, allocateStar(EMPTY_STAR, land as StarNodeId, 20));
const only = (land: string) => {
    const recipe = reach(land), condition = land.split('.')[0];
    return PROGRESSION_SKILLS.filter(skill => skill.id !== condition && recipe.build[skill.id]).reduce((next, skill) => applyDiscoveryLevel(next, skill.id, 0), recipe);
};
const tickers = (rows: Record<string, unknown>[], country: 'KR' | 'US', land: string) => applyDiscovery(rows, country, only(land)).map(row => row.ticker);

test('자본 부족 제외: 국내는 완전자본잠식, 미국은 주주자본 250만 달러 미만을 빼고 미확인은 남긴다', () => {
    const kr = (ticker: string, bps: number | null) => ({ ticker, country: 'KR', last_price: 1000, market_cap: 500, bps });
    assert.deepEqual(tickers([kr('GONE', -10), kr('THIN', 1), kr('UNKNOWN', null), kr('ZERO', 0)], 'KR', 'equity.1'), ['THIN', 'UNKNOWN', 'ZERO']);
    const usd = (ticker: string, bps: number | null) => ({ ticker, country: 'US', last_price: 2, market_cap: 10_000_000, bps });
    assert.deepEqual(tickers([usd('NEG', -1), usd('LOW', .49), usd('USOK', .5), usd('UNKNOWN', 0)], 'US', 'equity.1'), ['USOK', 'UNKNOWN']);
});

test('낮은 주가 제외: 미국은 1달러와 5달러를 경계로 빼고 국내에는 적용하지 않는다', () => {
    const at = (ticker: string, last_price: number, country = 'US') => ({ ticker, country, last_price, market_cap: 1e9, bps: 10 });
    const rows = [at('P099', .99), at('P1', 1), at('P499', 4.99), at('P5', 5)];
    assert.deepEqual(tickers(rows, 'US', 'price.1'), ['P1', 'P499', 'P5']);
    assert.deepEqual(tickers(rows, 'US', 'price.2'), ['P5']);
    assert.deepEqual(tickers([at('WON', .5, 'KR')], 'KR', 'price.2'), ['WON']);
    assert.ok(!discoverySkillsFor('KR', null, true).some(skill => skill.id === 'price'));
});

test('위험 땅을 찍은 빌드는 공유 코드로 되살아나고, 찍지 않은 빌드의 코드는 예전과 같다', () => {
    for (const land of ['equity.1', 'price.2']) {
        const recipe = only(land), code = discoveryCode('US', recipe);
        const read = readDiscoveryCode(code);
        assert.deepEqual(read?.recipe.nodes, recipe.nodes);
        assert.deepEqual(read?.recipe.applied, recipe.applied);
    }
    const old = `6.k.${'1'.padEnd(19, '0')}.${'0'.repeat(17)}`;
    const read = readDiscoveryCode(old)!;
    assert.equal(discoveryCode(read.country, read.recipe), old);
});

test('꺼 둔 위험 조건은 종목을 빼지 않고, 끈 상태가 코드에 남는다', () => {
    const off = applyDiscoveryLevel(only('equity.1'), 'equity', 0);
    const gone = { ticker: 'GONE', country: 'KR', last_price: 1000, market_cap: 500, bps: -10 };
    assert.equal(applyDiscovery([gone], 'KR', off).length, 1);
    assert.equal(readDiscoveryCode(discoveryCode('KR', off))?.recipe.applied?.equity, 0);
});
