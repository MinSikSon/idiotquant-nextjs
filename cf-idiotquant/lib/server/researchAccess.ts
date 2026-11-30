import { cache } from "react";
import { auth } from "@/auth";
import { hasPaidResearchAccess, type ResearchAccess } from "@/lib/researchAccess";
import { fetchMemberBilling, getMemberBillingSource, isMemberSandboxCheckout } from "@/lib/server/billingAccess";

export async function getResearchAccess(userId: string | undefined): Promise<ResearchAccess> {
    if (!userId) return "signed-out";

    const sources = isMemberSandboxCheckout()
        ? [getMemberBillingSource(true), getMemberBillingSource(false)]
        : [getMemberBillingSource(false)];
    let checked = false;
    for (const source of sources) {
        if (!source) continue;
        const payload = await fetchMemberBilling(source, userId).catch(() => null);
        if (!payload) continue;
        if (hasPaidResearchAccess(payload, source.sandbox)) return "granted";
        checked = true;
    }
    return checked ? "subscription-required" : "unavailable";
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
