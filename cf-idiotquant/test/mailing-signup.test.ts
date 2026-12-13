import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_MAILING_PREFERENCE, mailingPreference, mailingSignupPath, parseMailingPreference, readMailingNext, readMailingPreference } from '../lib/mailingPreferences.ts';

test('로그인 뒤 돌아올 주소가 찍은 빌드와 자동 신청 표시를 그대로 싣는다', () => {
    const url = new URL(mailingSignupPath(DEFAULT_MAILING_PREFERENCE), 'https://idiotquant.com');
    assert.equal(url.pathname, '/mailing');
    assert.equal(readMailingPreference(url.searchParams.get('preference')), DEFAULT_MAILING_PREFERENCE);
    assert.equal(url.searchParams.get('subscribe'), '1');
    assert.equal(url.searchParams.has('next'), false);
});

test('유료를 고르면 신청 뒤 이어 갈 결제 주소를 함께 싣는다', () => {
    const url = new URL(mailingSignupPath(DEFAULT_MAILING_PREFERENCE, '/billing?plan=3m'), 'https://idiotquant.com');
    assert.equal(readMailingNext(url.searchParams.get('next')), '/billing?plan=3m');
});

test('이어 갈 주소는 결제·분석 화면만 받는다', () => {
    for (const ok of ['/billing', '/billing?cycle=annual', '/analyze']) assert.equal(readMailingNext(ok), ok);
    for (const bad of ['https://evil.example', '//evil.example', '/billing#x', '/admin', '/billing?x=<a>', null, 3]) {
        assert.equal(readMailingNext(bad), null, String(bad));
    }
});

test('후보 수 옆 기준일은 스캔 자료의 가장 늦은 날짜를 MM.DD 로 줄인다', async () => {
    const { latestScanDate } = await import('../lib/server/mailingScan.ts');
    const { shortScanDate } = await import('../lib/mailingPreferences.ts');
    const date = latestScanDate([{ scan_date: '2026-12-08' }, { scan_date: '20261209' }, { scan_date: '' }, {}]);
    assert.equal(date, '20261209');
    assert.equal(shortScanDate(date), '12.09');
    assert.equal(latestScanDate([{}]), null);
    assert.equal(shortScanDate(null), null);
    assert.equal(shortScanDate('2026-12'), null);
});

test('scan date older than the 15-day cycle reads as stale', async () => {
    const { scanAgeDays, STALE_SCAN_DAYS } = await import('../lib/mailingPreferences.ts');
    const now = Date.parse('2026-12-10T03:00:00Z'); // 12.10 12:00 KST
    assert.equal(scanAgeDays('20261111', now), 29);
    assert.ok(scanAgeDays('20261111', now)! > STALE_SCAN_DAYS);
    assert.equal(scanAgeDays('20261126', now), 14);
    assert.equal(scanAgeDays('20261209', Date.parse('2026-12-09T15:30:00Z')), 1, 'KST 자정이 지나면 하루가 지난다');
    assert.equal(scanAgeDays(null, now), null);
});

test('얼리액세스를 고르면 메일 신청 뒤 얼리액세스 시작으로 이어 간다', async () => {
    const { earlyAccessStartPath } = await import('../lib/researchAccess.ts');
    const url = new URL(mailingSignupPath(DEFAULT_MAILING_PREFERENCE, earlyAccessStartPath()), 'https://idiotquant.com');
    assert.equal(readMailingNext(url.searchParams.get('next')), earlyAccessStartPath());
});

test('메일 조건은 꺼 둔 스킬을 담아 저장하고 그대로 다시 읽는다', () => {
    const { build } = parseMailingPreference('KR,US:210000000000000')!;
    const preference = mailingPreference(['US', 'KR'], build, { pbr: 0 });
    assert.equal(preference, 'KR,US:210000000000000.100000000000000');
    assert.deepEqual(parseMailingPreference(preference), { markets: ['KR', 'US'], build, applied: { pbr: 0 } });
    assert.equal(mailingPreference(['KR'], build, { pbr: 1 }), 'KR:210000000000000.200000000000000', '1레벨로 적용');
    assert.deepEqual(parseMailingPreference(DEFAULT_MAILING_PREFERENCE)?.applied, {});
});
