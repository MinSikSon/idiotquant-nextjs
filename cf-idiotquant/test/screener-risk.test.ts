import { test } from 'node:test';
import assert from 'node:assert/strict';
import { screenerRisks } from '@/app/(screener)/screener/risk';
import { applyFilters } from '@/app/(screener)/screener/filters';
import { PROGRESSION_RECIPE, PROGRESSION_SKILLS, applyDiscovery, applyDiscoveryLevel, discoveryCode, discoverySkillsFor, hiddenOnMap, readDiscoveryCode, starCost, withStar } from '@/app/(screener)/screener/discovery';
import { EMPTY_STAR, allocateStar, type StarNodeId } from '@/app/(screener)/screener/starBuild';
import { emptyFilters } from './screener-empty-filters.ts';
import { createTranslator } from 'next-intl';
import { buildWords } from '@/app/(screener)/screener/buildWords';
import koMessages from '@/messages/ko.json' with { type: 'json' };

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

test('자본 위험 땅: 국내는 자본잠식률 50% 이상, 미국은 주주자본 250만 달러 미만을 빼고 미확인은 남긴다', () => {
    const kr = (ticker: string, bps: number | null, total_equity?: number) => ({ ticker, country: 'KR', last_price: 1000, market_cap: 500, bps, risk_financials: total_equity === undefined ? null : { capital_stock: 10, total_equity } });
    assert.deepEqual(tickers([kr('GONE', -10), kr('HALF', 1, 5), kr('LESS', 1, 5.1), kr('UNKNOWN', null), kr('ZERO', 0)], 'KR', 'equity.1'), ['LESS', 'UNKNOWN', 'ZERO']);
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

const kr = (ticker: string, figures: object | null, current_assets: number | null = 100) =>
    ({ ticker, country: 'KR', last_price: 1000, market_cap: 500, bps: 10, current_assets, risk_financials: figures });

test('유동비율·영업적자·매출·자본잠식 제외: 분석 화면과 같은 경계로 빼고 값이 없으면 남긴다', () => {
    const unknown = [kr('NONE', null), kr('NULLS', { current_liabilities: null, capital_stock: null, total_equity: null, revenue: null, operating_income: null })];
    const left = (land: string, rows: Record<string, unknown>[]) => tickers([...rows, ...unknown], 'KR', land).filter(ticker => ticker !== 'NONE' && ticker !== 'NULLS');
    assert.deepEqual(left('ratio.1', [kr('SHORT', { current_liabilities: 101 }), kr('EVEN', { current_liabilities: 100 }), kr('NO_ASSETS', { current_liabilities: 100 }, null)]), ['EVEN', 'NO_ASSETS']);
    assert.deepEqual(left('operating.1', [kr('LOSS', { operating_income: -0.1 }), kr('ZERO', { operating_income: 0 })]), ['ZERO']);
    assert.deepEqual(left('revenue.1', [kr('R49', { revenue: 49.9 }), kr('R50', { revenue: 50 }), kr('R99', { revenue: 99 })]), ['R50', 'R99']);
    assert.deepEqual(left('revenue.2', [kr('R99', { revenue: 99 }), kr('R100', { revenue: 100 })]), ['R100']);
    assert.deepEqual(left('impaired.1', [kr('HALF', { capital_stock: 10, total_equity: 5 }), kr('LESS', { capital_stock: 10, total_equity: 5.1 }), kr('GONE', { capital_stock: 10, total_equity: -1 })]), ['LESS']);
    for (const land of ['ratio.1', 'operating.1', 'revenue.2', 'impaired.1']) assert.deepEqual(tickers(unknown, 'KR', land), ['NONE', 'NULLS'], land);
});

test('국내 지도는 자본잠식 땅을 하나만 보이고, 이미 점령한 땅은 그대로 둔다', () => {
    assert.ok(hiddenOnMap(PROGRESSION_RECIPE, 'KR').has('impaired'));
    assert.ok(!hiddenOnMap(PROGRESSION_RECIPE, 'KR').has('equity'));
    assert.equal(starCost(PROGRESSION_RECIPE, 'impaired.1', 'KR'), null);
    assert.ok(!hiddenOnMap(only('impaired.1'), 'KR').has('impaired'));
    const ko = (country: 'KR' | 'US') => buildWords(createTranslator({ locale: 'ko', messages: koMessages, namespace: 'discovery' }) as never, country);
    const equity = PROGRESSION_SKILLS.find(skill => skill.id === 'equity')!;
    assert.deepEqual([ko('KR').skillName('equity'), ko('KR').levelLabel(equity, 0)], ['자본잠식 제외', '자본잠식률 50% 이상 제외']);
    assert.deepEqual([ko('US').skillName('equity'), ko('US').levelLabel(equity, 0)], ['자본 부족 제외', '주주자본 250만 달러 이상']);
});

test('국내 전용 위험 땅은 미국 지도에 없고 미국 종목을 빼지 않는다', () => {
    const shown = new Set(discoverySkillsFor('US', null, true).map(skill => skill.id));
    for (const id of ['ratio', 'operating', 'revenue', 'impaired'] as const) assert.ok(!shown.has(id), id);
    const stock = { ticker: 'US', country: 'US', last_price: 10, market_cap: 1e9, bps: 10, current_assets: 1, risk_financials: { revenue: 1, operating_income: -1, current_liabilities: 9 } };
    for (const land of ['ratio.1', 'operating.1', 'revenue.2', 'impaired.1']) assert.deepEqual(tickers([stock], 'US', land), ['US'], land);
});

test('국내 전용 땅을 더하기 전에 저장한 코드는 한 글자도 바뀌지 않고 열린다', () => {
    for (const code of [
        '6.k.000000000800000k6001.00000000000000000', '6.k.000000000800000k6001.0000000000000000010', '6.u.00006000000000000064.00000000000000000',
        '6.u.00006000000000000064.0000000000000000001', '6.u.00006000000000000062.00000000000000000', '6.k.004000508000000000g.00000000000000000',
    ]) {
        const read = readDiscoveryCode(code);
        assert.ok(read, code);
        assert.equal(discoveryCode(read.country, read.recipe), code);
    }
});

test('국내 전용 땅을 찍거나 끈 빌드도 공유 코드로 되살아난다', () => {
    for (const land of ['ratio.1', 'operating.1', 'revenue.1', 'revenue.2', 'impaired.1']) {
        const recipe = only(land), off = applyDiscoveryLevel(recipe, land.split('.')[0] as never, 0);
        for (const saved of [recipe, off]) {
            const read = readDiscoveryCode(discoveryCode('KR', saved));
            assert.deepEqual(read?.recipe.nodes, saved.nodes, land);
            assert.deepEqual(read?.recipe.applied, saved.applied, land);
        }
    }
});
