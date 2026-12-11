import { cache } from "react";
import { auth } from "@/auth";
import { EARLY_ACCESS, hasPaidResearchAccess, researchPassExpiresAt, type ResearchAccess } from "@/lib/researchAccess";
import { recordEarlyAccess } from "@/lib/server/earlyAccess";
import { errorText } from "@/lib/server/requestLocale";
import type { Locale } from "@/i18n/locales";
import { fetchMemberBilling, getMemberBillingSource, isMemberSandboxCheckout } from "@/lib/server/billingAccess";

export type ResearchPass = { access: ResearchAccess; expiresAt: string | null };

export async function getResearchAccess(userId: string | undefined): Promise<ResearchAccess> {
    return (await getResearchPass(userId)).access;
}

async function getResearchPass(userId: string | undefined): Promise<ResearchPass> {
    if (!userId) return { access: "signed-out", expiresAt: null };
    if (EARLY_ACCESS) return { access: "granted", expiresAt: null };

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

export const getCurrentResearchPass = cache(async (): Promise<ResearchPass> => {
    const userId = (await auth())?.user?.id;
    const pass = await getResearchPass(userId);
    // 종목 분석 화면을 연 회원에게 얼리액세스 배지를 남긴다. 기록이 실패해도 이용은 막지 않는다.
    if (EARLY_ACCESS && userId && pass.access === "granted") {
        await recordEarlyAccess(userId).catch(error => console.error("[early-access]", error));
    }
    return pass;
});

export const getCurrentResearchAccess = async () => (await getCurrentResearchPass()).access;

export async function requireResearchAccess(userId: string | undefined, locale?: Locale): Promise<Response | undefined> {
    return researchAccessDenial(await getResearchAccess(userId), locale);
}

export function researchAccessDenial(access: ResearchAccess, locale?: Locale): Response | undefined {
    if (access === "granted") return;
    const t = errorText(locale);

    const errors = {
        "signed-out": { status: 401, code: "SIGN_IN_REQUIRED", error: t("signInRequired") },
        "subscription-required": { status: 403, code: "SUBSCRIPTION_REQUIRED", error: t("subscriptionRequired") },
        unavailable: { status: 503, code: "SUBSCRIPTION_UNAVAILABLE", error: t("subscriptionUnavailable") },
    } as const;
    const { status, ...error } = errors[access];
    return Response.json({ success: false, ...error }, { status, headers: { "Cache-Control": "private, no-store" } });
}
