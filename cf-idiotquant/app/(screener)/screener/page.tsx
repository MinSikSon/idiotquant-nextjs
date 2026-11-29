import ResearchPaywall from "@/components/research-paywall";
import { getCurrentResearchAccess } from "@/lib/server/researchAccess";
import ScreenerScreen from "./ScreenerScreen";

export default async function Page({ searchParams }: {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    const access = await getCurrentResearchAccess();
    if (access !== "granted") return <ResearchPaywall path="/screener" access={access} searchParams={await searchParams} />;
    return <ScreenerScreen />;
}
