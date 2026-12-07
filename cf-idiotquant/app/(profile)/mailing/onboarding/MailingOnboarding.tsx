"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useViewAsUser } from "@/lib/viewAsUser";
import styles from "./mailing.module.css";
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
const rounds = [0, 1, 2] as const;

const button = `service-button ${styles.control} px-3 py-2`;
const choice = `${styles.choice} relative block min-w-0 cursor-pointer`;
const face = `${button} flex w-full items-center justify-center gap-2 break-keep text-center text-sm lg:min-h-14 lg:text-base`;
// 분기별 주가처럼 지그재그로 들어와 적정가 원(r=112)으로 수렴하는 선
const PRICE_TICKS = [[64, 274], [74, 284], [86, 262], [96, 270], [104, 250]];
const PRICE_SPIRAL = "M52 292L64 274L74 284L86 262L96 270L104 250L92 241L82 231L74 219L67 206L63 191L62 176L62 162L66 147L71 134L78 121L87 110L97 100L107 91L119 83L131 76L144 71L157 67L172 65L186 65L201 67L215 71L229 77L241 86L252 96L261 108L268 122L272 136L275 150L276 165L274 179L271 193L267 207L261 220L254 232L245 244L235 254L223 263L211 271L197 276L182 280L167 281L152 280L137 276L123 270L110 262L99 253L89 242L80 229L74 216L69 202L65 188L64 174L64 159L65 145L69 130L75 116L82 103L92 91L103 81L115 72L129 66L144 61L159 59L174 59L189 61L204 66L217 72L230 79L242 89L252 99L261 111L269 124L275 138L279 152L281 167L281 183L278 198L274 212L267 226L259 239L248 250L236 260L223 268L209 274L195 278L180 280L164 280L149 278L135 275L121 269L108 262L95 252L85 242L75 229L68 216L62 202L59 187L58 171L59 156L62 141L67 127L74 113L82 100L93 89L105 79L118 71L132 65L146 61L162 58L177 58";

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
            <div className={`${styles.page} ${styles.welcome} ${styles.homePage} relative`}>
                <div className={styles.homeWelcome}>
                    <div className={styles.welcomeContent}>
                        <svg className={styles.homeOrbit} viewBox="0 0 900 900" aria-hidden="true">
                            <ellipse cx="450" cy="450" rx="402" ry="392" transform="rotate(-6 450 450)" />
                            <ellipse cx="452" cy="446" rx="396" ry="405" transform="rotate(11 450 450)" />
                            <circle className={styles.fairValue} cx="450" cy="450" r="398" />
                        </svg>
                        <div className={styles.welcomeIllustration}>
                            <svg className={styles.priceSpiral} viewBox="0 0 340 340" aria-hidden="true">
                                <circle className={styles.fairValue} cx="170" cy="170" r="112" />
                                <path d={PRICE_SPIRAL} />
                                {PRICE_TICKS.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3" className={i % 2 ? styles.tickDown : styles.tickUp} />)}
                            </svg>
                            <Image src="/images/onboarding/newsletter-coyote.webp" width={404} height={440} alt="" />
                        </div>
                        <div className={styles.welcomeCopy}>
                            <p className={styles.welcomeSchedule}>{t("schedule")}</p>
                            <h1 ref={focusHeading} tabIndex={-1} className="focus:outline-none">{t("title")}</h1>
                            <p className={styles.welcomeSummary}>
                                {t.rich("summary", { br: () => <br /> })}
                            </p>
                            {signedIn ? (
                                <Link href="/mailing" className={`service-button ${styles.control} ${styles.primary} ${styles.startButton} inline-flex items-center justify-center`}>
                                    {t("mailSettings")}
                                </Link>
                            ) : (
                                <button type="button" className={`service-button ${styles.control} ${styles.primary} ${styles.startButton}`} onClick={planPicker.show}>
                                    {t("subscribe")}
                                </button>
                            )}
                        </div>
                        {marketIndicators}
                    </div>
                    {planPicker.open && <PlanPicker onClose={planPicker.close} />}
                    <section className={`${styles.homeProse} ${styles.homeResearch}`} aria-label={t("researchLabel")}>
                        {isAdmin && <>
                        <p>
                            <Link href="/screener">종목 발굴</Link>에서 국내·미국 주식을 흑자 여부, 거래량, 이익 대비 주가, 자산 대비 주가로 좁힐 수 있어요.
                            수익성 조건과 자산 조건을 함께 걸면 두 기준을 모두 통과한 후보만 남습니다.
                            퀀트 투자가 처음이라면 PBR 같은 기준 하나부터 정해 보세요.
                        </p>
                        <p>
                            <Link href="/analyze">종목 분석</Link>에서 현재가와 전략별 적정가치를 확인하고, <Link href="/compare">종목 비교</Link>에서 여러 기업의 주가와 재무 지표를 나란히 살펴보세요.
                        </p>
                        </>}
                        {researchParagraphs.map(key => <p key={key}>{t.rich(key, { strong: chunks => <strong>{chunks}</strong> })}</p>)}
                    </section>
                    <section className={`${styles.homeProse} ${styles.homeMailing}`} aria-label={t("mailingLabel")}>
                        {mailingParagraphs.map(key => <p key={key}>{t.rich(key, { strong: chunks => <strong>{chunks}</strong> })}</p>)}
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
