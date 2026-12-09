"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import styles from "./onboarding/mailing.module.css";

export type LivePick = { ticker: string; name: string; score: number | null; reasons: { label: string; text: string }[] };
export type LiveSection = { market: "KR" | "US"; count: number | null; stocks: LivePick[] | null };

/** 지금 찍은 빌드로 내일 아침 메일에 담길 종목. 그래프는 유료 이력 데이터라 싣지 않고 맨 아래에 알린다. */
export default function MailingLivePreview({ buildName, sections, busy }: { buildName: string; sections: LiveSection[]; busy: boolean }) {
    const t = useTranslations("mailingSettings");
    const total = sections.reduce((sum, section) => sum + (section.stocks?.length ?? 0), 0);
    return (
        <article className={`${styles.chartMail} ${styles.flat}`} aria-label={t("liveTitle")} aria-busy={busy}>
            <p className={styles.mailSubject}>{t("liveSubject", { count: total })}</p>
            <div className={styles.mailPaper}>
                <header className={styles.mailHeading}>
                    <div>
                        <p>{t("liveKicker")}</p>
                        <h2><mark>{buildName}</mark></h2>
                        <p>{t("liveIntro")}</p>
                    </div>
                    <Image src="/images/onboarding/newsletter-coyote.webp" width={50} height={55} alt="" />
                </header>
                {sections.map(({ market, count, stocks }) => <section key={market} aria-label={t(`market${market}`)} data-busy={busy} className={styles.livePicks}>
                    <h3 className={styles.mailToday}>
                        {t("liveMarket", { market: t(`count${market}`), count: stocks?.length ?? 0 })}
                        {count !== null && <small> {t("liveCandidates", { count })}</small>}
                    </h3>
                    {stocks === null
                        ? <p className={styles.mailFoot}>{t("liveLoading")}</p>
                        : stocks.length === 0
                            ? <p className={styles.mailFoot}>{t("liveEmpty")}</p>
                            : <ol>
                                {stocks.map(({ ticker, name, score, reasons }, rank) => <li key={ticker} className={styles.livePick}>
                                    <b data-first={rank === 0}>{rank + 1}</b>
                                    <span className={styles.liveName}>{name} <small>{ticker}</small></span>
                                    {score !== null && <span className={styles.liveScore}>{t("liveScore")} <em>{score}</em></span>}
                                    {reasons.length > 0 && <span className={styles.liveReasons}>
                                        {reasons.map(({ label, text }) => <span key={label}><b>{label}</b> {text}</span>)}
                                    </span>}
                                </li>)}
                            </ol>}
                </section>)}
                <p className={`${styles.mailFoot} mt-4`}>{t("liveFoot")}</p>
            </div>
        </article>
    );
}
