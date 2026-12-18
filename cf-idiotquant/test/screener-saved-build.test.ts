import assert from 'node:assert/strict';
import test from 'node:test';
import { discoveryCode, EMPTY_RECIPE, PROGRESSION_RECIPE, readDiscoveryCode, switchStrategy } from '@/app/(screener)/screener/discovery';
import { readSavedScreenerBuild, readScreenerBuildSubmission, readStoredScreenerBuild, SCREENER_BUILD_GENERATION, storedScreenerBuildCode } from '@/app/(screener)/screener/savedBuild';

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

test('기존 계정 빌드는 초기화하고 새로 저장한 진행 내역만 복원한다', () => {
    const old = { code: discoveryCode('KR', switchStrategy(EMPTY_RECIPE, 'low_pbr')), view: 'KR' as const };
    const current = { code: discoveryCode('US', { ...PROGRESSION_RECIPE, build: { ...PROGRESSION_RECIPE.build, pbr: 2 } }), view: 'both' as const };
    assert.equal(readStoredScreenerBuild(old), null);
    assert.equal(readStoredScreenerBuild(current), null);
    assert.equal(readScreenerBuildSubmission(current), null);
    assert.equal(readScreenerBuildSubmission({ ...current, generation: 'v3' }), null);
    assert.deepEqual(readScreenerBuildSubmission({ ...current, generation: SCREENER_BUILD_GENERATION }), current);
    assert.deepEqual(readStoredScreenerBuild({ ...current, code: storedScreenerBuildCode(current) }), current);
    assert.equal(readStoredScreenerBuild({ ...current, code: `${SCREENER_BUILD_GENERATION}:invalid` }), null);
    assert.ok(readDiscoveryCode(old.code));
});
