import { cache } from "react";
import { auth } from "@/auth";
import { EARLY_ACCESS, earlyAccessDecision, hasPaidResearchAccess, researchPassExpiresAt, type ResearchAccess } from "@/lib/researchAccess";
import { earlyAccessSince } from "@/lib/server/earlyAccess";
import { errorText } from "@/lib/server/requestLocale";
import type { Locale } from "@/i18n/locales";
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

export async function requireResearchAccess(userId: string | undefined, locale?: Locale): Promise<Response | undefined> {
    return researchAccessDenial(await getResearchAccess(userId), locale);
}

export function researchAccessDenial(access: ResearchAccess, locale?: Locale): Response | undefined {
    if (access === "granted") return;
    const t = errorText(locale);

    const errors = {
        "signed-out": { status: 401, code: "SIGN_IN_REQUIRED", error: t("signInRequired") },
        "early-access-required": { status: 403, code: "EARLY_ACCESS_REQUIRED", error: t("earlyAccessRequired") },
        "subscription-required": { status: 403, code: "SUBSCRIPTION_REQUIRED", error: t("subscriptionRequired") },
        unavailable: { status: 503, code: "SUBSCRIPTION_UNAVAILABLE", error: t("subscriptionUnavailable") },
    } as const;
    const { status, ...error } = errors[access];
    return Response.json({ success: false, ...error }, { status, headers: { "Cache-Control": "private, no-store" } });
}
