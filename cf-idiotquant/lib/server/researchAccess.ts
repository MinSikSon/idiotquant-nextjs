import { cache } from "react";
import { auth } from "@/auth";
import { hasPaidResearchAccess, type ResearchAccess } from "@/lib/researchAccess";
import { createBackendHeaders } from "@/lib/server/proxyIdentity";

export function isResearchPaywallEnabled() {
    return (process.env.RESEARCH_SUBSCRIPTION_REQUIRED ?? process.env.NEXT_PUBLIC_PADDLE_CHECKOUT) === "true";
}

export async function getResearchAccess(userId: string | undefined): Promise<ResearchAccess> {
    if (!isResearchPaywallEnabled()) return "granted";
    if (!userId) return "signed-out";

    const base = process.env.BILLING_WORKER_URL?.replace(/\/$/, "");
    const secret = process.env.BILLING_INTERNAL_JWT_SECRET;
    if (!base || !secret) return "unavailable";

    try {
        const headers = await createBackendHeaders(new Headers(), { id: userId }, secret, true);
        const response = await fetch(`${base}/billing`, {
            headers, cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(8000),
        });
        if (!response.ok) return "unavailable";
        const payload = await response.json();
        if (payload?.success !== true || !payload.data) return "unavailable";
        return hasPaidResearchAccess(payload) ? "granted" : "subscription-required";
    } catch {
        return "unavailable";
    }
}

export const getCurrentResearchAccess = cache(async () => getResearchAccess((await auth())?.user?.id));

export async function requireResearchAccess(userId: string | undefined): Promise<Response | undefined> {
    return researchAccessDenial(await getResearchAccess(userId));
}

export function researchAccessDenial(access: ResearchAccess): Response | undefined {
    if (access === "granted") return;

    const errors = {
        "signed-out": { status: 401, code: "SIGN_IN_REQUIRED", error: "로그인이 필요합니다." },
        "subscription-required": { status: 403, code: "SUBSCRIPTION_REQUIRED", error: "활성 유료 구독이 필요합니다." },
        unavailable: { status: 503, code: "SUBSCRIPTION_UNAVAILABLE", error: "구독 상태를 확인할 수 없습니다." },
    } as const;
    const { status, ...error } = errors[access];
    return Response.json({ success: false, ...error }, { status, headers: { "Cache-Control": "private, no-store" } });
}
