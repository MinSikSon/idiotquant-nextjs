import assert from 'node:assert/strict';
import test from 'node:test';
import { saveStateOf } from '@/app/(screener)/screener/savedBuild';

const saved = { code: 'a', view: 'KR' } as const;

test('저장한 빌드와 지도가 같을 때만 저장됨으로 보인다', () => {
    assert.equal(saveStateOf(undefined, saved, saved), 'unchanged');
    assert.equal(saveStateOf(undefined, saved, { code: 'b', view: 'KR' }), undefined);
    assert.equal(saveStateOf(undefined, saved, { code: 'a', view: 'both' }), undefined);
    assert.equal(saveStateOf(undefined, null, saved), undefined);
});

test('저장 직후 땅을 더 점령하면 저장했다는 표시를 거두고 다시 저장할 수 있다', () => {
    assert.equal(saveStateOf('saving', null, saved), 'saving');
    assert.equal(saveStateOf('saved', saved, saved), 'saved');
    assert.equal(saveStateOf('saved', saved, { code: 'b', view: 'KR' }), undefined);
});
