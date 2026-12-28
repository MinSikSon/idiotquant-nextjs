import { redirect } from "next/navigation";
import { WATCHLIST_HREF } from "@/lib/investmentFlow";
import { ResearchPreviewGate } from "@/components/research-preview-gate";
import type { ResearchOffer } from "@/components/research-paywall";
import ScreenerScreen from "./ScreenerScreen";
import { PageHelpFooter } from "@/components/pageHelpLink";
import { readDiscoveryCode } from "./discovery";
import { readBuildCode } from "./build";

const LEGACY_PARAMETERS = ["b", "w", "strategies", "markets", "sectors", "exclude", "w52", "mincap",
    "maxpbr", "maxper", "minroe", "minncav", "mintax", "maxtax", "sort", "order", "view", "group"];

export default async function Page({ searchParams }: {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    const params = await searchParams;
    if (params.filter === "liked") redirect(WATCHLIST_HREF);

    const recipe = typeof params.r === "string" && readDiscoveryCode(params.r);
    if (!recipe && (params.from === "share" || params.from === "preview" || LEGACY_PARAMETERS.some(key => key in params))) {
        redirect(typeof params.b === "string" && readBuildCode(params.b) ? `/build?b=${encodeURIComponent(params.b)}` : "/screener");
    }

    const screen = (trial?: ResearchOffer) => <ScreenerScreen key={recipe ? String(params.r) : "direct"} trial={trial} />;
    return <>
        <ResearchPreviewGate mode="screener" searchParams={searchParams} trial={screen}>{screen()}</ResearchPreviewGate>
        <PageHelpFooter topic="screener" />
    </>;
}
