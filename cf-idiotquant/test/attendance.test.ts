import test from 'node:test';
import assert from 'node:assert/strict';
import { ATTENDANCE_XP, MAX_ATTENDANCE_POINTS, attendanceLevel, daysToNextLevel } from '../lib/attendance.ts';

const afterDays = (days: number) => attendanceLevel(days * ATTENDANCE_XP);

test('출석하지 않은 계정은 Lv.1이고 포인트가 없다', () => {
    assert.deepEqual(attendanceLevel(0), { level: 1, xp: 0, need: 20, points: 0, nextBonus: 10 });
});

test('레벨이 오를 때마다 1포인트, 10레벨 단위는 5포인트를 준다', () => {
    assert.equal(afterDays(2).level, 2);
    assert.equal(afterDays(2).points, 1);
    assert.equal(afterDays(16).level, 9);
    assert.equal(afterDays(16).points, 8);
    assert.equal(afterDays(18).level, 10);
    assert.equal(afterDays(18).points, 13);
    assert.equal(afterDays(21).level, 11);
    assert.equal(afterDays(21).points, 14);
});

test('레벨 구간마다 필요한 출석일이 늘어난다', () => {
    assert.equal(daysToNextLevel(afterDays(18)), 3);
    assert.equal(afterDays(48).level, 20);
    assert.equal(afterDays(198).level, 50);
});

test('Lv.99에서 멈추고 레벨 포인트는 134가 최대다', () => {
    assert.equal(afterDays(636).level, 98);
    const max = afterDays(637);
    assert.deepEqual(max, { level: 99, xp: 0, need: 0, points: 134, nextBonus: null });
    assert.deepEqual(afterDays(5000), max);
    assert.equal(MAX_ATTENDANCE_POINTS, 134);
});

test('Lv.90을 넘으면 다음 보너스 레벨이 없다', () => {
    assert.equal(afterDays(17).nextBonus, 10);
    assert.equal(afterDays(538).level, 90);
    assert.equal(afterDays(538).nextBonus, null);
});
