import assert from 'node:assert/strict';
import test from 'node:test';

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
