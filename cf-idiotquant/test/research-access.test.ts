import assert from "node:assert/strict";
import test from "node:test";
import { hasPaidResearchAccess, parseResearchDestination, passDaysLeft, researchPassExpiresAt } from "@/lib/researchAccess";

const now = Date.parse("2026-11-29T00:00:00Z");
const pass = { provider: "paddle", status: "active", expiresAt: "2026-12-29T00:00:00Z" };
const subscription = { sandbox: false, subscriptionStatus: "active" };

test("운영 유료 구독은 현재 이용 기간이 남아 있으면 리서치를 열 수 있다", () => {
    const alerts = { ...pass, scheduledAction: "cancel", scheduledEndAt: pass.expiresAt };
    assert.equal(hasPaidResearchAccess({ success: true, data: { alerts, paddle: subscription } }, false, now), true);
});

test("운영 모드에서는 만료, 테스트 결제, 체험 및 보류 상태로 리서치를 열 수 없다", () => {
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
    for (const payload of payloads) assert.equal(hasPaidResearchAccess(payload, false, now), false);
});

test("회원 테스트 모드에서 결제가 활성화된 기간 동안 리서치를 열 수 있다", () => {
    const paddle = { ...subscription, sandbox: true };
    const active = { success: true, data: { alerts: pass, paddle } };
    assert.equal(hasPaidResearchAccess(active, true, now), true);

    for (const payload of [
        { ...active, data: { alerts: pass, paddle: subscription } },
        { ...active, data: { alerts: null, paddle } },
        { ...active, data: { alerts: pass, paddle: { ...paddle, subscriptionStatus: "past_due" } } },
        { ...active, data: { alerts: { ...pass, expiresAt: new Date(now).toISOString() }, paddle } },
    ]) {
        assert.equal(hasPaidResearchAccess(payload, true, now), false);
    }
});

test("Paddle·페이앱이 아닌 이용권으로는 리서치를 열 수 없다", () => {
    const legacy = { success: true, data: { alerts: { ...pass, provider: "toss" } } };
    assert.equal(hasPaidResearchAccess(legacy, false, now), false);
});

test("페이앱 이용권은 운영 모드에서 만료 전까지만 리서치를 연다", () => {
    const payapp = { provider: "payapp", status: "active", expiresAt: "2027-03-01T00:00:00Z" };
    assert.equal(hasPaidResearchAccess({ success: true, data: { alerts: payapp } }, false, now), true);
    assert.equal(hasPaidResearchAccess({ success: true, data: { alerts: payapp } }, true, now), false);
    assert.equal(hasPaidResearchAccess({ success: true, data: { alerts: { ...payapp, status: "expired" } } }, false, now), false);
    assert.equal(hasPaidResearchAccess({ success: true, data: { alerts: payapp } }, false, Date.parse(payapp.expiresAt)), false);
});

test("구독 후 같은 기능으로 돌아가며 외부 주소는 허용하지 않는다", () => {
    const href = "/analyze?ticker=AAPL";
    assert.deepEqual(parseResearchDestination(href), { path: "/analyze", href });
    for (const invalid of ["//example.com/analyze", "/analyze/../billing", "/compare#details", ["/compare", "/screener"]]) {
        assert.equal(parseResearchDestination(invalid), undefined);
    }
});

test("페이앱 이용권으로 열렸을 때만 만료 시각을 알려 준다", () => {
    const payapp = { ...pass, provider: "payapp" };
    assert.equal(researchPassExpiresAt({ success: true, data: { alerts: payapp } }, false, now), payapp.expiresAt);
    // 자동 갱신 구독은 만료일이 아니라 다음 결제일이라 보여 주지 않는다.
    assert.equal(researchPassExpiresAt({ success: true, data: { alerts: pass, paddle: subscription } }, false, now), null);
    assert.equal(researchPassExpiresAt({ success: true, data: { alerts: { ...payapp, status: "expired" } } }, false, now), null);
});

test("남은 날은 하루가 안 남아도 1일로 센다", () => {
    assert.equal(passDaysLeft("2026-12-29T00:00:00Z", now), 30);
    assert.equal(passDaysLeft("2026-11-29T01:00:00Z", now), 1);
    assert.equal(passDaysLeft("2026-11-28T00:00:00Z", now), 0);
});

test("얼리액세스 기간에는 얼리액세스를 고른 기록이 있어야 리서치가 열린다", async () => {
    const { earlyAccessDecision } = await import("@/lib/researchAccess");
    assert.equal(earlyAccessDecision(null), "early-access-required");
    assert.equal(earlyAccessDecision(1765000000), "granted");
});

test("얼리액세스 시작 주소는 리서치 화면으로만 돌려보낸다", async () => {
    const { earlyAccessStartPath, readEarlyAccessNext } = await import("@/lib/researchAccess");
    const url = new URL(earlyAccessStartPath("/analyze?ticker=005930"), "https://idiotquant.com");
    assert.equal(url.pathname, "/api/user/early-access/start");
    assert.equal(readEarlyAccessNext(url.searchParams.get("next")), "/analyze?ticker=005930");
    for (const bad of [null, "https://evil.example", "//evil.example", "/admin", "/analyze#x"]) {
        assert.equal(readEarlyAccessNext(bad), "/analyze", String(bad));
    }
});
