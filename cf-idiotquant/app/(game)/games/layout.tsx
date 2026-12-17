import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("gameUi.meta");
    return {
        appleWebApp: {
            capable: true,
            title: "IdiotGames",
            statusBarStyle: "black-translucent",
        },
        title: t("title"),
        description: t("description"),
        keywords: t.raw("keywords") as string[],
        alternates: { canonical: "https://idiotquant.com/games" },
        openGraph: {
            title: t("ogTitle"),
            description: t("ogDescription"),
            url: "https://idiotquant.com/games",
        },
    };
}

export default function RogueLayout({ children }: { children: React.ReactNode }) {
    return children;
}
