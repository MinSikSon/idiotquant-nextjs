import { ResearchPreviewGate } from "@/components/research-preview-gate";
import ScreenerScreen from "./ScreenerScreen";
import { getTranslations } from "next-intl/server";
import PageAnswers from "@/components/pageAnswers";

export default async function Page({ searchParams }: {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    const t = await getTranslations("faq");
    const items = ([0, 1, 2, 3] as const).map(index => ({ q: t(`screenerQ${index}`), a: t(`screenerA${index}`) }));
    // 내 관심종목에는 발굴 안내와 다른 기능으로 가는 링크를 두지 않는다.
    const watchlist = (await searchParams).filter === "liked";
    return <>
        <ResearchPreviewGate mode="screener" searchParams={searchParams}><ScreenerScreen /></ResearchPreviewGate>
        {!watchlist && <PageAnswers title={t("screener")} path="/screener" items={items} />}
    </>;
}
