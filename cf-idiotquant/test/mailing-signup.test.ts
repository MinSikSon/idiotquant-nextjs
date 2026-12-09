import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_MAILING_PREFERENCE, mailingSignupPath, readMailingNext, readMailingPreference } from '../lib/mailingPreferences.ts';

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
