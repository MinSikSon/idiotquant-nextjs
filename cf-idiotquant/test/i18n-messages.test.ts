import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

test('ko·en·ja 사전의 키와 자리표시자가 맞는다', () => {
    const run = spawnSync(process.execPath, [new URL('../scripts/i18n-check.mjs', import.meta.url).pathname, '--dict'], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stdout + run.stderr);
});
