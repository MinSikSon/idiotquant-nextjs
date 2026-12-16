"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useViewAsUser } from "@/lib/viewAsUser";
import styles from "./mailing.module.css";
import MorningPreview from "./MorningPreview";
import MailingChartPreview from "./MailingChartPreview";
import AuthButton from "@/components/authButton";
import PlanPicker, { usePlanPicker } from "@/app/(profile)/billing/PlanPicker";

import { mailingMarkets as markets, mailingCriteria as criteria } from "@/lib/mailingPreferences";

type Market = (typeof markets)[number]["id"];
type Step = "welcome" | "mail" | 1 | 2 | 3;
type Preview = { stocks: { ticker: string; name: string }[] } | { error: true };

const stepTitles = { mail: "stepMail", 1: "step1", 2: "step2", 3: "step3" } as const;
const researchParagraphs = ["research0", "research1", "research2", "research3", "research4", "research5", "research6", "research7"] as const;
const mailingParagraphs = ["mailing0", "mailing1", "mailing2", "mailing3", "mailing4", "mailing5", "mailing6", "mailing7", "mailing8", "mailing9", "mailing10"] as const;
// 종목 비교 화면을 설명하는 문단. 종목 비교는 관리자만 쓰므로 관리자에게만 보인다.
const compareParagraphs = new Set<string>(["research6", "mailing7"]);
const rounds = [0, 1, 2] as const;

