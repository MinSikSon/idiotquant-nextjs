import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import ts from 'typescript';
import * as attendance from '@/lib/attendance';

const script = ts.transpileModule(readFileSync(new URL('../components/attendance.tsx', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
}).outputText;

async function checkIn(response: { ok: boolean; json?: () => Promise<unknown> }) {
  const output = { exports: {} as any };
  const effects: (() => void)[] = [];
  const session = { userId: 'member' };
  const modules: Record<string, unknown> = {
    react: {
      useEffect: (effect: () => void) => { effects.push(effect); },
      useState: (value: unknown) => [value, () => {}],
      useSyncExternalStore: (_: unknown, read: () => unknown) => read(),
    },
    'react/jsx-runtime': { jsx: () => null, jsxs: () => null },
    'next/link': { __esModule: true, default: () => null },
    'next-auth/react': { useSession: () => ({ data: { user: { id: session.userId } } }) },
    'next-intl': { useTranslations: () => (key: string) => key },
    '@/lib/attendance': attendance,
  };
  runInNewContext(script, { exports: output.exports, module: output, require: (name: string) => modules[name], fetch: async () => response });
  const read = () => ({ level: output.exports.useAttendance()?.level ?? null, settled: output.exports.useAttendanceSettled() });
  const before = read();
  output.exports.AttendanceCheckIn();
  effects.forEach(effect => effect());
  await new Promise(resolve => setImmediate(resolve));
  const after = read();
  session.userId = 'someone-else';
  return { before, after, otherAccount: read() };
}

test('출석 요청이 실패하면 Lv.1 대신 레벨 없이 확인이 끝난 상태가 된다', async () => {
  const { before, after } = await checkIn({ ok: false });
  assert.deepEqual(before, { level: null, settled: false });
  assert.deepEqual(after, { level: null, settled: true });
});

test('출석 요청이 성공하면 그 계정에만 레벨을 알려준다', async () => {
  const { after, otherAccount } = await checkIn({ ok: true, json: async () => ({ xp: 250, gained: 0 }) });
  assert.deepEqual(after, { level: 12, settled: true });
  assert.deepEqual(otherAccount, { level: null, settled: false });
});
