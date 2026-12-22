import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { createRequire } from "node:module";
import ts from "typescript";
import { koreanIntl } from "./intl-mock.ts";
import { asyncThunkCreator, buildCreateSlice, configureStore } from "@reduxjs/toolkit";

const require = createRequire(import.meta.url);
const compile = (path: string) => ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const editorScript = compile("../components/balance/groupStrategyEditor.tsx");
const rowScript = compile("../components/balance/strategyRow.tsx");

function editor(overrides: Record<string, unknown> = {}) {
  const states: any[] = [];
  const calls: any[] = [];
  let cursor = 0, closed = 0;
  const props = { title: "가치주", accountQuantRule: undefined as Record<string, unknown> | undefined, groupDca: false, groupSide: "buy", tradingActive: true,
    groupBudget: 100000, groupQuantRule: { active_count: 20, ncav_ratio: 1.5, max_pbr: 2 },
    onApply: async (settings: unknown) => { calls.push(settings); }, onClose: () => { closed++; }, ...overrides };
  const output = { exports: {} as any };
  const row = { exports: {} as any };
  runInNewContext(rowScript, { exports: row.exports, require: (name: string) => name === "./detailHelp" ? { DetailHelp: () => null } : name.endsWith(".module.css") ? { default: {} } : require(name) });
  runInNewContext(editorScript, { exports: output.exports, require(name: string) {
    if (name === "next-intl") return koreanIntl;
    if (name === "./strategyRow") return row.exports;
    if (name.endsWith("/SheetHead")) return { SheetHead: ({ onClose, children }: any) => ({ type: "header", props: { onClose, children } }) };
    if (name.endsWith(".module.css")) return { default: {} };
    if (name === "lucide-react") return { ChevronDown: () => null };
    if (name === "@/lib/utils") return { cn: () => "" };
    if (name === "./detailHelp") return { DetailHelp: () => null };
    if (name === "./weightStrategyEditor") return { default: () => null };
    if (name !== "react") return require(name);
    return {
      useEffect() {},
      useId: () => "id-",
      useState(initial: unknown) { const index = cursor++; if (!(index in states)) states[index] = initial; return [states[index], (next: any) => { states[index] = typeof next === "function" ? next(states[index]) : next; }]; },
      useRef(initial: unknown) { const index = cursor++; return states[index] ??= { current: initial }; },
    };
  } });
  const render = () => { cursor = 0; return output.exports.default(props); };
  function nodes(node: any): any[] { if (!node || typeof node !== "object") return []; if (Array.isArray(node)) return node.flatMap(nodes); if (typeof node.type === "function") return nodes(node.type(node.props)); return [node, ...nodes(node.props?.children)]; }
  const text = (node: any): string => typeof node === "string" || typeof node === "number" ? String(node) : Array.isArray(node) ? node.map(text).join("") : typeof node?.type === "function" ? text(node.type(node.props)) : node?.props ? text(node.props.children) : "";
  const button = (label: string) => { const found = nodes(render()).find(node => node.type === "button" && text(node) === label); assert.ok(found, label); return found; };
  const click = (label: string) => { const node = button(label); if (!node.props.disabled) return node.props.onClick(); };
  const change = (label: string, value: string) => { const all = nodes(render()); const name = all.find(node => node.type === "label" && text(node).startsWith(label)); assert.ok(name, label); const input = all.find(node => node.props?.id === name.props.htmlFor); input.props.onChange({ target: { value } }); };
  const requestClose = () => nodes(render()).find(node => node.type === "header").props.onClose();
  const has = (label: string) => nodes(render()).some(node => node.type === "button" && text(node) === label);
  return { requestClose, has, calls, props, render, nodes, text, button, click, change, closed: () => closed };
}

test("탭 선택은 저장하지 않고 편집값을 유지하며 적용 버튼만 한 번 저장한다", async () => {
  const h = editor();
  assert.equal(h.has("적용"), false);
  h.change("월 적립 예산", "200000");
  h.click("정액 적립");
  h.click("퀀트적용 중");
  h.click("정액 적립");
  assert.equal(h.calls.length, 0);
  await h.click("적용");
  assert.equal(h.calls.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls[0])), { quant_rule: { active_count: 20, ncav_ratio: 1.5, max_pbr: 2 }, budget_krw: 200000, side: "buy", dca: true });
  assert.equal(h.closed(), 1);
});

