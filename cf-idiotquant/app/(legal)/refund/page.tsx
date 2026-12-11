import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import Link from "next/link";
import { legalT, LegalHeader, Section, Sections } from "../legalDoc";

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("legal.refund");
    return {
        title: t("title"),
        robots: { index: true, follow: true },
        alternates: { canonical: '/refund' },
    };
}

const SELLER_NAME = "MINSIK SON";

export default async function RefundPage() {
    const t = await legalT("legal.refund");
    const doc = await getTranslations("legal.doc");
    const values = { seller: SELLER_NAME };
    const steps = (t.raw("s3.items") as unknown[]).map((_, i) => t.rich(`s3.items.${i}`, {
        link: (chunks: ReactNode) => <Link href="/billing" className="font-semibold text-brand-ink underline underline-offset-4">{chunks}</Link>,
    }));
    return (
        <div className="text-neutral-700 dark:text-neutral-300">
            <LegalHeader title={t("title")} />

            <Sections t={t} ids={["s1", "s2"]} highlight={["s2"]} values={values} />

            <Section title={t("s3.title")}>
                <ol className="list-decimal pl-5 space-y-1.5 marker:text-neutral-400 dark:marker:text-neutral-500">
                    {steps.map((step, i) => <li key={i} className="pl-1">{step}</li>)}
                </ol>
            </Section>

            <Sections t={t} ids={["s4", "s5", "s6"]} values={values} />

            <p className="mt-8 pt-6 border-t border-neutral-100 dark:border-border-subtle-dark text-xs text-neutral-400 dark:text-neutral-500">
                {t("footer", { date: doc("date") })}
            </p>
        </div>
    );
}
