import { redirect } from "next/navigation";
import { WATCHLIST_HREF } from "@/lib/investmentFlow";
import { ResearchPreviewGate } from "@/components/research-preview-gate";
import type { ResearchOffer } from "@/components/research-paywall";
import ScreenerScreen from "./ScreenerScreen";
import { getTranslations } from "next-intl/server";
import PageAnswers from "@/components/pageAnswers";
import { readDiscoveryCode } from "./discovery";

const LEGACY_PARAMETERS = ["b", "w", "strategies", "markets", "sectors", "exclude", "w52", "mincap",
    "maxpbr", "maxper", "minroe", "minncav", "mintax", "maxtax", "sort", "order", "view", "group", "createEtf"];

export default async function Page({ searchParams }: {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    const params = await searchParams;
    if (params.filter === "liked") redirect(WATCHLIST_HREF);

    const recipe = typeof params.r === "string" && readDiscoveryCode(params.r);
    if (!recipe && (params.from === "share" || params.from === "preview" || LEGACY_PARAMETERS.some(key => key in params))) {
        const query = new URLSearchParams();
        for (const [key, values] of Object.entries(params)) {
            if (values === undefined) continue;
            for (const value of [values].flat()) query.append(key, value);
        }
        redirect(`/screener/legacy?${query}`);
    }

    const [t, nav, build] = await Promise.all([
        getTranslations("faq"), getTranslations("nav"), getTranslations("discovery"),
    ]);
    const items = ([1, 2, 3] as const).map(index => ({
        q: index === 3 ? build("faqResultsQuestion") : t(`screenerQ${index}`),
        a: t(`screenerA${index}`),
    }));
    const screen = (trial?: ResearchOffer) => <ScreenerScreen key={recipe ? String(params.r) : "direct"} discovery trial={trial} />;
    return <>
        <ResearchPreviewGate mode="screener" searchParams={searchParams} trial={screen}>{screen()}</ResearchPreviewGate>
        <PageAnswers title={nav("discoverStocks")} path="/screener" items={items} related={false} />
    </>;
}
