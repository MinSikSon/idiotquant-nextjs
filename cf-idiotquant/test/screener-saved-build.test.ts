import assert from 'node:assert/strict';
import test from 'node:test';
import { discoveryCode, EMPTY_RECIPE, readDiscoveryCode, switchStrategy } from '@/app/(screener)/screener/discovery';
import { readSavedScreenerBuild } from '@/app/(screener)/screener/savedBuild';

test('계정에 저장한 빌드는 공유 링크와 같은 코드와 보던 시장으로 되돌아온다', () => {
    const recipe = switchStrategy(EMPTY_RECIPE, 'low_pbr');
    const saved = readSavedScreenerBuild({ code: discoveryCode('US', recipe), view: 'both' });
    assert.equal(saved?.view, 'both');
    assert.deepEqual(readDiscoveryCode(saved!.code), { country: 'US', recipe });
});

test('빌드 코드나 시장이 맞지 않으면 저장하지 않는다', () => {
    const code = discoveryCode('KR', EMPTY_RECIPE);
    assert.equal(readSavedScreenerBuild({ code, view: 'JP' }), null);
    assert.equal(readSavedScreenerBuild({ code: 'not-a-build', view: 'KR' }), null);
    assert.equal(readSavedScreenerBuild(null), null);
    assert.deepEqual(readSavedScreenerBuild({ code, view: 'KR' }), { code, view: 'KR' });
});
