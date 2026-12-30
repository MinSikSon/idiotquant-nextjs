import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { readBuildCode } from "@/app/(screener)/screener/build";
import ResearchPaywall, { researchDestination, researchOffer, type ResearchOffer } from "@/components/research-paywall";
import { getCurrentResearchAccess } from "@/lib/server/researchAccess";

export async function ResearchPreviewGate({ mode, searchParams, trial, children }: {
    mode: "analyze" | "screener" | "compare";
    searchParams: Promise<Record<string, string | string[] | undefined>>;
    trial?: (offer: ResearchOffer) => ReactNode;
    children: ReactNode;
}) {
    const path = `/${mode}` as const;
    const access = await getCurrentResearchAccess();
    if (access === "granted") return <>{children}</>;
    const params = await searchParams;
    if (mode === "screener" && typeof params.b === "string" && readBuildCode(params.b)) redirect(`/build?b=${params.b}`);
    const offer = trial && access !== "unavailable" && await researchOffer(access, researchDestination(path, params));
    if (offer) return <>{trial(offer)}</>;
    return <ResearchPaywall path={path} access={access} searchParams={params} />;
}
