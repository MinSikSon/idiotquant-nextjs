import { createBackendHeaders } from "@/lib/server/proxyIdentity";

export function isMemberSandboxCheckout() {
    return process.env.NEXT_PUBLIC_PADDLE_CHECKOUT !== "true" && process.env.NEXT_PUBLIC_PAYAPP_CHECKOUT !== "true" &&
        process.env.NEXT_PUBLIC_PADDLE_SANDBOX_CHECKOUT === "true";
}

export function getMemberBillingSource(sandbox = isMemberSandboxCheckout()) {
    const base = (sandbox ? process.env.BILLING_SANDBOX_WORKER_URL : process.env.BILLING_WORKER_URL)?.replace(/\/$/, "");
    const secret = sandbox ? process.env.BILLING_SANDBOX_INTERNAL_JWT_SECRET : process.env.BILLING_INTERNAL_JWT_SECRET;
    if (!base || !secret) return;
    return { sandbox, url: `${base}${sandbox ? "/billing/test" : "/billing"}`, secret };
}

export async function fetchMemberBilling(source: NonNullable<ReturnType<typeof getMemberBillingSource>>, userId: string) {
    const headers = await createBackendHeaders(new Headers(), { id: userId }, source.secret, true);
    const response = await fetch(source.url, {
        headers, cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    const payload = await response.json();
    return payload?.success === true && payload.data ? payload : null;
}
