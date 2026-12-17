// 관리자 디버그 패널이 보여 주는 최근 요청 기록.
// 화면에는 일반 문구만 뜨는 실패의 원문이 여기 남아야 한다.

import { test } from "node:test";
import assert from "node:assert/strict";

import { apiRequest } from "../lib/features/apiRequest.ts";
import { clearApiLog, readApiLog } from "../lib/debugLog.ts";

function serve(body: string, status = 200) {
    (globalThis as any).fetch = async () => new Response(body, { status });
}

test("실패한 요청은 화면 문구가 아니라 서버가 준 원문으로 남는다", async () => {
    clearApiLog();

    serve(JSON.stringify({ error: "no such table: ledger_invites" }), 500);
    await apiRequest("/ledger/invites");
    serve("<!DOCTYPE html><title>502 Bad Gateway</title>", 502);
    await apiRequest("/ncav/daily", { method: "POST", body: {} });
    serve(JSON.stringify({ success: false, error: "kis token expired" }));
    await apiRequest("/balance");
    serve(JSON.stringify({ success: true }));
    await apiRequest("/search-log");

    const [ok, soft, html, table] = readApiLog();
    assert.deepEqual([ok.url, ok.status, ok.error], ["/search-log", 200, undefined]);
    assert.deepEqual([soft.status, soft.error], [200, "kis token expired"]);
    assert.deepEqual([html.method, html.status], ["POST", 502]);
    assert.match(html.error ?? "", /502 Bad Gateway/);
    assert.equal(table.error, "no such table: ledger_invites");
});

test("부르는 쪽이 끊은 요청은 남기지 않고, 기록은 최근 30개까지만 둔다", async () => {
    clearApiLog();
    const controller = new AbortController();
    controller.abort();
    (globalThis as any).fetch = async () => { throw new DOMException("aborted", "AbortError"); };
    await apiRequest("/search", { signal: controller.signal });
    assert.equal(readApiLog().length, 0);

    serve("{}");
    for (let i = 0; i < 35; i++) await apiRequest(`/n/${i}`);
    const log = readApiLog();
    assert.equal(log.length, 30);
    assert.equal(log[0].url, "/n/34");
});
