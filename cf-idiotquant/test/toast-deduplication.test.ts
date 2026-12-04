import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const source = ts.transpileModule(readFileSync(new URL("../components/ui/toast.tsx", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
}).outputText;

test("같은 주문 잠금 오류는 한 번만 표시하고 만료·닫기 후 다시 표시할 수 있다", () => {
  let toasts: any[] = [];
  const exports: any = {};
  // 타이머를 주지 않는다 — 알림의 수명은 화면의 애니메이션이 끝날 때(onRemove) 끝난다.
  runInNewContext(source, { exports, require(name: string) {
    if (name === "react") return { memo: (fn: unknown) => fn, useCallback: (fn: unknown) => fn,
      useState: () => [toasts, (update: (prev: any[]) => any[]) => { toasts = update(toasts); }] };
    return name === "react/jsx-runtime" ? { jsx: () => null } : {};
  } });
  const { addToast, removeToast } = exports.useToast();
  addToast("error", "계좌 주문 처리 중입니다.");
  addToast("error", "계좌 주문 처리 중입니다.");
  assert.equal(toasts.length, 1);
  addToast("error", "다른 오류");
  assert.equal(toasts.length, 2);
  assert.equal(toasts[0].duration, 4500);
  removeToast(toasts[0].id); // 첫 알림의 수명이 끝났다.
  assert.equal(toasts.length, 1);
  assert.equal(toasts[0].message, "다른 오류");
  addToast("error", "계좌 주문 처리 중입니다.");
  assert.equal(toasts.length, 2);
  removeToast(toasts[1].id);
  assert.equal(toasts.length, 1);
  addToast("error", "계좌 주문 처리 중입니다.");
  assert.equal(toasts.length, 2);
});
