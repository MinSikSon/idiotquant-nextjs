import { redirect } from "next/navigation";
import { WATCHLIST_HREF } from "@/lib/investmentFlow";
import { ResearchPreviewGate } from "@/components/research-preview-gate";
import ScreenerScreen from "../ScreenerScreen";
import { PageHelpFooter } from "@/components/pageHelpLink";

export default async function Page({ searchParams }: {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    if ((await searchParams).filter === "liked") redirect(WATCHLIST_HREF);

    return <>
        <ResearchPreviewGate mode="screener" path="/screener/legacy" searchParams={searchParams}><ScreenerScreen path="/screener/legacy" /></ResearchPreviewGate>
        <PageHelpFooter topic="screener-legacy" />
    </>;
}