test("변경 취소와 기본값 선택은 요청하지 않으며 목표 비중은 별도 편집기로 연다", () => {
  const h = editor();
  h.click("매도");
  h.click("취소");
  assert.equal(h.has("적용"), false);
  h.click("조건·예산 기본값");
  assert.equal(h.calls.length, 0);
  assert.equal(h.button("적용").props.disabled, false);
  h.click("목표 비중");
  assert.equal(h.nodes(h.render()).filter(node => node.type === "button").some(node => h.text(node).includes("준비 중")), false);
  assert.equal(h.calls.length, 0);
});

test("저장 중 중복 적용을 차단하고 실패 시 편집값과 재시도 버튼을 유지한다", async () => {
  let reject!: (reason: Error) => void, calls = 0;
  const h = editor({ onApply: () => { calls++; return new Promise((_, r) => { reject = r; }); } });
  h.change("월 적립 예산", "300000");
  const apply = h.button("적용").props.onClick;
  const pending = apply();
  await apply();
  assert.equal(calls, 1);
  assert.equal(h.button("적용 중…").props.disabled, true);
  assert.ok(h.nodes(h.render()).some(node => node.type === "fieldset" && node.props.disabled));
  reject(new Error("network"));
  await pending;
  assert.equal(h.closed(), 0);
  assert.match(h.text(h.render()), /편집값은 유지됩니다/);
  assert.ok(h.nodes(h.render()).some(node => node.type === "input" && node.props.value === "300,000"));
  assert.equal(h.button("적용").props.disabled, false);
});

test("숫자 범위·정수를 검증하고 0원은 기존 API의 기본예산 의미를 유지한다", async () => {
  const h = editor();
  for (const [label, value] of [["월 적립 예산", "-1"], ["월 적립 예산", "1000000001"], ["월 적립 예산", "1.5"], ["활성 종목 수", "201"], ["활성 종목 수", "2.5"], ["NCAV 비율", "-0.1"]]) {
    h.change(label, value);
    assert.equal(h.button("적용").props.disabled, true, `${label}: ${value}`);
    h.click("취소");
  }
  h.change("월 적립 예산", "0");
  await h.click("적용");
  assert.equal(h.calls[0].budget_krw, null);
});

test("편집 중 서버 설정이 바뀌면 오래된 값으로 덮어쓰지 않는다", () => {
  const h = editor();
  h.change("월 적립 예산", "300000");
  h.props.groupDca = true;
  assert.equal(h.button("적용").props.disabled, true);
  assert.match(h.text(h.render()), /다른 곳에서 설정이 변경/);
});

test("기본값 복원은 명시적 적용에서만 전체 그룹 조건을 지우고 방향·전략을 보존한다", async () => {
  const h = editor({ groupDca: true, groupSide: "sell" });
  h.click("조건·예산 기본값");
  assert.equal(h.calls.length, 0);
  await h.click("적용");
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls[0])), { quant_rule: null, budget_krw: null, side: "sell", dca: true });
});

test("KR·US 그룹 저장 API의 success:false를 rejected로 전달한다", async () => {
  const output = { exports: {} as any };
  const createAppSlice = buildCreateSlice({ creators: { asyncThunk: asyncThunkCreator } });
  let response: any = { success: false, error: "저장 실패" };
  runInNewContext(compile("../lib/features/capital/capitalSlice.tsx"), { exports: output.exports, require(name: string) {
    if (name === "@/lib/createAppSlice") return { createAppSlice };
    if (name === "./capitalAPI") return new Proxy({}, { get: () => async () => response });
    return require(name);
  } });
  const store = configureStore({ reducer: { capital: output.exports.capitalSlice.reducer } });
  for (const market of ["Kr", "Us"]) {
    const action = output.exports[`reqPost${market}CapitalGroupUpdate`];
    await assert.rejects(store.dispatch(action({ groupId: "group", updates: { dca: true } })).unwrap(), { message: "저장 실패" });
    assert.equal((store.getState().capital as any)[`${market.toLowerCase()}GroupOp`].state, "rejected");
    response = { groups: [] };
    await store.dispatch(action({ groupId: "group", updates: { dca: true } })).unwrap();
    assert.equal((store.getState().capital as any)[`${market.toLowerCase()}GroupOp`].state, "fulfilled");
    response = { success: false, error: "저장 실패" };
  }
});

