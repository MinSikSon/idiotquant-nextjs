"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import ThemeChanger from "@/components/theme_changer";
import styles from "./mailing.module.css";
import AuthButton from "@/components/authButton";
import { getScanDailyList } from "@/lib/features/algorithmTrade/algorithmTradeAPI";
import { applyFilters, DEFAULT_SORT, sortList } from "@/app/(screener)/screener/filters";
import { worldcupFilters, worldcupRounds } from "@/app/(screener)/screener/worldcup";

const markets = [
    { id: "KR", label: "국내주식", flag: "🇰🇷" },
    { id: "US", label: "미국주식", flag: "🇺🇸" },
] as const;
type Market = (typeof markets)[number]["id"];
type Preview = { stocks: { ticker: string; name: string }[] } | { error: true };

const criteria = ["흑자 기업", "이익 대비 저렴한 주가", "자산 대비 저렴한 주가", "활발한 거래"];
const button = `service-button ${styles.control} px-3 py-2`;
const choice = `${styles.choice} relative block min-w-0 cursor-pointer`;
const face = `${button} flex w-full items-center justify-center gap-2 break-keep text-center text-sm lg:min-h-14 lg:text-base`;

export default function MailingOnboarding({ signedIn, email }: { signedIn: boolean; email: string | null }) {
    const [step, setStep] = useState(signedIn ? 1 : 0);
    const [selectedMarkets, setMarkets] = useState<Market[]>(["KR", "US"]);
    const [selectedCriteria, setCriteria] = useState([true, true, true, true]);
    const [previews, setPreviews] = useState<Partial<Record<Market, Preview>>>({});
    const heading = useRef<HTMLHeadingElement>(null);
    const title = ["아침 메일을 받을 계정을 선택하세요", "어떤 종목을 받아볼까요?", "내 투자 조건에 맞는 종목"][step - 1];

    useEffect(() => {
        heading.current?.focus();
    }, [step]);

    useEffect(() => {
        if (step !== 3) return;
        let active = true;
        for (const market of selectedMarkets) {
            void (async () => {
                let preview: Preview;
                try {
                    const result = await getScanDailyList(undefined, undefined, undefined, market);
                    const matches = applyFilters(result.data, {
                        country: market,
                        strategies: new Set(), q: "", markets: new Set(), sectors: new Set(),
                        excludeHoldings: false, excludePreferred: false, excludeAdr: false,
                        excludeHalted: false, excludeManaged: false, excludeDelisting: false,
                        maxW52Pos: 0, minMarketCap: 0, minRoe: 0, minNcav: 0,
                        ...worldcupFilters(selectedCriteria.map(checked => checked ? "a" : "b"), market),
                    });
                    preview = {
                        stocks: sortList(matches, DEFAULT_SORT, "desc").slice(0, 20).map(stock => ({
                            ticker: String(stock.ticker),
                            name: String(stock.name || stock.ticker),
                        })),
                    };
                } catch {
                    preview = { error: true };
                }
                if (active) setPreviews(current => ({ ...current, [market]: preview }));
            })();
        }
        return () => { active = false; };
    }, [step, selectedMarkets, selectedCriteria]);

    if (step === 0) {
        return (
            <div className={`${styles.page} ${styles.welcome} relative`}>
                <div className="absolute right-4 top-2 sm:right-8">
                    <ThemeChanger compact />
                </div>
                <div className={styles.welcomeContent}>
                    <Image src="/images/onboarding/newsletter-coyote.webp" width={404} height={440} alt=""
                        className="mx-auto h-auto w-24 sm:w-32" />
                    <h1 ref={heading} tabIndex={-1} className="mt-5 text-3xl font-bold tracking-tight focus:outline-none sm:text-4xl">아침 종목 메일</h1>
                    <p className="mt-3 text-base text-[var(--muted)] sm:text-lg">관심 시장과 투자 조건을 골라보세요.</p>
                    <button type="button" className={`service-button ${styles.control} ${styles.primary} ${styles.startButton}`} onClick={() => setStep(1)}>
                        시작하기
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className={`${styles.page} relative grid min-h-[calc(100svh-4rem)] content-center px-6 pb-28 pt-14`}>
            <div className="absolute right-4 top-2 sm:right-8">
                <ThemeChanger compact />
            </div>
            <div className={`mx-auto w-full ${step === 3 ? "max-w-3xl" : "max-w-md"}`}>
                <Image src={step === 2 ? "/images/onboarding/newsletter-history-coyote.webp" : "/images/onboarding/newsletter-coyote.webp"}
                    width={404} height={440} alt="" className="mx-auto h-auto w-24 sm:w-32" />
                <section aria-labelledby="mailing-step" className="mt-5 min-w-0">
                    <h1 id="mailing-step" ref={heading} tabIndex={-1} className="mb-6 break-keep text-center text-2xl font-bold tracking-tight focus:outline-none sm:text-3xl">
                        {step === 1 && signedIn && email ? "수신 이메일을 확인하세요" : title}
                    </h1>

                    {step === 1 && (signedIn ? (
                        <div className="space-y-2">
                            <h2 className="text-sm font-semibold">수신 이메일</h2>
                            {email ? <p className={`${styles.field} break-all rounded-lg p-3 font-medium`}>{email}</p>
                                : <p className="break-keep">계정에 연결된 이메일이 없습니다. 이메일 주소 등록과 인증은 수신 설정에서 할 수 있습니다.</p>}
                        </div>
                    ) : <div className={styles.providers}><AuthButton callbackUrl="/mailing/onboarding" /></div>)}

                    {step === 2 && (
                        <div className="space-y-4 lg:space-y-6">
                            <fieldset>
                                <legend className="mb-2 font-semibold">관심 시장</legend>
                                <div className="grid grid-cols-2 gap-x-2 gap-y-3">
                                    {markets.map(({ id, label, flag }) => (
                                        <label key={id} className={choice}>
                                            <input type="checkbox" className="peer sr-only" checked={selectedMarkets.includes(id)}
                                                onChange={({ target }) => setMarkets(current => target.checked ? [...current, id] : current.filter(market => market !== id))} />
                                            <span className={face}><span aria-hidden="true">{flag}</span>{label}</span>
                                        </label>
                                    ))}
                                </div>
                            </fieldset>
                            <fieldset>
                                <legend className="mb-2 font-semibold">투자 조건</legend>
                                <div className="grid gap-3 sm:grid-cols-2">
                                    {criteria.map((label, index) => (
                                        <label key={label} className={choice}>
                                            <input type="checkbox" className="peer sr-only" checked={selectedCriteria[index]}
                                                onChange={({ target }) => setCriteria(current => current.map((checked, position) => position === index ? target.checked : checked))} />
                                            <span className={face}>{label}</span>
                                        </label>
                                    ))}
                                </div>
                            </fieldset>
                        </div>
                    )}

                    {step === 3 && (
                        <div className="grid gap-4 sm:grid-cols-2">
                            <p className={`${styles.field} rounded-lg p-3 text-sm [overflow-wrap:anywhere] sm:col-span-2`}><strong>수신 이메일</strong> {email}</p>
                            {markets.filter(({ id }) => selectedMarkets.includes(id)).map(({ id, label, flag }) => (
                                <section key={id} className={`${styles.field} rounded-lg p-3 sm:p-4`}>
                                    <h2 className="font-semibold"><span aria-hidden="true">{flag} </span>{label}</h2>
                                    <dl className="mt-2 divide-y divide-[var(--line)] text-sm">
                                        {worldcupRounds(id).map((round, index) => (
                                            <div key={round.label} className="flex justify-between gap-2 py-2 break-keep">
                                                <dt>{round.label}</dt>
                                                <dd className="text-right font-medium">{(selectedCriteria[index] ? round.a : round.b).value}</dd>
                                            </div>
                                        ))}
                                    </dl>
                                    <div className="mt-2 text-sm" aria-live="polite">
                                        <MarketPreview preview={previews[id]} />
                                    </div>
                                </section>
                            ))}
                            <p className="break-keep text-sm sm:col-span-2">선택한 조건은 미리보기에만 적용됩니다. 무료 종목 메일은 관리자가 지정한 종목을 보내드립니다.</p>
                        </div>
                    )}
                    {signedIn && step === 1 && (
                        <Link href="/mailing" className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">기존 메일 수신 설정</Link>
                    )}
                </section>
            </div>

            <nav aria-label="단계 이동" className={`${styles.actions} fixed inset-x-0 bottom-0 z-30 border-t px-4 pt-2.5 pb-[calc(.625rem+env(safe-area-inset-bottom))] sm:px-8`}>
                <div className="mx-auto grid max-w-md grid-cols-2 gap-2">
                    <button type="button" className={button} disabled={step === 1 && signedIn} onClick={() => setStep(step - 1)}>이전</button>
                    {step === 3 ? (
                        <Link href="/mailing" className={`${button} ${styles.primary} flex items-center justify-center break-keep text-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[var(--ink)]`}>
                            무료 종목 메일 신청
                        </Link>
                    ) : (
                        <button type="button" className={`${button} ${styles.primary}`}
                            disabled={(step === 1 && !email) || (step === 2 && selectedMarkets.length === 0)}
                            onClick={() => {
                                if (step === 2) setPreviews({});
                                setStep(step + 1);
                            }}>다음 ({step}/3)</button>
                    )}
                </div>
            </nav>
        </div>
    );
}

function MarketPreview({ preview }: { preview?: Preview }) {
    if (!preview) return <p>최근 스캔 결과를 불러오는 중입니다.</p>;
    if ("error" in preview) return <p>스캔 결과를 불러오지 못했습니다.</p>;
    if (preview.stocks.length === 0) return <p>조건에 맞는 종목이 없습니다.</p>;

    return (
        <details>
            <summary className="min-h-11 cursor-pointer py-3 font-semibold">최근 스캔 종목 {preview.stocks.length}개</summary>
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
