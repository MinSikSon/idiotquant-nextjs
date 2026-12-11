import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

// `/games` 는 Rogue(1980) 클론이다.
export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("gameUi.meta");
    return {
        // Safari 일반 탭의 주소창은 웹페이지가 접힘 상태를 제어할 수 없다.
        // 홈 화면에 추가해 실행할 때는 독립형 게임 화면으로 연다.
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
