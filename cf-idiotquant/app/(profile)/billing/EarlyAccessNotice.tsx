import Link from "next/link";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { ResearchPath } from "@/lib/researchAccess";
import { researchKey } from "./localeFormat";

export default function EarlyAccessNotice({ researchDestination, children }: {
    researchDestination?: { path: ResearchPath; href: string };
    children?: ReactNode;
}) {
    const t = useTranslations("billing");
    return (
        <main className="mx-auto w-full max-w-2xl space-y-6 px-4 py-6 text-neutral-900 dark:text-neutral-100 sm:px-6 sm:py-10">
            <div>
                <Link href="/profile" className="inline-flex min-h-11 items-center text-sm font-medium text-brand-ink hover:underline">{t("myAccount")}</Link>
                <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("title")}</h1>
            </div>
            <section aria-labelledby="early-access-title" className="rounded-lg border border-neutral-300 bg-surface-card p-4 dark:border-border-subtle-dark dark:bg-surface-dark-card sm:p-5">
                <h2 id="early-access-title" className="text-lg font-semibold">{t("early.title")}</h2>
                <p className="mt-2 text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
                    {t("early.body1")}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
                    {t("early.body2")}
                </p>
                <Link href={researchDestination?.href ?? "/analyze"} prefetch={false}
                    className="service-button mt-4 inline-flex min-h-11 items-center bg-brand px-4 text-sm font-semibold text-brand-on hover:bg-brand-hover">
                    {t("useFeature", { feature: t(`research.${researchKey(researchDestination?.path ?? "/analyze")}.title`) })}
                </Link>
            </section>
            {children}
            <section aria-labelledby="pass-benefits-title" className="rounded-lg border border-neutral-300 bg-surface-card p-4 dark:border-border-subtle-dark dark:bg-surface-dark-card sm:p-5">
                <h2 id="pass-benefits-title" className="text-lg font-semibold">{t("passBenefits")}</h2>
                <dl className="mt-3 space-y-2 break-keep text-sm leading-relaxed">
                    {(["/analyze"] as const).map(path => (
                        <div key={path}>
                            <dt className="inline font-semibold">{t(`research.${researchKey(path)}.title`)}</dt>{" "}
                            <dd className="inline text-neutral-600 dark:text-neutral-300">{t(`research.${researchKey(path)}.description`)}</dd>
                        </div>
                    ))}
                </dl>
            </section>
        </main>
    );
}
