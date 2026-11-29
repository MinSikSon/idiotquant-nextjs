import assert from "node:assert/strict";
import test from "node:test";
import { hasPaidResearchAccess, parseResearchDestination } from "@/lib/researchAccess";

const now = Date.parse("2026-11-29T00:00:00Z");
const pass = { provider: "paddle", status: "active", expiresAt: "2026-12-29T00:00:00Z" };
const subscription = { sandbox: false, subscriptionStatus: "active" };

test("운영 유료 구독은 현재 이용 기간이 남아 있으면 리서치를 열 수 있다", () => {
    const alerts = { ...pass, scheduledAction: "cancel", scheduledEndAt: pass.expiresAt };
    assert.equal(hasPaidResearchAccess({ success: true, data: { alerts, paddle: subscription } }, now), true);
});

test("만료, 테스트 결제, 체험 및 보류 상태는 리서치를 열 수 없다", () => {
    const payloads = [
        null,
        { success: false, data: { alerts: pass, paddle: subscription } },
        { success: true, data: { alerts: null, paddle: subscription } },
        { success: true, data: { alerts: { ...pass, expiresAt: new Date(now).toISOString() }, paddle: subscription } },
        { success: true, data: { alerts: { ...pass, expiresAt: "wrong" }, paddle: subscription } },
        { success: true, data: { alerts: { ...pass, status: "canceled" }, paddle: subscription } },
        { success: true, data: { alerts: { ...pass, provider: "toss" }, paddle: subscription } },
        { success: true, data: { alerts: pass, paddle: { ...subscription, sandbox: true } } },
        ...["trialing", "past_due", "paused", null].map(subscriptionStatus =>
            ({ success: true, data: { alerts: pass, paddle: { ...subscription, subscriptionStatus } } })),
    ];
    for (const payload of payloads) assert.equal(hasPaidResearchAccess(payload, now), false);
});

test("구독 후 같은 기능으로 돌아가며 외부 주소는 허용하지 않는다", () => {
    const href = "/analyze?ticker=AAPL";
    assert.deepEqual(parseResearchDestination(href), { path: "/analyze", href });
    for (const invalid of ["//example.com/analyze", "/analyze/../billing", "/compare#details", ["/compare", "/screener"]]) {
        assert.equal(parseResearchDestination(invalid), undefined);
    }
});
