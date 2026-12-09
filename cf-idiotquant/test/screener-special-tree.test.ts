import assert from 'node:assert/strict';
import test from 'node:test';
import { applyFilters, GROUP_DEFAULTS, type ScreenerFilters } from '../app/(screener)/screener/filters.ts';
import { BUILD_MAX_POINTS, BUILD_POINTS, EMPTY_BUILD, SKILLS, buildDigits, buildFilters, canRaise, raise, readBuildDigits, spentPoints, type Build, type SkillId } from '../app/(screener)/screener/build.ts';
import { buildWords, type BuildTranslate } from '../app/(screener)/screener/buildWords.ts';
import en from '../messages/en.json' with { type: 'json' };

const climb = (steps: SkillId[]) => steps.reduce((build, id) => raise(build, id), EMPTY_BUILD);
const us = (over = {}) => ({ country: 'US', scan_date: '20261208', market_cap: 1_000_000_000, eps: 1, per: 10, pbr: 1, ...over });
const base = (country: 'KR' | 'US') => ({ ...Object.assign({}, ...Object.values(GROUP_DEFAULTS)), country, strategies: new Set(), q: '' }) as ScreenerFilters;

test('특수 트리는 우선주 → 지주사·ADR → 중국 기업 순서로 열린다', () => {
    assert.equal(canRaise(EMPTY_BUILD, 'adr'), false);
    assert.equal(canRaise(EMPTY_BUILD, 'holding'), false);
    const opened = climb(['preferred']);
    assert.equal(canRaise(opened, 'holding'), true);
    assert.equal(canRaise(opened, 'china'), false, '중국 기업은 ADR 제외가 먼저다');
    const china = climb(['preferred', 'adr', 'china', 'china']);
    assert.equal(china.china, 2);
});

test('특수 트리 전의 11자리 빌드는 새 스킬을 0으로 채워 읽고, 다른 자릿수는 받지 않는다', () => {
    const legacy = readBuildDigits('10010000000');
    assert.deepEqual(legacy, { ...EMPTY_BUILD, pbr: 1, profit: 1 });
    assert.equal(buildDigits(legacy!).length, SKILLS.length);
    assert.deepEqual(readBuildDigits(buildDigits(climb(['preferred', 'adr']))), climb(['preferred', 'adr']));
    assert.equal(readBuildDigits('100100000000'), null);
    assert.equal(readBuildDigits(`${'0'.repeat(SKILLS.length - 2)}10`), null, '선행 스킬(우선주·ADR) 없이 중국 기업을 찍은 코드');
});

test('중국 기업 1레벨은 소형주만, 2레벨은 모두 빼고, ADR·중국 조건은 국내 종목을 건드리지 않는다', () => {
    const small = us({ ticker: 'CNS', headquarters_country: 'CN', market_cap: 100_000_000 });
    const large = us({ ticker: 'CNL', headquarters_country: 'CN' });
    const local = us({ ticker: 'USA', headquarters_country: 'US' });
    const adr = us({ ticker: 'ADRX', name: 'Foo American Depositary Shares', headquarters_country: 'DE' });
    const list = [small, large, local, adr];
    const pick = (steps: SkillId[]) => applyFilters(list, { ...base('US'), ...buildFilters(climb(steps), 'US') }).map(row => row.ticker);
    assert.deepEqual(pick(['preferred', 'adr']), ['CNS', 'CNL', 'USA']);
    assert.deepEqual(pick(['preferred', 'adr', 'china']), ['CNL', 'USA']);
    assert.deepEqual(pick(['preferred', 'adr', 'china', 'china']), ['USA']);

    const kr = [{ ticker: '005930', name: '삼성전자', market_cap: 1000, eps: 1, per: 10, pbr: 1, headquarters_country: 'CN' }];
    assert.deepEqual(applyFilters(kr, { ...base('KR'), ...buildFilters(climb(['preferred', 'adr', 'china', 'china']), 'KR') }), kr);
});

test('중국 기업 스킬은 레벨마다 다른 문구를 읽는다', () => {
    const words = buildWords(((key: string) => key.split('.').reduce<any>((node, part) => node?.[part], en.investmentBuild) ?? key) as BuildTranslate, 'US');
    const china = SKILLS.find(skill => skill.id === 'china')!;
    assert.equal(words.levelLabel(china, 0), 'Exclude Chinese companies under $300M');
    assert.equal(words.levelLabel(china, 1), 'Exclude all Chinese companies');
});

test('업적으로 늘어난 포인트만큼 더 찍고, 저장된 빌드는 최대 16포인트까지 읽는다', () => {
    const ten = climb(['pbr', 'pbr', 'pbr', 'profit', 'roe', 'roe', 'roe', 'clean', 'mktcap', 'mktcap']);
    assert.equal(spentPoints(ten), BUILD_POINTS);
    assert.equal(canRaise(ten, 'preferred'), false, '기본은 10포인트');
    assert.equal(canRaise(ten, 'preferred', 11), true);
    const sixteen = ['preferred', 'adr', 'china', 'china', 'holding', 'mktcap'].reduce<Build>((build, id) => raise(build, id as SkillId, BUILD_MAX_POINTS), ten);
    assert.equal(spentPoints(sixteen), BUILD_MAX_POINTS);
    assert.deepEqual(readBuildDigits(buildDigits(sixteen)), sixteen);
    assert.equal(readBuildDigits(buildDigits({ ...sixteen, liquid: 1 })), null, '17포인트는 받지 않는다');
});