test("목표 비중에서 퀀트 전환 시 기존 정책을 명시적으로 해제한다", async () => {
  const h = editor({ groupRebalancing: { execution: "buy_only", cash_bp: 10000, tolerance_bp: 0, cash_minor: 0, min_order_minor: 0, targets: [] } });
  h.click("퀀트");
  await h.click("적용");
  assert.equal(h.calls[0].rebalancing, null);
  assert.equal(h.calls[0].dca, false);
});

test("세부 조건을 그룹에 저장하고 빈 값은 상속하며 0·false·빈 키워드는 명시적으로 보존한다", async () => {
  const h = editor({ accountQuantRule: { min_eps: 100, exclude_call_warrants: true, exclude_key_word: ["지주"] } });
  h.change("최대 PBR", "1.2");
  h.change("최소 EPS", "0");
  h.change("최소 BPS", "-100");
  h.change("콜워런트 제외", "false");
  h.change("제외 키워드", "custom");
  h.change("제외할 글자", "");
  await h.click("적용");
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls[0].quant_rule)), { active_count: 20, ncav_ratio: 1.5, max_pbr: 1.2, min_eps: 0, min_bps: -100, exclude_call_warrants: false, exclude_key_word: [] });
});

test("정액 적립에도 세부 선정 조건을 저장하며 개별 조건을 계좌값으로 복원한다", async () => {
  const h = editor({ groupDca: true, groupQuantRule: { max_pbr: 2, min_per: 1 } });
  h.change("최대 PBR", "");
  h.change("최소 PER", "3");
  h.change("제외 키워드", "custom");
  h.change("제외할 글자", " 지주, , Holding ");
  await h.click("적용");
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls[0].quant_rule)), { min_per: 3, exclude_key_word: ["지주", "Holding"] });
});

test("매도 그룹은 선정 조건과 활성 종목 수를 표시하지 않고 기존 값을 그대로 저장한다", async () => {
  const h = editor({ groupQuantRule: { max_pbr: 2 } });
  const labels = () => h.nodes(h.render()).filter(node => node.type === "label").map(h.text);
  assert.equal(labels().some(label => label.includes("활성 종목 수")), true);
  h.click("매도");
  assert.equal(labels().some(label => label.includes("활성 종목 수") || label.includes("최대 PBR") || label.includes("콜워런트 제외")), false);
  assert.match(h.text(h.render()), /모든 종목을 전량 매도합니다/);
  await h.click("매도로 적용");
  assert.equal(h.calls[0].side, "sell");
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls[0].quant_rule)), { max_pbr: 2 });
});

test("PBR 범위 오류는 저장을 막고 계좌 조건이 편집 중 바뀌면 재열기를 요구한다", () => {
  const h = editor({ accountQuantRule: { min_pbr: 1 } });
  h.change("최대 PBR", "0.5");
  assert.equal(h.button("적용").props.disabled, true);
  h.change("최대 PBR", "3");
  assert.equal(h.button("적용").props.disabled, false);
  h.props.accountQuantRule = { min_pbr: 4 };
  assert.equal(h.button("적용").props.disabled, true);
});


