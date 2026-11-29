import type { ReactNode } from "react";
import ResearchPaywall from "@/components/research-paywall";
import { getCurrentResearchAccess } from "@/lib/server/researchAccess";

export async function ResearchPreviewGate({ mode, searchParams, children }: {
    mode: "analyze" | "screener" | "compare";
    searchParams: Promise<Record<string, string | string[] | undefined>>;
    children: ReactNode;
}) {
    const access = await getCurrentResearchAccess();
    if (access === "granted") return <>{children}</>;
    return <ResearchPaywall path={`/${mode}`} access={access} searchParams={await searchParams} />;
}
