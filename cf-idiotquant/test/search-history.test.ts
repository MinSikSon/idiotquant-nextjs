import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { asyncThunkCreator, buildCreateSlice } from '@reduxjs/toolkit';
import ts from 'typescript';

function slice() {
  const output = { exports: {} as any };
  const script = ts.transpileModule(readFileSync(new URL('../lib/features/searchHistory/searchHistorySlice.tsx', import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  runInNewContext(script, {
    exports: output.exports, module: output,
    require: (name: string) => name === '@/lib/createAppSlice' ? { createAppSlice: buildCreateSlice({ creators: { asyncThunk: asyncThunkCreator } }) } : {},
  });
  return output.exports.searchHistorySlice;
}

test('같은 종목을 다시 찾으면 최근 검색에 한 번만 남고 맨 뒤로 간다', () => {
  const { reducer, actions } = slice();
  let state = reducer(undefined, { type: 'init' });
  for (const ticker of ['MSFT', 'PXLW', 'MSFT']) state = reducer(state, actions.addKrMarketHistory(ticker));
  assert.deepEqual(Array.from(state.krMarketHistory), ['PXLW', 'MSFT']);
});
