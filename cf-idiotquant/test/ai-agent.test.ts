import { test } from "node:test";
import assert from "node:assert/strict";

import { isAiAgentRequest } from "../lib/aiAgent.ts";

const CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function req(headers: Record<string, string>) {
    return new Headers(headers);
}

test("AI 에이전트 UA 는 막는다", () => {
    for (const ua of [
        "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot",
        "Mozilla/5.0 (compatible; Pickle/1.0)",
        "Mozilla/5.0 (compatible; Claude-User/1.0)",
        "Mozilla/5.0 (compatible; Perplexity-User/1.0)",
    ]) {
        assert.equal(isAiAgentRequest(req({ "user-agent": ua })), true, ua);
    }
});

test("서명한 봇(Signature-Agent)은 크롬 UA 여도 막는다", () => {
    assert.equal(isAiAgentRequest(req({ "user-agent": CHROME, "signature-agent": '"https://chatgpt.com"' })), true);
});

test("헤드리스 크롬은 막는다", () => {
    assert.equal(isAiAgentRequest(req({ "user-agent": CHROME.replace("Chrome/", "HeadlessChrome/") })), true);
});

test("사람 브라우저와 검색엔진은 통과한다", () => {
    for (const ua of [
        CHROME,
        "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
        "Mozilla/5.0 (compatible; Yeti/1.1; +https://naver.me/spd)",
    ]) {
        assert.equal(isAiAgentRequest(req({ "user-agent": ua })), false, ua);
    }
    assert.equal(isAiAgentRequest(req({})), false);
});
