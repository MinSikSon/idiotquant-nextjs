import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import Link from "next/link";
import { HeroStanding } from "@/components/hero";
import { LoginAuthWrapper } from "./components/LoginAuthWrapper";
import { WithdrawCooldownBanner } from "./components/WithdrawCooldownBanner";
import styles from "./login.module.css";

export default async function LoginPage() {
    const t = await getTranslations("login");
    return (
        <div className={`landing-style-page ${styles.page}`}>
            <div className={styles.content}>
                <section className={styles.login} aria-labelledby="login-title">
                    <HeroStanding className={styles.hero} />
                    <div className={styles.loginBody}>
                        <h1 id="login-title">{t("title")}</h1>
                        <p className={styles.heroNote}>{t("heroNote")}</p>
                        <Suspense fallback={null}><WithdrawCooldownBanner /></Suspense>
                        <div className={styles.auth}>
                            <Suspense fallback={<div className="h-24 animate-pulse rounded-xl bg-neutral-200 dark:bg-surface-dark-elevated motion-reduce:animate-none" />}>
                                <LoginAuthWrapper />
                            </Suspense>
                        </div>
                        <p className={styles.accountNote}>{t("accountNote")}</p>
                        <p className={styles.terms}>{t.rich("consent", { terms: text => <Link href="/terms">{text}</Link>, privacy: text => <Link href="/privacy">{text}</Link> })}</p>
                    </div>
                </section>
            </div>
        </div>
    );
}
