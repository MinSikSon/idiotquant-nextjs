"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";

export default function LegalLayout({ children }: { children: React.ReactNode }) {
    const t = useTranslations("legal.nav");
    const { data: session } = useSession();
    const isAdmin = (session?.user as { role?: string } | undefined)?.role === "admin";
    return (
        <div className="min-h-screen bg-surface-canvas dark:bg-surface-dark-canvas px-4 py-10 md:py-16">
            <div className="mx-auto max-w-2xl lg:max-w-none">

                {/* Brand */}
                <div className="flex justify-center mb-8">
                    <Link href="/" className="group flex items-center gap-3">
                        <div className="w-10 h-10 bg-brand rounded-2xl flex items-center justify-center shadow-sm shadow-brand/20">
                            <span className="text-brand-on text-[12px] font-black italic leading-none">IQ</span>
                        </div>
                        <span className="font-black tracking-tighter text-lg text-neutral-900 dark:text-white">
                            IDIOT<span className="text-brand-ink">QUANT</span>
                        </span>
                    </Link>
                </div>

                <article className="desktop-document bg-surface-card dark:bg-surface-dark-card rounded-2xl border border-neutral-200 dark:border-border-subtle-dark px-6 py-8 md:px-10 md:py-10">
                    {children}
                </article>

                {/* Footer nav */}
                <div className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 whitespace-nowrap text-[12px] text-neutral-400 dark:text-neutral-500">
                    {isAdmin && <Link href="/data-sources" className="hover:text-neutral-600 dark:hover:text-neutral-300 transition-colors">{t("dataSources")}</Link>}
                    <Link href="/terms" className="hover:text-neutral-600 dark:hover:text-neutral-300 transition-colors">{t("terms")}</Link>
                    <span className="text-neutral-200 dark:text-neutral-700">·</span>
                    <Link href="/privacy" className="hover:text-neutral-600 dark:hover:text-neutral-300 transition-colors">{t("privacy")}</Link>
                    <span className="text-neutral-200 dark:text-neutral-700">·</span>
                    <Link href="/refund" className="hover:text-neutral-600 dark:hover:text-neutral-300 transition-colors">{t("refund")}</Link>
                    <span className="text-neutral-200 dark:text-neutral-700">·</span>
                    <Link href="/login" className="hover:text-neutral-600 dark:hover:text-neutral-300 transition-colors">{t("login")}</Link>
                </div>
            </div>
        </div>
    );
}
