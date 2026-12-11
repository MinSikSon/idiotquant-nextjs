import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { getLocale } from "next-intl/server";
import { EARLY_ACCESS, earlyAccessStartPath, RESEARCH_FEATURES, type ResearchAccess, type ResearchPath } from "@/lib/researchAccess";
import { passPlans } from "@/app/(profile)/billing/PassPlanPricing";
import { isMemberSandboxCheckout } from "@/lib/server/billingAccess";
import { PageHeader } from "@/components/pageHeader";
import ResearchLockPreview from "@/components/research-lock-preview";
import { readLetterPick } from "@/lib/letterPick";

export default async function ResearchPaywall({ path, access, searchParams }: {
    path: ResearchPath;
    access: Exclude<ResearchAccess, "granted">;
    searchParams: Record<string, string | string[] | undefined>;
}) {
    const english = (await getLocale()) === "en";
    const titles: Record<ResearchPath, string> = { "/search": "Stock search", "/screener": "Stock screener", "/screener/legacy": "Stock screener", "/analyze": "Stock analysis", "/compare": "Stock comparison", "/backtest": "Backtest" };
    const descriptions: Record<ResearchPath, string> = {
        "/search": "Find Korean and US stocks by company name or ticker.",
        "/screener": "Find Korean and US stocks using financial filters and investing strategies.",
        "/screener/legacy": "Find Korean and US stocks using financial filters and investing strategies.",
        "/analyze": "Review financial statements, valuation estimates, and risk indicators for a stock.",
        "/compare": "Compare financial metrics and historical price changes across stocks.",
        "/backtest": "Evaluate strategies and portfolio performance using historical stock screening data.",
    };
    const stockAnalysis = path === "/search" || path === "/analyze";
    const feature = english ? { title: titles[path], description: descriptions[path] } : RESEARCH_FEATURES[path];
    const title = stockAnalysis ? (english ? "Stock analysis" : "종목 분석") : feature.title;
    const subscriptionDescription = english ? "Stock search, screening, analysis, and comparison require a paid subscription."
        : path === "/screener" ? "유료 구독으로 투자 빌드와 종목 검색·분석·비교를 이용할 수 있습니다."
        : "유료 구독으로 종목 검색·발굴·분석·비교를 이용할 수 있습니다.";
    const billingEnabled = process.env.NEXT_PUBLIC_PAYAPP_CHECKOUT === "true" || process.env.NEXT_PUBLIC_PADDLE_CHECKOUT === "true" || isMemberSandboxCheckout();
    const retry = access === "unavailable";
    const signedOut = access === "signed-out";
    const query = new URLSearchParams();
    for (const [key, values] of Object.entries(searchParams)) {
        for (const value of [values].flat()) {
            if (value !== undefined) query.append(key, value);
        }
    }
    const destination = query.size ? `${path}?${query}` : path;
    const href = retry ? destination : signedOut
        ? `/login?${new URLSearchParams({ callbackUrl: destination })}`
        : `/billing?${new URLSearchParams({ research: destination })}`;
    const action = retry ? (english ? "Try again" : "다시 확인")
        : signedOut ? (english ? "Sign in" : "로그인")
        : (english ? "View subscription" : "구독 안내 보기");
    const checkoutUnavailable = english ? "New subscriptions are currently unavailable." : "현재 신규 구독을 신청할 수 없습니다.";
    const launchPrice = `₩${passPlans["1m"].amount.toLocaleString("ko-KR")}`;
    const earlyAccessOffer = access === "early-access-required" && (
        <section aria-labelledby="early-access-offer" className="mt-4 rounded-lg border-2 border-[var(--service-ink)] bg-[var(--service-panel)] p-4 sm:p-5">
            <h2 id="early-access-offer" className="text-lg font-bold">{english ? "Early access members pay ₩0 now" : "얼리액세스 회원은 지금 ₩0"}</h2>
            <p className="mt-1 break-keep text-sm text-[var(--service-muted)]">
                {english ? "See financial trends and risk signals for every Korean and US stock. We will email you before paid plans start."
                    : "국내외 모든 종목의 재무 흐름과 위험 신호를 봅니다. 판매 시작 전에 메일로 알려 드립니다."}
            </p>
            <a href={earlyAccessStartPath(destination)} className="service-button mt-4 flex min-h-11 items-center justify-center bg-brand px-4 font-semibold text-brand-on hover:bg-brand-hover">
                {english ? "Start early access for free" : "얼리액세스로 무료 시작"}
            </a>
            <p className="mt-2 text-center text-sm text-[var(--service-muted)]">
                {english ? `${launchPrice} per month after launch` : `정식 판매 시 1개월 ${launchPrice}`}
            </p>
        </section>
    );

    if (stockAnalysis && !retry) {
        const subscriptionNote = signedOut
            ? (english ? "Sign in to check your access to stock analysis." : "종목 분석을 이용하려면 로그인해 주세요.")
            : (english ? "Analyzing real stocks requires a paid subscription." : "실제 종목을 분석하려면 유료 구독이 필요합니다.");
        const earlyNote = english ? `Early access members pay ₩0 now · ${launchPrice} per month after launch` : `얼리액세스 회원은 지금 ₩0 · 정식 판매 시 1개월 ${launchPrice}`;
        const offer = access === "early-access-required"
            ? { href: earlyAccessStartPath(destination), label: english ? "Start early access for free" : "얼리액세스로 무료 시작", note: earlyNote }
            : signedOut && EARLY_ACCESS
                ? { href: `/login?${new URLSearchParams({ callbackUrl: earlyAccessStartPath(destination) })}`, label: english ? "Sign in and start for free" : "로그인하고 무료로 시작", note: earlyNote }
                : signedOut || billingEnabled ? { href, label: action, note: subscriptionNote } : null;

        return (
            <section className="mx-auto w-full max-w-[60.5rem] px-4 pt-5 pb-36 sm:px-5 sm:pt-8">
                <PageHeader title={title} />
                <ResearchLockPreview pick={path === "/analyze" ? readLetterPick(searchParams) : null} english={english} action={offer ? <>
                    <a href={offer.href} className="service-button flex min-h-11 items-center justify-center bg-brand px-4 font-semibold text-brand-on hover:bg-brand-hover">{offer.label}</a>
                    <p className="mt-1.5 break-keep text-center text-sm text-[var(--service-muted)]">{offer.note}</p>
                </> : <p className="break-keep text-center text-sm text-[var(--service-muted)]">{checkoutUnavailable}</p>} />
            </section>
        );
    }

    return (
        <section className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6 sm:py-16">
            <PageHeader title={title} />
            <div className="rounded-lg border border-[var(--service-line)] bg-[var(--service-panel)] p-5 sm:p-8">
                <LockKeyhole aria-hidden="true" size={24} className="mb-4 text-brand-ink" />
                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
                <p className="mt-2 leading-7 text-[var(--service-muted)]">{feature.description}</p>
                {earlyAccessOffer || <><p className="mt-5 font-semibold">
                    {retry ? (english ? "We couldn’t verify your subscription. Please try again." : "구독 상태를 확인하지 못했습니다. 다시 시도해 주세요.")
                        : subscriptionDescription}
                </p>
                {(retry || signedOut || billingEnabled) ? (
                    <Link href={href} prefetch={false} className="service-button mt-5 inline-flex min-h-11 items-center rounded-lg bg-brand-ink px-4 font-semibold text-[var(--service-canvas)]">
                        {action}
                    </Link>
                ) : <p className="mt-3 text-[var(--service-muted)]">{checkoutUnavailable}</p>}</>}
            </div>
        </section>
    );
}
