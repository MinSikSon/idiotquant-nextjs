import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageHelpFooter } from "@/components/pageHelpLink";
import WatchlistScreen from "./WatchlistScreen";

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("nav");
    return {
        title: t("watchlist"),
        robots: { index: false, follow: false },
    };
}

export default function WatchlistPage() {
    return <>
        <WatchlistScreen />
        <PageHelpFooter topic="analyze" />
    </>;
}