test("주문 처리 중 409 응답은 JSON 원문 대신 서버 사유를 전달하고 편집값을 보존한다", async () => {
  const message = "계좌 주문 처리 중입니다. 실행을 중단하고 접수 주문 정산 후 설정을 변경해 주세요.";
  const output = { exports: {} as any };
  runInNewContext(compile("../lib/features/koreaInvestment/koreaInvestmentAPI.tsx"), {
    exports: output.exports,
    fetch: async () => new Response(JSON.stringify({ success: false, error: message }), { status: 409 }),
  });
  for (const market of ["kr", "us"]) {
    let serialized: { message: string } | undefined;
    try { await output.exports.postKoreaInvestmentRequest(`/${market}/capital/groups/group/update`, {}, { dca: false }); }
    catch (error: any) { serialized = { message: error.message }; }
    assert.deepEqual(serialized, { message });
    const h = editor({ groupDca: true, onApply: async () => { throw serialized; } });
    h.click("퀀트");
    h.change("월 적립 예산", "300000");
    await h.click("적용");
    const text = h.text(h.render());
    assert.ok(text.includes(message));
    assert.match(text, /남은 주문 중단/);
    assert.match(text, /체결 확인·이어가기/);
    assert.doesNotMatch(text, /연결 상태|\{"success"/);
    assert.equal(h.closed(), 0);
    assert.ok(h.nodes(h.render()).some(node => node.type === "input" && node.props.value === "300,000"));
    assert.equal(h.button("적용").props.disabled, false);
  }
});

test("서버 사유가 없는 실패에도 연결 오류로 단정하지 않고 재시도를 안내한다", async () => {
  const h = editor({ onApply: async () => { throw undefined; } });
  h.change("월 적립 예산", "300000");
  await h.click("적용");
  assert.match(h.text(h.render()), /잠시 후 다시 시도/);
  assert.doesNotMatch(h.text(h.render()), /연결 상태/);
  assert.equal(h.closed(), 0);
});


test("POST 오류는 error·message·증권사 msg1과 평문 응답을 호환한다", async () => {
  for (const [body, message] of [
    [JSON.stringify({ error: "설정 변경 불가", message: "일반 안내" }), "설정 변경 불가"],
    [JSON.stringify({ error: {}, message: "권한 없음" }), "권한 없음"],
    [JSON.stringify({ msg1: "증권사 주문 확인 필요" }), "증권사 주문 확인 필요"],
    ["요청 거절", "요청 거절"],
    [JSON.stringify({ success: false }), "프록시 서버 통신 실패 (POST: 409)"],
  ]) {
    const output = { exports: {} as any };
    runInNewContext(compile("../lib/features/koreaInvestment/koreaInvestmentAPI.tsx"), {
      exports: output.exports, fetch: async () => new Response(body, { status: 409 }),
    });
    await assert.rejects(output.exports.postKoreaInvestmentRequest("/kr/capital/groups/group/update"), { message });
  }
});

test("미국 그룹의 보유 비중 변경은 직접 적용할 때만 저장한다", async () => {
  const h = editor({ currency: "USD" });
  h.change("종목당 최대 비중", "101");
  assert.equal(h.button("적용").props.disabled, true);
  h.change("종목당 최대 비중", "12");
  assert.equal(h.calls.length, 0);
  await h.click("적용");
  assert.equal(h.calls[0].quant_rule.portfolio_weight, 12);
});

test("미국 그룹 기본값 복원은 종목당 최대 비중도 계좌값으로 되돌린다", async () => {
  const h = editor({ currency: "USD", groupQuantRule: { portfolio_weight: 15 } });
  h.click("조건·예산 기본값");
  await h.click("적용");
  assert.equal(h.calls[0].quant_rule, null);
});

test("적용하지 않은 변경이 있으면 닫기 전에 묻고 버리거나 계속 수정한다", () => {
  const clean = editor();
  clean.requestClose();
  assert.equal(clean.closed(), 1);
  const h = editor();
  h.change("월 적립 예산", "300,000");
  h.requestClose();
  assert.equal(h.closed(), 0);
  assert.match(h.text(h.render()), /적용하지 않은 변경이 있습니다/);
  h.click("계속 수정");
  assert.equal(h.button("적용").props.disabled, false);
  h.requestClose();
  h.click("버리기");
  assert.equal(h.closed(), 1);
  assert.equal(h.calls.length, 0);
});

test("목표 비중 탭을 보기만 했으면 묻지 않고 닫는다", () => {
  const h = editor();
  h.click("목표 비중");
  h.requestClose();
  assert.equal(h.closed(), 1);
});

test("계좌 기본값은 흐린 값으로, 끈 제한은 제한 없음으로 보인다", () => {
  const h = editor({ groupQuantRule: {}, accountQuantRule: { active_count: 12, max_pbr: 100, min_pbr: 0 } });
  const placeholders = Object.fromEntries(h.nodes(h.render()).filter(node => node.type === "input").map(node => [node.props.id, node.props.placeholder]));
  assert.equal(placeholders["id-count"], "12");
  assert.equal(placeholders["id-max_pbr"], "100");
  assert.equal(placeholders["id-min_pbr"], "제한 없음");
  assert.match(h.text(h.render()), /모두 계좌 기본값/);
  h.change("최대 PBR", "0.8");
  assert.match(h.text(h.render()), /1개 직접 정함/);
});
