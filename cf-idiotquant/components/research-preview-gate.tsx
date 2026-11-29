import { Suspense, type ReactElement, type ReactNode } from "react";
import ResearchPaywall from "@/components/research-paywall";
import { redirect } from "next/navigation";
import { ResearchPreview } from "@/components/research-preview";
import { getCurrentResearchAccess } from "@/lib/server/researchAccess";

export async function ResearchPreviewGate({ mode, searchParams, children }: {
    mode: "analyze" | "screener" | "compare";
    searchParams: Promise<Record<string, string | string[] | undefined>>;
    children: ReactNode;
}): Promise<ReactElement> {
    const access = await getCurrentResearchAccess();
    if (access === "granted") return <>{children}</>;

    const params = await searchParams;
    if (mode === "screener" && params.filter === "liked") return <ResearchPaywall path="/screener" access={access} searchParams={params} />;
    if (params.detail === "1") {
        const query = new URLSearchParams();
        for (const [key, values] of Object.entries(params)) {
            for (const value of [values].flat()) {
                if (value !== undefined) query.append(key, value);
            }
        }
        const target = new URLSearchParams({ returnTo: `/${mode}?${query}` });
        if (access === "unavailable") target.set("status", "unavailable");
        redirect(`/research-access?${target}`);
    }

    return <Suspense><ResearchPreview mode={mode} /></Suspense>;
}
