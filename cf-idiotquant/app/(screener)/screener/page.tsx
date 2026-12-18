import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { WATCHLIST_HREF } from "@/lib/investmentFlow";
import { ResearchPreviewGate } from "@/components/research-preview-gate";
import type { ResearchOffer } from "@/components/research-paywall";
import ScreenerScreen from "./ScreenerScreen";
import { PageHelpFooter } from "@/components/pageHelpLink";
import { readDiscoveryCode } from "./discovery";
import { readBuildCode } from "./build";

const LEGACY_PARAMETERS = ["b", "w", "strategies", "markets", "sectors", "exclude", "w52", "mincap",
    "maxpbr", "maxper", "minroe", "minncav", "mintax", "maxtax", "sort", "order", "view", "group", "createEtf"];

export default async function Page({ searchParams }: {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    const params = await searchParams;
    if (params.filter === "liked") redirect(WATCHLIST_HREF);

    const recipe = typeof params.r === "string" && readDiscoveryCode(params.r);
    if (!recipe && (params.from === "share" || params.from === "preview" || LEGACY_PARAMETERS.some(key => key in params))) {
        if (((await auth())?.user as { role?: string } | undefined)?.role !== "admin") {
            redirect(typeof params.b === "string" && readBuildCode(params.b) ? `/build?b=${encodeURIComponent(params.b)}` : "/screener");
        }
        const query = new URLSearchParams();
        for (const [key, values] of Object.entries(params)) {
            if (values === undefined) continue;
            for (const value of [values].flat()) query.append(key, value);
        }
        redirect(`/screener/legacy?${query}`);
    }

    const screen = (trial?: ResearchOffer) => <ScreenerScreen key={recipe ? String(params.r) : "direct"} discovery trial={trial} />;
    return <>
        <ResearchPreviewGate mode="screener" searchParams={searchParams} trial={screen}>{screen()}</ResearchPreviewGate>
        <PageHelpFooter topic="screener" />
    </>;
}
