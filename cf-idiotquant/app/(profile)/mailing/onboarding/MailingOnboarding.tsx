"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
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
const button = "service-button min-h-11 border border-current/20 bg-[var(--service-soft)] px-4 py-2 font-semibold";
const choice = "relative grid min-h-12 min-w-0 cursor-pointer place-items-center";
const face = `${button} flex w-full items-center justify-center gap-2 break-keep text-center text-sm peer-checked:[--button-rest-depth:0px] peer-checked:bg-[var(--service-ink)] peer-checked:text-[var(--service-canvas)] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2`;

export default function MailingOnboarding({ signedIn, email }: { signedIn: boolean; email: string | null }) {
    const [step, setStep] = useState(1);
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

    return (
        <main className="min-h-[calc(100svh-4rem)] bg-[var(--service-canvas)] px-4 pb-32 pt-6 text-[var(--service-ink)] sm:px-8 lg:grid lg:content-center">
            <div className="mx-auto grid w-full max-w-xl items-center gap-5 lg:max-w-7xl lg:grid-cols-[1fr_minmax(0,34rem)_1fr]">
                <aside className="mx-auto flex w-full max-w-72 items-center justify-center gap-3 lg:col-start-3 lg:row-start-1 lg:flex-col">
                    <Image src={step === 2 ? "/images/onboarding/newsletter-history-coyote.webp" : "/images/onboarding/newsletter-coyote.webp"}
                        width={404} height={440} alt="" className="h-auto w-20 lg:w-full" />
                    {step === 1 && <p className="order-first rounded-[40%_55%_44%_51%] border-2 border-current bg-[var(--service-soft)] px-5 py-4 text-center text-sm font-semibold break-keep shadow-[2px_3px_currentColor] lg:-rotate-3">{title}</p>}
                </aside>

                <section aria-labelledby="mailing-step" className="min-w-0 rounded-2xl border border-current/15 p-5 sm:p-8 lg:col-start-2 lg:row-start-1">
                    <h1 id="mailing-step" ref={heading} tabIndex={-1} className="mb-5 text-2xl font-bold break-keep focus:outline-none sm:text-3xl">
                        {step === 1 ? "아침 종목 메일" : title}
                    </h1>

                    {step === 1 && (signedIn ? (
                        <div className="space-y-2">
                            <h2 className="text-sm font-semibold">수신 이메일</h2>
                            {email ? <p className="break-all rounded-lg bg-[var(--service-soft)] p-3 font-medium">{email}</p>
                                : <p className="break-keep">계정에 연결된 이메일이 없습니다. 이메일 주소 등록과 인증은 수신 설정에서 할 수 있습니다.</p>}
                        </div>
                    ) : <AuthButton callbackUrl="/mailing/onboarding" />)}

                    {step === 2 && (
                        <div className="space-y-6">
                            <fieldset>
                                <legend className="mb-2 font-semibold">관심 시장</legend>
                                <div className="grid grid-cols-2 gap-3">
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
                        <div className="space-y-4">
                            <p className="break-all text-sm"><strong>수신 이메일</strong> {email}</p>
                            {markets.filter(({ id }) => selectedMarkets.includes(id)).map(({ id, label, flag }) => (
                                <section key={id} className="rounded-lg border border-current/15 p-4">
                                    <h2 className="font-semibold"><span aria-hidden="true">{flag} </span>{label}</h2>
                                    <dl className="mt-2 divide-y divide-current/15 text-sm">
                                        {worldcupRounds(id).map((round, index) => (
                                            <div key={round.label} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2">
                                                <dt>{round.label}</dt>
                                                <dd className="font-medium">{(selectedCriteria[index] ? round.a : round.b).value}</dd>
                                            </div>
                                        ))}
                                    </dl>
                                    <div className="mt-2 text-sm" aria-live="polite">
                                        <MarketPreview preview={previews[id]} />
                                    </div>
                                </section>
                            ))}
                            <p role="status" className="break-keep text-sm">맞춤 메일 신청은 준비 중입니다.</p>
                        </div>
                    )}
                    {signedIn && step === 1 && (
                        <Link href="/mailing" className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">기존 메일 수신 설정</Link>
                    )}
                </section>
            </div>

            <nav aria-label="단계 이동" className="fixed inset-x-0 bottom-0 z-30 border-t border-current/15 bg-[var(--service-canvas)] px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
                <div className="mx-auto grid max-w-xl grid-cols-[1fr_2fr] gap-3">
                    <button type="button" className={`${button} disabled:opacity-40`} disabled={step === 1} onClick={() => setStep(step - 1)}>이전</button>
                    <button type="button" className={`${button} disabled:opacity-40`}
                        disabled={(step === 1 && !email) || (step === 2 && selectedMarkets.length === 0) || step === 3}
                        onClick={() => {
                            if (step === 2) setPreviews({});
                            setStep(step + 1);
                        }}>다음 ({step}/4)</button>
                </div>
            </nav>
        </main>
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
