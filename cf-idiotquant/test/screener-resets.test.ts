// 판정 — **빌드 초기화는 하루 정한 횟수만 된다.** 비로그인 1 · 무료 회원 3 · 얼리액세스·유료 5, 한국 자정에 다시 찬다.

import test from 'node:test';
import assert from 'node:assert/strict';
import { RESET_LIMITS, guestResetsUsed, kstDay, resetLimit } from '../app/(screener)/screener/resets';

test('하루 초기화 횟수는 비로그인 1 · 무료 회원 3 · 얼리액세스·유료 5', () => {
    assert.equal(resetLimit('signed-out'), 1);
    assert.equal(resetLimit('early-access-required'), 3);
    assert.equal(resetLimit('subscription-required'), 3);
    assert.equal(resetLimit('unavailable'), 3);
    assert.equal(resetLimit('granted'), 5);
    assert.deepEqual(RESET_LIMITS, { guest: 1, member: 3, paid: 5 });
});

test('날짜는 한국 자정에 바뀐다', () => {
    assert.equal(kstDay(Date.parse('2026-12-13T14:59:59Z')), '2026-12-13');
    assert.equal(kstDay(Date.parse('2026-12-13T15:00:00Z')), '2026-12-14');
});

test('비로그인 기록은 오늘 날짜일 때만 센다', () => {
    assert.equal(guestResetsUsed(JSON.stringify({ day: '2026-12-14', used: 1 }), '2026-12-14'), 1);
    assert.equal(guestResetsUsed(JSON.stringify({ day: '2026-12-13', used: 1 }), '2026-12-14'), 0);
    assert.equal(guestResetsUsed(null, '2026-12-14'), 0);
    assert.equal(guestResetsUsed('{broken', '2026-12-14'), 0);
});
