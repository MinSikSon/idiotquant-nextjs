import assert from 'node:assert/strict';
import test from 'node:test';
import { discoveryCode, EMPTY_RECIPE, PROGRESSION_RECIPE, applyDiscoveryLevel, readDiscoveryCode, switchStrategy, takeStar } from '@/app/(screener)/screener/discovery';
import { readDraftBase, readOwnScreenerBuild, readSavedScreenerBuild, readScreenerBuildSubmission, readStoredScreenerBuild, savedSinceDraft, saveStateOf, SCREENER_BUILD_GENERATION, storedScreenerBuildCode } from '@/app/(screener)/screener/savedBuild';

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

test('주소의 빌드가 이 기기에 저장한 내 빌드와 같을 때만 내 빌드로 본다', () => {
    const recipe = takeStar(PROGRESSION_RECIPE, 'pbr.4', 60, 'KR');
    const code = discoveryCode('KR', recipe);
    const switchedOff = discoveryCode('KR', applyDiscoveryLevel(recipe, 'pbr', 0));
    assert.deepEqual(readOwnScreenerBuild({ code, view: 'both' }, code), { code, view: 'both' });
    assert.deepEqual(readOwnScreenerBuild({ code: switchedOff, view: 'KR' }, switchedOff), { code: switchedOff, view: 'KR' });
    assert.equal(readOwnScreenerBuild({ code: switchedOff, view: 'KR' }, code), null);
    assert.equal(readOwnScreenerBuild(null, code), null);
    assert.equal(readOwnScreenerBuild({ code, view: 'KR' }, null), null);
});

test('예전 지도에서 저장한 빌드는 고치기 전까지 저장된 상태로 본다', () => {
    for (const old of ['4.k.f0v300000g700ofo300.10000000000000000.contrarian', '4.u.0c0020000g00080o183.00000000000000000', '5.k.10v100000of0000100033.10000000000000000']) {
        const saved = readStoredScreenerBuild({ code: `${SCREENER_BUILD_GENERATION}:${old}`, view: 'both' })!;
        const { country, recipe } = readDiscoveryCode(old)!;
        const draft = { code: discoveryCode(country, recipe), view: 'both' as const };
        assert.equal(saveStateOf(undefined, saved, draft), 'unchanged');
        assert.deepEqual(readOwnScreenerBuild({ code: old, view: 'both' }, old), draft);
    }
});

test('다른 기기에서 새로 저장했을 때만 이 기기의 초안 대신 계정 빌드를 쓴다', () => {
    const base = { code: discoveryCode('KR', takeStar(PROGRESSION_RECIPE, 'pbr.1', 60, 'KR')), view: 'KR' } as const;
    const draft = { code: discoveryCode('KR', takeStar(PROGRESSION_RECIPE, 'pbr.4', 60, 'KR')), view: 'KR' } as const;
    const stored = JSON.parse(JSON.stringify({ ...draft, base }));
    assert.equal(savedSinceDraft(readDraftBase(stored), base), false);
    assert.equal(savedSinceDraft(readDraftBase(stored), draft), true);
    assert.equal(savedSinceDraft(readDraftBase(stored), { ...base, view: 'both' }), true);
    assert.equal(savedSinceDraft(readDraftBase(draft), base), true);
    assert.equal(savedSinceDraft(readDraftBase(null), base), true);
});
