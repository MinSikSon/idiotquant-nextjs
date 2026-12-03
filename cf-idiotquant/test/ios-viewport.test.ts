import { test } from "node:test";
import assert from "node:assert/strict";
import { isIosUserAgent } from "@/lib/iosViewport";

test("아이폰·아이패드 브라우저만 iOS로 본다", () => {
    assert.equal(isIosUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1"), true);
    assert.equal(isIosUserAgent("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 CriOS/120.0 Mobile/15E148 Safari/604.1"), true);
    assert.equal(isIosUserAgent("Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36"), false);
    assert.equal(isIosUserAgent(null), false);
});