const button = `service-button ${styles.control} px-3 py-2`;
const choice = `${styles.choice} relative block min-w-0 cursor-pointer`;
const face = `${button} flex w-full items-center justify-center gap-2 break-keep text-center text-sm lg:min-h-14 lg:text-base`;
export default function MailingOnboarding({ signedIn, email, marketIndicators }: { signedIn: boolean; email: string | null; marketIndicators?: ReactNode }) {
    const t = useTranslations("mailingOnboarding");
    const [step, setStep] = useState<Step>("welcome");
    const planPicker = usePlanPicker();
    const { data: session } = useSession();
    const viewAsUser = useViewAsUser();
    // 종목 발굴·분석·비교는 관리자에게만 보이는 메뉴라 그 안내도 관리자에게만 둔다.
    const isAdmin = (session?.user as { role?: string } | undefined)?.role === "admin" && !viewAsUser;
    const [selectedMarkets, setMarkets] = useState<Market[]>(["KR", "US"]);
    const [selectedCriteria, setCriteria] = useState([true, true, true, false]);
    const [previews, setPreviews] = useState<Partial<Record<Market, Preview>>>({});
    const previewRequest = useRef<AbortController | null>(null);
    const cancelPreview = useCallback(() => {
        previewRequest.current?.abort();
        previewRequest.current = null;
    }, []);
    const previewContainerRef = useCallback((node: HTMLDivElement | null) => {
        if (node) return cancelPreview;
    }, [cancelPreview]);
    const focusHeading = useCallback((heading: HTMLHeadingElement | null) => {
        heading?.focus({ preventScroll: step === "welcome" });
    }, [step]);

    function openPreview() {
        if (previewRequest.current) return;
        const request = new AbortController();
        previewRequest.current = request;
        const criteria = selectedCriteria.map(checked => checked ? "1" : "0").join("");
        setPreviews({});
        setStep(3);
        for (const market of selectedMarkets) {
            void (async () => {
                let preview: Preview;
                try {
                    const response = await fetch(`/api/mailing-preview?country=${market}&criteria=${criteria}`, {
                        signal: request.signal,
                    });
                    if (!response.ok) throw new Error("Preview unavailable");
                    preview = await response.json();
                } catch {
                    preview = { error: true };
                }
                if (!request.signal.aborted) setPreviews(current => ({ ...current, [market]: preview }));
            })();
        }
    }

    function goBack() {
        cancelPreview();
        setStep(step === "mail" ? "welcome" : step === 1 ? "mail" : step === 2 ? 1 : 2);
    }

    if (step === "welcome") {
        return (
            <div className={`${styles.page} ${styles.homePage}`}>
                <div className={styles.homeWelcome}>
                    <div className={styles.edition}>
                        <strong><i aria-hidden="true" />idiotquant morning</strong>
                        <span>{t("morning.edition")}</span>
                    </div>
                    <div className={styles.morningLayout}>
                        <div className={styles.morningStory}>
                            <div className={styles.morningIllustration}>
                                <Image src="/images/onboarding/newsletter-coyote.webp" width={404} height={440} sizes="180px" alt="" preload />
                            </div>
                            <h1 ref={focusHeading} tabIndex={-1} className="focus:outline-none">
                                {t("morning.headlineLead")}<br />{t("morning.headline")}
                            </h1>
                            <p>{t("morning.description")}</p>
                        </div>
                        <MorningPreview />
                        <div className={styles.morningAction}>
                            <Link href="/mailing" className={`service-button ${styles.control} ${styles.primary}`}>
                                {t(signedIn ? "mailSettings" : "morning.subscribe")} <span aria-hidden="true">→</span>
                            </Link>
                            <p>{t("morning.delivery")}</p>
                        </div>
                        {marketIndicators}
                    </div>
                    {planPicker.open && <PlanPicker onClose={planPicker.close} />}
                    <section className={styles.homeProse} aria-label={t("researchLabel")}>
                        {isAdmin && <>
                        <p>
                            {t.rich("adminScreener", { link: chunks => <Link href="/screener">{chunks}</Link> })}
                        </p>
                        <p>
                            {t.rich("adminAnalyze", { link: chunks => <Link href="/analyze">{chunks}</Link> })}
                        </p>
                        </>}
                        {researchParagraphs.filter(key => isAdmin || !compareParagraphs.has(key)).map(key => <p key={key}>{t.rich(key, { strong: chunks => <strong>{chunks}</strong> })}</p>)}
                    </section>
                    <section className={styles.homeProse} aria-label={t("mailingLabel")}>
                        {mailingParagraphs.filter(key => isAdmin || !compareParagraphs.has(key)).map(key => <p key={key}>{t.rich(key, { strong: chunks => <strong>{chunks}</strong> })}</p>)}
                    </section>
                </div>
                <footer className="mt-10 flex flex-wrap justify-center gap-x-4 gap-y-2 whitespace-nowrap text-[12px] text-neutral-400 dark:text-neutral-500">
                    <button type="button" aria-haspopup="dialog" onClick={planPicker.show} className="hover:text-neutral-600 dark:hover:text-neutral-300 transition-colors">{t("pricing")}</button>
                    <span aria-hidden className="text-neutral-300 dark:text-neutral-700">·</span>
                    <Link href="/terms" className="hover:text-neutral-600 dark:hover:text-neutral-300 transition-colors">{t("terms")}</Link>
                    <span aria-hidden className="text-neutral-300 dark:text-neutral-700">·</span>
                    <Link href="/privacy" className="hover:text-neutral-600 dark:hover:text-neutral-300 transition-colors">{t("privacy")}</Link>
                    <span aria-hidden className="text-neutral-300 dark:text-neutral-700">·</span>
                    <Link href="/refund" className="hover:text-neutral-600 dark:hover:text-neutral-300 transition-colors">{t("refund")}</Link>
                </footer>
            </div>
        );
    }

    return (
        <div ref={previewContainerRef} className={`${styles.page} relative grid min-h-[calc(100svh-4rem)] content-center pb-[calc(7rem+env(safe-area-inset-bottom))] ${step === "mail" ? "px-3 pt-10 sm:pt-5" : "px-6 pt-14"}`}>
            <div className={`mx-auto w-full ${step === "mail" ? "max-w-[51rem]" : step === 3 ? "max-w-3xl" : "max-w-md"}`}>
                {step !== "mail" && (
                    <Image src={step === 2 ? "/images/onboarding/newsletter-history-coyote.webp" : "/images/onboarding/newsletter-coyote.webp"}
                        width={404} height={440} alt="" className="mx-auto h-auto w-24 sm:w-32" />
                )}
                <section aria-labelledby="mailing-step" className="mt-5 min-w-0">
                    <h1 id="mailing-step" ref={focusHeading} tabIndex={-1} className={`${step === "mail" ? "mb-3" : "mb-6"} break-keep text-center text-2xl font-bold tracking-tight focus:outline-none sm:text-3xl`}>
                        {step === 1 && signedIn && email ? t("step1Email") : t(stepTitles[step])}
                    </h1>

                    {step === "mail" && <MailingChartPreview />}

                    {step === 1 && (signedIn ? (
                        <div className="space-y-2">
                            <h2 className="text-sm font-semibold">{t("email")}</h2>
                            {email ? <p className={`${styles.field} break-all rounded-lg p-3 font-medium`}>{email}</p>
                                : <p className="break-keep">{t("noEmail")}</p>}
                        </div>
                    ) : <div className={styles.providers}><AuthButton callbackUrl="/mailing" /></div>)}

                    {step === 2 && (
                        <div className="space-y-4 lg:space-y-6">
                            <fieldset>
                                <legend className="mb-2 font-semibold">{t("markets")}</legend>
                                <div className="grid grid-cols-2 gap-x-2 gap-y-3">
                                    {markets.map(({ id, flag }) => (
                                        <label key={id} className={choice}>
                                            <input type="checkbox" className="peer sr-only" checked={selectedMarkets.includes(id)}
                                                onChange={({ target }) => setMarkets(current => target.checked ? [...current, id] : current.filter(market => market !== id))} />
                                            <span className={face}><span aria-hidden="true">{flag}</span>{t(`market${id}`)}</span>
                                        </label>
                                    ))}
                                </div>
                            </fieldset>
                            <fieldset>
                                <legend className="mb-2 font-semibold">{t("criteria")}</legend>
                                <div className="grid gap-3 sm:grid-cols-2">
                                    {criteria.map((label, index) => (
                                        <label key={label} className={choice}>
                                            <input type="checkbox" className="peer sr-only" checked={selectedCriteria[index]}
                                                onChange={({ target }) => setCriteria(current => current.map((checked, position) => position === index ? target.checked : checked))} />
                                            <span className={face}>{t(`criterion${index as 0 | 1 | 2}`)}</span>
                                        </label>
                                    ))}
                                </div>
                            </fieldset>
                        </div>
                    )}

                    {step === 3 && (
                        <div className="grid gap-4 sm:grid-cols-2">
                            <p className={`${styles.field} rounded-lg p-3 text-sm [overflow-wrap:anywhere] sm:col-span-2`}><strong>{t("email")}</strong> {email}</p>
                            {markets.filter(({ id }) => selectedMarkets.includes(id)).map(({ id, flag }) => (
                                <section key={id} className={`${styles.field} rounded-lg p-3 sm:p-4`}>
                                    <h2 className="font-semibold"><span aria-hidden="true">{flag} </span>{t(`market${id}`)}</h2>
                                    <dl className="mt-2 divide-y divide-[var(--line)] text-sm">
                                        {rounds.map(index => (
                                            <div key={index} className="flex justify-between gap-2 py-2 break-keep">
                                                <dt>{t(`round${index}`)}</dt>
                                                <dd className="text-right font-medium">{t(`round${index}${selectedCriteria[index] ? "On" : "Off"}`)}</dd>
                                            </div>
                                        ))}
                                    </dl>
                                    <div className="mt-2 text-sm" aria-live="polite">
                                        <MarketPreview preview={previews[id]} />
                                    </div>
                                </section>
                            ))}
                            <p className="break-keep text-sm sm:col-span-2">{t("previewNote")}</p>
                        </div>
                    )}
                    {signedIn && step === 1 && (
                        <Link href="/mailing" className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">{t("existingSettings")}</Link>
                    )}
                </section>
            </div>

            <nav aria-label={t("stepNav")} className={`${styles.actions} fixed inset-x-0 bottom-0 z-30 border-t px-4 pt-2.5 pb-[calc(.625rem+env(safe-area-inset-bottom))] sm:px-8`}>
                <div className="mx-auto grid max-w-md grid-cols-2 gap-2">
                    <button type="button" className={button} onClick={goBack}>{t("back")}</button>
                    {step === 3 ? (
                        <Link href={{ pathname: "/mailing", query: { preference: `${[...selectedMarkets].sort().join(",")}:${selectedCriteria.map(Number).join("")}` } }} className={`${button} ${styles.primary} flex items-center justify-center break-keep text-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[var(--ink)]`}>
                            {t("subscribeFree")}
                        </Link>
                    ) : (
                        <button type="button" className={`${button} ${styles.primary}`}
                            disabled={(step === 1 && !email) || (step === 2 && selectedMarkets.length === 0)}
                            onClick={() => {
                                if (step === 2) openPreview();
                                else setStep(step === "mail" ? 1 : 2);
                            }}>{step === "mail" ? t("chooseAccount") : t("next", { step })}</button>
                    )}
                </div>
            </nav>
        </div>
    );
}

function MarketPreview({ preview }: { preview?: Preview }) {
    const t = useTranslations("mailingOnboarding");
    if (!preview) return <p>{t("previewLoading")}</p>;
    if ("error" in preview) return <p>{t("previewFailed")}</p>;
    if (preview.stocks.length === 0) return <p>{t("previewEmpty")}</p>;

    return (
        <details>
            <summary className="min-h-11 cursor-pointer py-3 font-semibold">{t("previewCount", { count: preview.stocks.length })}</summary>
            <ul className="divide-y divide-current/15">
                {preview.stocks.map(({ ticker, name }) => (
                    <li key={ticker} className="flex items-baseline justify-between gap-3 py-2">
                        <span className="min-w-0 break-words">{name}</span>
                        <span className="shrink-0 text-xs">{ticker}</span>
                    </li>
                ))}
            </ul>
        </details>
    );
}
