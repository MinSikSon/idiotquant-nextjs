import { cache } from "react";
import { auth } from "@/auth";
import { EARLY_ACCESS, earlyAccessDecision, hasPaidResearchAccess, researchPassExpiresAt, type ResearchAccess } from "@/lib/researchAccess";
import { earlyAccessSince } from "@/lib/server/earlyAccess";
import { fetchMemberBilling, getMemberBillingSource, isMemberSandboxCheckout } from "@/lib/server/billingAccess";

export type ResearchPass = { access: ResearchAccess; expiresAt: string | null };

export async function getResearchAccess(userId: string | undefined): Promise<ResearchAccess> {
    return (await getResearchPass(userId)).access;
}

async function getResearchPass(userId: string | undefined): Promise<ResearchPass> {
    if (!userId) return { access: "signed-out", expiresAt: null };
    if (EARLY_ACCESS) {
        const since = await earlyAccessSince(userId).catch(error => {
            console.error("[early-access]", error);
            return undefined;
        });
        return { access: since === undefined ? "unavailable" : earlyAccessDecision(since), expiresAt: null };
    }

    const sources = isMemberSandboxCheckout()
        ? [getMemberBillingSource(true), getMemberBillingSource(false)]
        : [getMemberBillingSource(false)];
    let checked = false;
    for (const source of sources) {
        if (!source) continue;
        const payload = await fetchMemberBilling(source, userId).catch(() => null);
        if (!payload) continue;
        if (hasPaidResearchAccess(payload, source.sandbox)) {
            return { access: "granted", expiresAt: researchPassExpiresAt(payload, source.sandbox) };
        }
        checked = true;
    }
    return { access: checked ? "subscription-required" : "unavailable", expiresAt: null };
}

export const getCurrentResearchPass = cache(async (): Promise<ResearchPass> => getResearchPass((await auth())?.user?.id));

export const getCurrentResearchAccess = async () => (await getCurrentResearchPass()).access;

export async function requireResearchAccess(userId: string | undefined): Promise<Response | undefined> {
    return researchAccessDenial(await getResearchAccess(userId));
}

export function researchAccessDenial(access: ResearchAccess): Response | undefined {
    if (access === "granted") return;

    const errors = {
        "signed-out": { status: 401, code: "SIGN_IN_REQUIRED", error: "로그인이 필요합니다." },
        "early-access-required": { status: 403, code: "EARLY_ACCESS_REQUIRED", error: "얼리액세스를 시작해야 이용할 수 있습니다." },
        "subscription-required": { status: 403, code: "SUBSCRIPTION_REQUIRED", error: "활성 유료 구독이 필요합니다." },
        unavailable: { status: 503, code: "SUBSCRIPTION_UNAVAILABLE", error: "구독 상태를 확인할 수 없습니다." },
    } as const;
    const { status, ...error } = errors[access];
    return Response.json({ success: false, ...error }, { status, headers: { "Cache-Control": "private, no-store" } });
}
