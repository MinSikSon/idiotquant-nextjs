import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import { legalT, LegalHeader, Section, Sections } from "../legalDoc";

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("legal.privacy");
    return {
        title: t("title"),
        robots: { index: true, follow: true },
        alternates: { canonical: '/privacy' },
    };
}

const CONTACT_EMAIL = "tofu89223@gmail.com";

export default async function PrivacyPage() {
    const t = await legalT("legal.privacy");
    const doc = await getTranslations("legal.doc");
    return (
        <div className="text-neutral-700 dark:text-neutral-300">
            <LegalHeader title={t("title")} />

            <p className="text-sm leading-relaxed mb-7">{t("intro")}</p>

            <Sections t={t} ids={["s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8", "s9"]} />

            <Section title={t("s10.title")} highlight>
                <p>{t("s10.body")}</p>
                <ul className="mt-2 space-y-1 text-sm">
                    <li>· {t("s10.officer")}</li>
                    <li>· {t("s10.contact")} <a href={`mailto:${CONTACT_EMAIL}`} className="text-brand-ink underline underline-offset-2">{CONTACT_EMAIL}</a></li>
                </ul>
                <p className="mt-2 text-xs text-neutral-400 dark:text-neutral-500">{t("s10.outro")}</p>
            </Section>

            <Sections t={t} ids={["s11"]} />

            <p className="mt-8 pt-6 border-t border-neutral-100 dark:border-border-subtle-dark text-xs text-neutral-400 dark:text-neutral-500">
                {t("footer", { date: doc("date") })}
            </p>
        </div>
    );
}
