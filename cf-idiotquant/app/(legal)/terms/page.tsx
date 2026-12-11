import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import { legalT, LegalHeader, Sections } from "../legalDoc";

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("legal.terms");
    return {
        title: t("title"),
        robots: { index: true, follow: true },
        alternates: { canonical: '/terms' },
    };
}

const SELLER_NAME = "MINSIK SON";
const CONTACT_EMAIL = "tofu89223@gmail.com";
const SECTIONS = ["s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8", "s9", "s10", "s11", "s12"];

export default async function TermsPage() {
    const t = await legalT("legal.terms");
    const doc = await getTranslations("legal.doc");
    return (
        <div className="text-neutral-700 dark:text-neutral-300">
            <LegalHeader title={t("title")} />

            <Sections t={t} ids={SECTIONS} highlight={["s7"]} />

            <p className="mt-8 pt-6 border-t border-neutral-100 dark:border-border-subtle-dark text-xs text-neutral-400 dark:text-neutral-500">
                {t("footer", { date: doc("date") })}
                <br />
                {t.rich("operator", {
                    seller: SELLER_NAME,
                    email: CONTACT_EMAIL,
                    mail: (chunks: ReactNode) => <a href={`mailto:${CONTACT_EMAIL}`} className="underline underline-offset-2">{chunks}</a>,
                })}
            </p>
        </div>
    );
}
