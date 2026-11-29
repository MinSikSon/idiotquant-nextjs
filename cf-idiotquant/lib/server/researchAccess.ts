import { createBackendHeaders } from "@/lib/server/proxyIdentity";

export type ResearchAccess = "allowed" | "sign-in" | "subscribe" | "unavailable";

export function researchSubscriptionRequired() {
    return process.env.RESEARCH_SUBSCRIPTION_REQUIRED === "true";
}

export async function getResearchAccess(userId?: string): Promise<ResearchAccess> {
    if (!researchSubscriptionRequired()) return "allowed";
    if (!userId) return "sign-in";

    const base = process.env.BILLING_WORKER_URL?.replace(/\/$/, "");
    const secret = process.env.BILLING_INTERNAL_JWT_SECRET;
    if (!base || !secret) return "unavailable";

    try {
        const headers = await createBackendHeaders(new Headers(), { id: userId }, secret, true);
        const response = await fetch(`${base}/billing`, {
            headers, cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(8000),
        });
        if (!response.ok) return "unavailable";
        const billing = await response.json();
        if (billing?.success !== true || !billing.data) return "unavailable";
        const { alerts, paddle } = billing.data;
        return paddle?.sandbox === false && alerts?.provider === "paddle" &&
            alerts.status === "active" && Date.parse(alerts.expiresAt) > Date.now()
            ? "allowed" : "subscribe";
    } catch {
        return "unavailable";
    }
}
