import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { type ResearchAccess, type ResearchPath } from "@/lib/researchAccess";
import { isMemberSandboxCheckout } from "@/lib/server/billingAccess";
import { PageHeader } from "@/components/pageHeader";
import StockAnalysisPreview from "@/components/stock-analysis-preview";

export default async function ResearchPaywall({ path, access, searchParams }: {
    path: ResearchPath;
    access: Exclude<ResearchAccess, "granted">;
    searchParams: Record<string, string | string[] | undefined>;
}) {
    const locale = await getLocale();
    const t = await getTranslations("common.paywall");
    const id = path.slice(1) as "search" | "screener" | "analyze" | "compare" | "backtest";
    const feature = { title: t(`features.${id}.title`), description: t(`features.${id}.description`) };
    const stockAnalysis = path === "/search" || path === "/analyze";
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
    const action = retry ? t("tryAgain") : signedOut ? t("signIn") : t("viewSubscription");
    const checkoutUnavailable = t("checkoutUnavailable");

    if (stockAnalysis && !retry) {
        const subscriptionNote = signedOut
            ? t("signInNote")
            : t("subscriptionNote");

        return (
            <section className="mx-auto w-full max-w-[60.5rem] px-4 py-5 sm:px-5 sm:py-8">
                <PageHeader title={title} />
                <StockAnalysisPreview locale={locale} />
                <footer className="mt-4 flex flex-col gap-2 pb-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                    <p className="break-keep text-sm text-[var(--service-muted)]">
                        {signedOut || billingEnabled ? subscriptionNote : checkoutUnavailable}
                    </p>
                    {(signedOut || billingEnabled) && (
                        <Link href={href} prefetch={false} className="service-button inline-flex min-h-11 shrink-0 items-center justify-center bg-brand px-4 py-2 font-semibold text-brand-on hover:bg-brand-hover">
                            {action}
                        </Link>
                    )}
                </footer>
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
                <p className="mt-5 font-semibold">
                    {retry ? t("verifyFailed") : t("requiresPaid")}
                </p>
                {(retry || signedOut || billingEnabled) ? (
                    <Link href={href} prefetch={false} className="service-button mt-5 inline-flex min-h-11 items-center rounded-lg bg-brand-ink px-4 font-semibold text-[var(--service-canvas)]">
                        {action}
                    </Link>
                ) : <p className="mt-3 text-[var(--service-muted)]">{checkoutUnavailable}</p>}
            </div>
        </section>
    );
}
