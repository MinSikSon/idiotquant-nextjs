import test from 'node:test';
import assert from 'node:assert/strict';
import { formatKrw } from '../i18n/money.ts';

test('영어는 큰 금액을 M·B 로 줄인다', () => {
    assert.equal(formatKrw(262_620_000, 'en'), '₩262.62M');
    assert.equal(formatKrw(1_200_000_000, 'en'), '₩1.2B');
    assert.equal(formatKrw(5_000, 'en'), '₩5,000');
    assert.equal(formatKrw(-30_000, 'en'), '-₩30,000');
    assert.equal(formatKrw(30_000, 'en', { signed: true }), '+₩30,000');
});

test('일본어는 億·万 단위에 ウォン 을 붙인다', () => {
    assert.equal(formatKrw(262_620_000, 'ja'), '2億6,262万ウォン');
    assert.equal(formatKrw(130_000_000, 'ja'), '1億3,000万ウォン');
    assert.equal(formatKrw(500_000, 'ja'), '50万ウォン');
    assert.equal(formatKrw(512_345, 'ja'), '51万2,345ウォン');
    assert.equal(formatKrw(9_800, 'ja'), '9,800ウォン');
    assert.equal(formatKrw(0, 'ja'), '0ウォン');
    assert.equal(formatKrw(262_615_000, 'ja'), '2億6,262万ウォン');
    assert.equal(formatKrw(199_995_000, 'ja'), '2億ウォン');
});
