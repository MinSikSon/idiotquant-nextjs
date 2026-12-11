import { redirect } from "next/navigation";
import { WATCHLIST_HREF } from "@/lib/investmentFlow";
import { ResearchPreviewGate } from "@/components/research-preview-gate";
import ScreenerScreen from "../ScreenerScreen";
import { getTranslations } from "next-intl/server";
import PageAnswers from "@/components/pageAnswers";

export default async function Page({ searchParams }: {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    if ((await searchParams).filter === "liked") redirect(WATCHLIST_HREF);

    const t = await getTranslations("faq");
    const items = ([0, 1, 2, 3] as const).map(index => ({ q: t(`screenerQ${index}`), a: t(`screenerA${index}`) }));
    return <>
        <ResearchPreviewGate mode="screener" path="/screener/legacy" searchParams={searchParams}><ScreenerScreen path="/screener/legacy" /></ResearchPreviewGate>
        <PageAnswers title={t("screener")} path="/screener/legacy" items={items} related={false} />
    </>;
}
