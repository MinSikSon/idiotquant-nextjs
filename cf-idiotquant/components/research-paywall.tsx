import Link from "next/link";
import { redirect } from "next/navigation";
import { LockKeyhole } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { EARLY_ACCESS, earlyAccessStartPath, type ResearchAccess, type ResearchPath } from "@/lib/researchAccess";
import { isMemberSandboxCheckout } from "@/lib/server/billingAccess";
import { PageHeader } from "@/components/pageHeader";
import ResearchLockPreview from "@/components/research-lock-preview";
import { readLetterPick } from "@/lib/letterPick";
import { readSearchedPick } from "@/lib/server/searchedPick";

export default async function ResearchPaywall({ path, access, searchParams }: {
    path: ResearchPath;
    access: Exclude<ResearchAccess, "granted">;
    searchParams: Record<string, string | string[] | undefined>;
}) {
    const t = await getTranslations("common.paywall");
    const featureKey = (path === "/screener/legacy" ? "screener" : path.slice(1)) as "search" | "screener" | "analyze" | "compare" | "backtest";
    const stockAnalysis = path === "/search" || path === "/analyze";
    const feature = { title: t(`features.${featureKey}.title`), description: t(`features.${featureKey}.description`) };
    const title = stockAnalysis ? t("stockAnalysis") : feature.title;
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
    const action = retry ? t("tryAgain")
        : signedOut ? t("signIn")
        : t("viewSubscription");
    const checkoutUnavailable = t("checkoutUnavailable");
    const earlyAccessOffer = access === "early-access-required" && (
        <section aria-labelledby="early-access-offer" className="mt-4 rounded-lg border-2 border-[var(--service-ink)] bg-[var(--service-panel)] p-4 sm:p-5">
            <h2 id="early-access-offer" className="text-lg font-bold">{t("earlyHeading")}</h2>
            <p className="mt-1 break-keep text-sm text-[var(--service-muted)]">
                {t("earlyBody")}
            </p>
            <a href={earlyAccessStartPath(destination)} className="service-button mt-4 flex min-h-11 items-center justify-center bg-brand px-4 font-semibold text-brand-on hover:bg-brand-hover">
                {t("earlyStart")}
            </a>
            <p className="mt-2 text-center text-sm text-[var(--service-muted)]">
                {t("noAutoRenew")}
            </p>
        </section>
    );

    if (stockAnalysis && !retry) {
        const subscriptionNote = signedOut
            ? t("signInNote")
            : t("subscriptionNote");
        const earlyNote = t("noAutoRenew");
        const offer = access === "early-access-required"
            ? { href: earlyAccessStartPath(destination), label: t("earlyStart"), note: earlyNote }
            : signedOut && EARLY_ACCESS
                ? { href: `/login?${new URLSearchParams({ callbackUrl: earlyAccessStartPath(destination) })}`, label: t("signInAndStart"), note: earlyNote }
                : signedOut || billingEnabled ? { href, label: action, note: subscriptionNote } : null;

        const ticker = typeof searchParams.ticker === "string" ? searchParams.ticker : "";
        const pick = path !== "/analyze" ? null
            : readLetterPick(searchParams) ?? (ticker ? await readSearchedPick(ticker, await getLocale()) : null);

        return (
            <section className="mx-auto w-full max-w-[60.5rem] px-4 pt-5 pb-36 sm:px-5 sm:pt-8">
                <PageHeader title={title} />
                <ResearchLockPreview pick={pick} action={offer ? <>
                    <a href={offer.href} className="service-button flex min-h-11 items-center justify-center bg-brand px-4 font-semibold text-brand-on hover:bg-brand-hover">{offer.label}</a>
                    <p className="mt-1.5 break-keep text-center text-sm text-[var(--service-muted)]">{offer.note}</p>
                </> : <p className="break-keep text-center text-sm text-[var(--service-muted)]">{checkoutUnavailable}</p>} />
            </section>
        );
    }

    // 종목 분석·검색 말고는 잠금 카드로 보여 줄 게 없으니, 로그인 전이면 바로 로그인으로 보낸다. 로그인 뒤 원래 화면으로 돌아온다.
    if (signedOut) redirect(href);

    return (
        <section className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6 sm:py-16">
            <PageHeader title={title} />
            <div className="rounded-lg border border-[var(--service-line)] bg-[var(--service-panel)] p-5 sm:p-8">
                <LockKeyhole aria-hidden="true" size={24} className="mb-4 text-brand-ink" />
                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
                <p className="mt-2 leading-7 text-[var(--service-muted)]">{feature.description}</p>
                {earlyAccessOffer || <><p className="mt-5 font-semibold">
                    {retry ? t("verifyFailed")
                        : t(path === "/screener" ? "requiresPaidScreener" : "requiresPaid")}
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
