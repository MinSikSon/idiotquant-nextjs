import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { readBuildCode } from "@/app/(screener)/screener/build";
import ResearchPaywall, { researchDestination, researchOffer, type ResearchOffer } from "@/components/research-paywall";
import type { ResearchPath } from "@/lib/researchAccess";
import { getCurrentResearchAccess } from "@/lib/server/researchAccess";

export async function ResearchPreviewGate({ mode, path = `/${mode}`, searchParams, trial, children }: {
    mode: "analyze" | "screener" | "compare";
    path?: ResearchPath;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
    /** 권한이 없어도 일부를 열어 보이는 화면. 잠금 화면과 같은 다음 한 걸음을 받는다. */
    trial?: (offer: ResearchOffer) => ReactNode;
    children: ReactNode;
}) {
    const access = await getCurrentResearchAccess();
    if (access === "granted") return <>{children}</>;
    const params = await searchParams;
    // 예전 공유 링크와 메일의 발굴 링크는 빌드를 담고 온다. 잠금 화면 대신 공유 빌드 화면을 보여 준다.
    if (mode === "screener" && typeof params.b === "string" && readBuildCode(params.b)) redirect(`/build?b=${params.b}`);
    const offer = trial && access !== "unavailable" && await researchOffer(access, researchDestination(path, params));
    if (offer) return <>{trial(offer)}</>;
    return <ResearchPaywall path={path} access={access} searchParams={params} />;
}
