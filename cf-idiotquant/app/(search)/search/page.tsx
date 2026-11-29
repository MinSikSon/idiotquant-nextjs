import { redirect } from "next/navigation";
import ResearchPaywall from "@/components/research-paywall";
import { getCurrentResearchAccess } from "@/lib/server/researchAccess";

export default async function SearchPage({ searchParams }: {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    const [params, access] = await Promise.all([searchParams, getCurrentResearchAccess()]);
    if (access !== "granted") return <ResearchPaywall path="/search" access={access} searchParams={params} />;

    const ticker = [params.ticker].flat()[0];
    redirect(ticker ? `/analyze?${new URLSearchParams({ ticker })}` : "/analyze");
}
