import ResearchPaywall from "@/components/research-paywall";
import { getCurrentResearchAccess } from "@/lib/server/researchAccess";
import BacktestScreen from "./BacktestScreen";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    const access = await getCurrentResearchAccess();
    if (access !== "granted") return <ResearchPaywall path="/backtest" access={access} searchParams={await searchParams} />;
    return <BacktestScreen />;
}
