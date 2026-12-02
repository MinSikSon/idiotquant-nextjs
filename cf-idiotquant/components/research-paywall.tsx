import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { getLocale } from "next-intl/server";
import { RESEARCH_FEATURES, type ResearchAccess, type ResearchPath } from "@/lib/researchAccess";
import { isMemberSandboxCheckout } from "@/lib/server/billingAccess";
import { PageHeader } from "@/components/pageHeader";

export default async function ResearchPaywall({ path, access, searchParams }: {
    path: ResearchPath;
    access: Exclude<ResearchAccess, "granted">;
    searchParams: Record<string, string | string[] | undefined>;
}) {
    const english = (await getLocale()) === "en";
    const titles: Record<ResearchPath, string> = { "/search": "Stock search", "/screener": "Stock screener", "/analyze": "Stock analysis", "/compare": "Stock comparison", "/backtest": "Backtest" };
    const descriptions: Record<ResearchPath, string> = {
        "/search": "Find Korean and US stocks by company name or ticker.",
        "/screener": "Find Korean and US stocks using financial filters and investing strategies.",
        "/analyze": "Review financial statements, valuation estimates, and risk indicators for a stock.",
        "/compare": "Compare financial metrics and historical price changes across stocks.",
        "/backtest": "Evaluate strategies and portfolio performance using historical stock screening data.",
    };
    // 내 관심종목은 발굴 화면의 필터로 열리지만, 일반 사용자에게는 별개의 기능이다.
    const watchlist = path === "/screener" && searchParams.filter === "liked";
    const feature = watchlist
        ? { title: english ? "My watchlist" : "내 관심종목", description: english ? "See the stocks you saved and how their prices change." : "관심 있는 종목을 모아 보고 가격 변화를 확인할 수 있습니다." }
        : english ? { title: titles[path], description: descriptions[path] } : RESEARCH_FEATURES[path];
    const billingEnabled = process.env.NEXT_PUBLIC_PADDLE_CHECKOUT === "true" || isMemberSandboxCheckout();
    const retry = access === "unavailable";
    const query = new URLSearchParams();
    for (const [key, values] of Object.entries(searchParams)) {
        for (const value of [values].flat()) {
            if (value !== undefined) query.append(key, value);
        }
    }
    const destination = query.size ? `${path}?${query}` : path;
    const href = retry ? destination : access === "signed-out"
        ? `/login?${new URLSearchParams({ callbackUrl: destination })}`
        : `/billing?${new URLSearchParams({ research: destination })}`;
    const action = retry ? (english ? "Try again" : "다시 확인")
        : access === "signed-out" ? (english ? "Sign in" : "로그인")
        : (english ? "View subscription" : "구독 안내 보기");

    return (
        <section className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6 sm:py-16">
            <PageHeader title={feature.title} />
            <div className="rounded-lg border border-[var(--service-line)] bg-[var(--service-panel)] p-5 sm:p-8">
                <LockKeyhole aria-hidden="true" size={24} className="mb-4 text-brand-ink" />
                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{feature.title}</h1>
                <p className="mt-2 leading-7 text-[var(--service-muted)]">{feature.description}</p>
                <p className="mt-5 font-semibold">
                    {retry ? (english ? "We couldn’t verify your subscription. Please try again." : "구독 상태를 확인하지 못했습니다. 다시 시도해 주세요.")
                        : (english ? "Stock search, screening, analysis, and comparison require a paid subscription." : "유료 구독으로 종목 검색·발굴·분석·비교를 이용할 수 있습니다.")}
                </p>
                {(retry || access === "signed-out" || billingEnabled) ? (
                    <Link href={href} prefetch={false} className="service-button mt-5 inline-flex min-h-11 items-center rounded-lg bg-brand-ink px-4 font-semibold text-[var(--service-canvas)]">
                        {action}
                    </Link>
                ) : <p className="mt-3 text-[var(--service-muted)]">{english ? "New subscriptions are currently unavailable." : "현재 신규 구독을 신청할 수 없습니다."}</p>}
            </div>
        </section>
    );
}
