"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import ThemeChanger from "@/components/theme_changer";
import styles from "./mailing.module.css";
import MailingChartPreview from "./MailingChartPreview";
import AuthButton from "@/components/authButton";
import { worldcupRounds } from "@/app/(screener)/screener/worldcup";

const markets = [
    { id: "KR", label: "국내주식", flag: "🇰🇷" },
    { id: "US", label: "미국주식", flag: "🇺🇸" },
] as const;
type Market = (typeof markets)[number]["id"];
type Step = "welcome" | "mail" | 1 | 2 | 3;
type Preview = { stocks: { ticker: string; name: string }[] } | { error: true };

const stepTitles = {
    mail: "아침 메일 미리보기",
    1: "아침 메일을 받을 계정을 선택하세요",
    2: "어떤 종목을 받아볼까요?",
    3: "내 투자 조건에 맞는 종목",
};

const criteria = ["흑자 기업", "이익 대비 저렴한 주가", "자산 대비 저렴한 주가", "활발한 거래"];
const button = `service-button ${styles.control} px-3 py-2`;
const choice = `${styles.choice} relative block min-w-0 cursor-pointer`;
const face = `${button} flex w-full items-center justify-center gap-2 break-keep text-center text-sm lg:min-h-14 lg:text-base`;

export default function MailingOnboarding({ home = false, signedIn, email }: { home?: boolean; signedIn: boolean; email: string | null }) {
    const [step, setStep] = useState<Step>(signedIn && !home ? 1 : "welcome");
    const [selectedMarkets, setMarkets] = useState<Market[]>(["KR", "US"]);
    const [selectedCriteria, setCriteria] = useState([true, true, true, true]);
    const [previews, setPreviews] = useState<Partial<Record<Market, Preview>>>({});
    const heading = useRef<HTMLHeadingElement>(null);

    useEffect(() => {
        heading.current?.focus({ preventScroll: home && step === "welcome" });
    }, [home, step]);

    useEffect(() => {
        if (step !== 3) return;
        let active = true;
        for (const market of selectedMarkets) {
            void (async () => {
                let preview: Preview;
                try {
                    const criteria = selectedCriteria.map(checked => checked ? "1" : "0").join("");
                    const response = await fetch(`/api/mailing-preview?country=${market}&criteria=${criteria}`);
                    if (!response.ok) throw new Error("Preview unavailable");
                    preview = await response.json();
                } catch {
                    preview = { error: true };
                }
                if (active) setPreviews(current => ({ ...current, [market]: preview }));
            })();
        }
        return () => { active = false; };
    }, [step, selectedMarkets, selectedCriteria]);

    if (step === "welcome") {
        return (
            <div className={`${styles.page} ${styles.welcome} ${home ? styles.homePage : ""} relative`}>
                <div className="absolute right-4 top-2 sm:right-8">
                    <ThemeChanger compact />
                </div>
                <div className={home ? styles.homeWelcome : "contents"}>
                    {home && (
                        <section className={`${styles.homeProse} ${styles.homeResearch}`} aria-label="종목 리서치">
                            <p>
                                <Link href="/screener">종목 발굴</Link>에서 국내·미국 주식을 흑자 여부, 거래량, 이익과 자산 대비 주가로 좁혀 보세요.
                                기준이 생소하다면 <Link href="/quant">퀀트 투자 가이드</Link>에서 PBR과 NCAV의 뜻을 확인할 수 있어요.
                            </p>
                            <p>
                                <Link href="/analyze">종목 분석</Link>에서 현재가와 전략별 적정가치를 확인하고, <Link href="/compare">종목 비교</Link>에서 여러 기업의 주가와 재무 지표를 나란히 살펴보세요.
                            </p>
                            <p className={styles.desktopProse}>
                                가격 차이가 눈에 띈다면 분석 화면에서 매출과 이익이 어떻게 바뀌었는지, 부채나 거래 상태에 위험 신호가 있는지 살펴보세요.
                                같은 기업이라도 어떤 재무 항목과 가정을 쓰는지에 따라 적정가치 추정치가 달라질 수 있어요.
                                퀀트 투자 가이드에서는 과거의 수익률을 읽을 때 공시 시차나 실제 체결 가격이 어떤 영향을 주는지도 설명해요.
                            </p>
                            <p className={styles.desktopProse}>
                                자산을 기준으로 볼 때는 장부에 적힌 자산이 무엇으로 이루어졌는지부터 살펴보세요.
                                예를 들어 현금과 매출채권은 같은 유동자산에 들어가도 회수되는 시점이 다릅니다.
                                순유동자산 전략은 유동자산에서 부채를 뺀 값과 그 기업의 시가총액을 비교하는 데서 출발해요.
                                이익을 기준으로 볼 때는 최근 흑자가 일회성인지, 앞선 기간에도 비슷한 수준을 유지했는지 재무 흐름에서 확인할 수 있어요.
                            </p>
                            <p className={styles.desktopProse}>
                                종목을 비교할 때는 가격만 나란히 보기보다 기준일과 통화, 재무 기간도 함께 확인해 보세요.
                                한국과 미국 기업의 금액을 읽을 때는 원화와 달러를 구분하고, 주당 가격과 회사 전체의 시가총액도 따로 봐야 해요.
                                처음에 고른 후보를 다시 확인하고 싶다면 로그인 후 관심종목에 저장해 둘 수 있어요.
                            </p>
                            <p className={styles.desktopProse}>
                                분석 화면의 전략별 적정가치에는 같은 현재가가 기준으로 표시됩니다. 기준선보다 높거나 낮게 나온 전략을 살펴보고,
                                그 차이가 매출이나 이익 추정에서 생겼는지, 장부상 자산에 어떤 가정을 적용해서 생겼는지 확인해 보세요.
                                재무 흐름을 볼 때는 한 분기의 값과 여러 분기의 방향을 함께 읽으면 최근에 달라진 부분을 찾아보기 쉬워요.
                            </p>
                            <p className={styles.desktopProse}>
                                거래량 조건을 적용하면 관심 있는 가격대라도 거래가 드문 종목을 걸러 볼 수 있어요.
                                비교해 볼 후보를 고른 뒤에는 사업이 비슷한 기업끼리 같은 지표를 놓고 보거나,
                                사업이 다른 기업의 이익률과 자산 구성이 왜 다른지 살펴볼 수 있어요.
                            </p>
                        </section>
                    )}
                    <div className={styles.welcomeContent}>
                        <div className={styles.welcomeIllustration}>
                            <Image src="/images/onboarding/newsletter-coyote.webp" width={404} height={440} alt="" />
                        </div>
                        <div className={styles.welcomeCopy}>
                            <p className={styles.welcomeSchedule}>무료 아침 종목 메일 · 오전 9시 (한국 시간)</p>
                            <h1 ref={heading} tabIndex={-1} className="focus:outline-none">어떤 주식부터 살펴볼까요?</h1>
                            <p className={styles.welcomeSummary}>
                                운영팀이 고른 국내외 종목을 살펴보세요.<br />
                                전략별 목표가 도달 여부도 알려드려요.
                            </p>
                            <button type="button" className={`service-button ${styles.control} ${styles.primary} ${styles.startButton}`} onClick={() => setStep("mail")}>
                                예시 메일 보기
                            </button>
                            <p className={styles.welcomeHint}>로그인 없이 볼 수 있어요.</p>
                        </div>
                    </div>
                    {home && (
                        <section className={`${styles.homeProse} ${styles.homeTools}`} aria-label="투자와 생활 도구">
                            <p>
                                여러 종목을 묶어 <Link href="/etfs">가상 ETF</Link>를 만들고 공개된 ETF의 구성과 수익률을 살펴보세요.{" "}
                                <Link href="/calculator">복리 수익 계산기</Link>에서는 납입액과 기간, 연 수익률을 바꿔 볼 수 있어요.
                            </p>
                            <p>
                                로그인하면 <Link href="/ledger">가계부</Link>에 수입과 지출을 적고 초대 링크로 함께 관리할 수 있어요.
                                주가와 기업 공시를 어디에서 가져오는지는 <Link href="/data-sources">데이터 출처</Link>에서 확인하세요.
                            </p>
                            <p className={styles.desktopProse}>
                                공개 ETF에서는 전략별 기대 수익률과 ETF를 만든 뒤 실제 주가가 움직인 결과를 함께 볼 수 있어요.
                                투자 계획을 세울 때는 복리 수익 계산기에서 매달 내는 금액이나 투자 기간을 바꿔 보고, 해마다 쌓이는 원금과 수익을 확인할 수 있어요.
                                데이터 출처에는 국내 기업 공시의 재무 항목이 서비스 지표에 어떻게 쓰이는지도 정리돼 있어요.
                            </p>
                            <p className={styles.desktopProse}>
                                가상 ETF는 고른 종목을 같은 비중으로 담았다고 가정하는 모의 구성이에요.
                                공개할 때는 ETF 이름과 종목 목록, 어떤 기준으로 골랐는지 적은 투자 아이디어를 다른 사람도 볼 수 있어요.
                                구성 이후의 주가 수익률을 읽을 때는 어떤 시점부터 계산했는지 함께 확인해 보세요.
                            </p>
                            <p className={styles.desktopProse}>
                                복리 수익을 계산할 때는 같은 투자 기간이라도 처음에 넣은 금액과 이후에 납입하는 금액에 따라 결과가 달라져요.
                                계산기에서 기간을 바꿔 보면 납입한 원금과 가정한 수익이 각각 얼마나 쌓이는지 확인할 수 있어요.
                                실제 기업 재무가 궁금하다면 종목 분석의 데이터 출처·원본 값에서 재무 항목과 제공처를 대조해 보세요.
                                국내 기업의 재무 데이터는 OpenDART 주요계정을 서비스 항목에 맞춰 표시합니다.
                            </p>
                            <p className={styles.desktopProse}>
                                ETF에 여러 회사를 넣어 아이디어를 비교해 보세요. 같은 업종의 종목을 모은 구성과 서로 다른 업종을 섞은 구성을 볼 때는
                                전체 수익률을 먼저 보고, 각 종목의 움직임을 따로 열어 어느 기업이 결과에 영향을 주었는지 확인할 수 있어요.
                                공개 피드에서는 다른 사람이 어떤 종목을 함께 묶었는지도 살펴볼 수 있습니다.
                            </p>
                            <p className={styles.desktopProse}>
                                계산기에서 납입액을 정할 때는 매달 투자할 수 있는 금액과 처음에 준비한 원금을 따로 입력해 보세요.
                                연 수익률을 높이거나 낮춘 두 경우를 비교하면, 같은 금액을 넣더라도 기간이 길어질수록 결과가 얼마나 달라지는지 볼 수 있어요.
                                결과 표에서는 연차별 납입 원금, 투자수익, 평가금액을 함께 확인할 수 있어요.
                            </p>
                        </section>
                    )}
                </div>
            </div>
        );
    }

    return (
        <div className={`${styles.page} relative grid min-h-[calc(100svh-4rem)] content-center pb-[calc(7rem+env(safe-area-inset-bottom))] ${step === "mail" ? "px-3 pt-10 sm:pt-5" : "px-6 pt-14"}`}>
            <div className="absolute right-4 top-2 sm:right-8">
                <ThemeChanger compact />
            </div>
            <div className={`mx-auto w-full ${step === "mail" ? "max-w-[51rem]" : step === 3 ? "max-w-3xl" : "max-w-md"}`}>
                {step !== "mail" && (
                    <Image src={step === 2 ? "/images/onboarding/newsletter-history-coyote.webp" : "/images/onboarding/newsletter-coyote.webp"}
                        width={404} height={440} alt="" className="mx-auto h-auto w-24 sm:w-32" />
                )}
                <section aria-labelledby="mailing-step" className="mt-5 min-w-0">
                    <h1 id="mailing-step" ref={heading} tabIndex={-1} className={`${step === "mail" ? "mb-3" : "mb-6"} break-keep text-center text-2xl font-bold tracking-tight focus:outline-none sm:text-3xl`}>
                        {step === 1 && signedIn && email ? "수신 이메일을 확인하세요" : stepTitles[step]}
                    </h1>

                    {step === "mail" && <MailingChartPreview />}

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
                    <button type="button" className={button} disabled={step === 1 && signedIn && !home} onClick={() => setStep(step === "mail" ? "welcome" : step === 1 ? "mail" : step === 2 ? 1 : 2)}>이전</button>
                    {step === 3 ? (
                        <Link href="/mailing" className={`${button} ${styles.primary} flex items-center justify-center break-keep text-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[var(--ink)]`}>
                            무료 종목 메일 신청
                        </Link>
                    ) : (
                        <button type="button" className={`${button} ${styles.primary}`}
                            disabled={(step === 1 && !email) || (step === 2 && selectedMarkets.length === 0)}
                            onClick={() => {
                                if (step === 2) setPreviews({});
                                setStep(step === "mail" ? 1 : step === 1 ? 2 : 3);
                            }}>{step === "mail" ? "계정 선택하기" : `다음 (${step}/3)`}</button>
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
