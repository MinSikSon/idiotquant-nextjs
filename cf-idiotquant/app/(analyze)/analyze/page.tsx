import ResearchPaywall from "@/components/research-paywall";
import { getCurrentResearchAccess } from "@/lib/server/researchAccess";
import AnalyzeScreen from "./AnalyzeScreen";

export default async function Page({ searchParams }: {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    const access = await getCurrentResearchAccess();
    if (access !== "granted") return <ResearchPaywall path="/analyze" access={access} searchParams={await searchParams} />;
    return <AnalyzeScreen />;
}
