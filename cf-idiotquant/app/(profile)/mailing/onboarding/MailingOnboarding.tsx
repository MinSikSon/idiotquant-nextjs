"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useSession } from "next-auth/react";
import { useViewAsUser } from "@/lib/viewAsUser";
import styles from "./mailing.module.css";
import MailingChartPreview from "./MailingChartPreview";
import AuthButton from "@/components/authButton";
import { worldcupRounds } from "@/app/(screener)/screener/worldcup";

import { mailingMarkets as markets, mailingCriteria as criteria } from "@/lib/mailingPreferences";

type Market = (typeof markets)[number]["id"];
type Step = "welcome" | "mail" | 1 | 2 | 3;
type Preview = { stocks: { ticker: string; name: string }[] } | { error: true };

const stepTitles = {
    mail: "아침 메일 미리보기",
    1: "아침 메일을 받을 계정을 선택하세요",
    2: "어떤 종목을 받아볼까요?",
    3: "내 투자 조건에 맞는 종목",
};

const button = `service-button ${styles.control} px-3 py-2`;
const choice = `${styles.choice} relative block min-w-0 cursor-pointer`;
const face = `${button} flex w-full items-center justify-center gap-2 break-keep text-center text-sm lg:min-h-14 lg:text-base`;

export default function MailingOnboarding({ home = false, signedIn, email, marketIndicators }: { home?: boolean; signedIn: boolean; email: string | null; marketIndicators?: ReactNode }) {
    const [step, setStep] = useState<Step>(signedIn && !home ? 1 : "welcome");
    const { data: session } = useSession();
    const viewAsUser = useViewAsUser();
    // 종목 발굴·분석·비교는 관리자에게만 보이는 메뉴라 그 안내도 관리자에게만 둔다.
    const isAdmin = (session?.user as { role?: string } | undefined)?.role === "admin" && !viewAsUser;
    const [selectedMarkets, setMarkets] = useState<Market[]>(["KR", "US"]);
    const [selectedCriteria, setCriteria] = useState([true, true, true, false]);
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
                <div className={home ? styles.homeWelcome : "contents"}>
                    <div className={styles.welcomeContent}>
                        <div className={styles.welcomeIllustration}>
                            <Image src="/images/onboarding/newsletter-coyote.webp" width={404} height={440} alt="" />
                        </div>
                        <div className={styles.welcomeCopy}>
                            <p className={styles.welcomeSchedule}>무료 아침 종목 메일 · 오전 9시 (한국 시간)</p>
                            <h1 ref={heading} tabIndex={-1} className="focus:outline-none">어떤 주식부터 살펴볼까요?</h1>
                            <p className={styles.welcomeSummary}>
                                운영팀이 고른 국내외 종목을 살펴보세요.<br />
                                최근 3년 분기별 주가와 전략별 적정가를 알려드려요.
                            </p>
                            {signedIn ? (
                                <Link href="/mailing" className={`service-button ${styles.control} ${styles.primary} ${styles.startButton} inline-flex items-center justify-center`}>
                                    메일 수신 설정
                                </Link>
                            ) : (
                                <>
                                    <button type="button" className={`service-button ${styles.control} ${styles.primary} ${styles.startButton}`} onClick={() => setStep("mail")}>
                                        예시 메일 보기
                                    </button>
                                    <p className={styles.welcomeHint}>로그인 없이 볼 수 있어요.</p>
                                </>
                            )}
                        </div>
                        {home && marketIndicators}
                    </div>
                    {home && (
                        <section className={`${styles.homeProse} ${styles.homeResearch}`} aria-label="종목 리서치">
                            {isAdmin && <>
                            <p>
                                <Link href="/screener">종목 발굴</Link>에서 국내·미국 주식을 흑자 여부, 거래량, 이익과 자산 대비 주가로 좁혀 보세요.
                                수익성 조건과 자산 조건을 함께 사용해 살펴볼 후보를 추릴 수 있어요. 퀀트 투자를 시작한다면 PBR처럼 수치로 확인할 수 있는 기준 하나부터 정해 보세요.
                            </p>
                            <p>
                                <Link href="/analyze">종목 분석</Link>에서 현재가와 전략별 적정가치를 확인하고, <Link href="/compare">종목 비교</Link>에서 여러 기업의 주가와 재무 지표를 나란히 살펴보세요.
                            </p>
                            </>}
                            <p>
                                <strong>원·달러 환율</strong>은 1달러를 사는 데 필요한 원화 금액이에요. 미국 주가가 그대로여도 환율이 오르면 보유 주식의 원화 환산액이 커지고, 새로 달러를 사는 비용도 늘어요.
                            </p>
                            <p className={styles.desktopProse}>
                                가격 차이가 눈에 띈다면 분석 화면에서 매출과 이익이 어떻게 바뀌었는지, 부채나 거래 상태에 위험 신호가 있는지 살펴보세요.
                                같은 기업이라도 어떤 재무 항목과 가정을 쓰는지에 따라 적정가치 추정치가 달라질 수 있어요.
                                같은 전략을 비교할 때도 재무 자료가 어느 기간의 것인지 함께 확인해 보세요.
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
                            <p className={styles.desktopProse}>
                                비교할 종목을 정했다면 같은 날짜의 가격을 맞춰 보고, 해당 기준일에 실제 거래가 없었다면 화면에 표시된 거래일을 확인해 보세요.
                                가격 차이가 커진 이유를 더 살펴보고 싶을 때는 각 기업의 분석 화면에서 재무 흐름을 다시 확인할 수 있어요.
                            </p>
                            <p className={styles.desktopProse}>
                                퀀트 투자는 같은 기준을 여러 기업에 적용해 후보를 찾는 방법이에요. PBR은 주가가 주당 장부가치의 몇 배인지 보여주고,
                                PER은 주가를 주당 이익과 비교해요. 이익이 일시적으로 늘거나 적자로 돌아서면 PER을 읽기 어려울 수 있어요.
                                두 배수가 낮은 종목을 발견했다면 최근 공시와 여러 분기의 실적을 함께 살펴보세요.
                            </p>
                        </section>
                    )}
                    {home && (
                        <section className={`${styles.homeProse} ${styles.homeMailing}`} aria-label="아침 종목 메일과 종목 살펴보기">
                            <p>
                                <strong>3년 평균 환율</strong>은 최근 환율이 지난 3년의 일별 공표값 평균보다 어느 정도 높거나 낮은지 가늠하는 기준이에요.
                            </p>
                            <p>
                                <strong>국제 금값</strong>은 시장이 불안할 때 금을 찾는 수요가 어떻게 변하는지 살펴볼 때 참고할 수 있어요. 원화로 본 금값에는 국제 금값과 원·달러 환율이 모두 반영돼요.
                            </p>
                            <p>
                                무료 아침 종목 메일은 한국 시간 오전 9시에 운영팀이 고른 국내외 종목의 분기별 주가와 전략별 적정가를 알려드려요.
                                예시 메일은 로그인 없이 열 수 있어요.
                            </p>
                            <p>
                                구독하려면 예시 메일을 연 뒤 계정을 선택하고 수신 주소를 확인하세요.
                                메일에서 궁금해진 종목은 분석에서 살펴보고, 비슷한 기업과 비교해 보세요. 낮은 가격이 눈에 띈다면 매출과 이익이 함께 줄고 있는지도 확인해 보세요.
                            </p>
                            <p className={styles.desktopProse}>
                                예시 메일을 보면 종목별 주가와 전략별 적정가가 어떻게 표시되는지 확인할 수 있어요.
                                가입 과정에서 국내주식이나 미국주식을 골라 관심 조건에 맞는 최근 발굴 결과를 미리 볼 수 있습니다.
                                무료 메일에는 운영팀이 선정한 종목 중 신청할 때 고른 조건에 맞는 종목이 실립니다.
                            </p>
                            <p className={styles.desktopProse}>
                                메일에 실린 종목을 더 자세히 보고 싶다면 종목 분석에서 최근 주가와 전략별 적정가치 추정치를 함께 보세요.
                                어떤 전략에서 가격 차이가 크게 나타나는지 확인한 뒤 주요 지표와 재무 흐름을 보면 어떤 수치를 더 살펴볼지 정하기 쉬워요.
                                위험 점검에서는 기업의 재무 상태나 거래에 주의할 신호가 있는지도 확인할 수 있어요.
                            </p>
                            <p className={styles.desktopProse}>
                                메일에 소개된 기업과 비슷한 곳을 더 찾아보고 싶다면 발굴 화면에서 같은 시장을 선택해 보세요.
                                이익을 내는 기업부터 보고 싶을 때와 보유 자산에 비해 주가가 낮은 기업이 궁금할 때는 살펴볼 조건이 달라집니다.
                                거래량까지 함께 보면 같은 재무 기준을 통과한 후보들의 거래 규모도 가늠할 수 있어요.
                            </p>
                            <p className={styles.desktopProse}>
                                메일에서 본 종목과 직접 발굴한 종목은 비교 화면에서 함께 살펴볼 수 있어요.
                                비교할 날짜를 선택해 당시 가격을 확인하고, 현재 기준의 주요 재무 지표와 구분해서 읽어 보세요.
                                조건에 맞는 후보가 여럿일 때는 이익 규모나 자산 구성이 얼마나 다른지 같은 화면에서 확인할 수 있어요.
                            </p>
                            <p className={styles.desktopProse}>
                                메일에서는 최근 분기 주가와 전략별 적정가의 차이도 확인할 수 있어요.
                                종목 분석에서 계산에 쓰인 재무 항목을 확인하고, 종목 비교에서 다른 후보와 같은 지표를 대조해 보세요.
                                메일을 받는 주소를 바꾸거나 수신을 해제할 때는 로그인 후 메일 수신 설정에서 변경할 수 있어요.
                            </p>
                            <p className={styles.desktopProse}>
                                처음 보는 기업이라면 메일에서 어떤 전략이 표시됐는지 확인한 뒤 분석에서 현재가와 적정가치가 얼마나 차이 나는지 살펴보세요.
                                다른 후보도 궁금하다면 발굴에서 같은 시장의 종목을 찾고, 비교 화면에서 기업별 수치를 한곳에 놓고 볼 수 있어요.
                            </p>
                            <p className={styles.desktopProse}>
                                수익성을 비교할 때는 이익의 크기와 이익률을 구분해 보세요. 매출 규모가 다른 기업도 같은 기간의 이익률을 보면
                                매출 중 얼마가 이익으로 남았는지 비교할 수 있어요. 과거의 주가 흐름을 함께 볼 때는 비교 기준일과 실제 거래일을 확인하고,
                                이후에 공개된 실적을 당시에도 알 수 있었던 정보처럼 해석하지 않도록 날짜를 살펴보세요.
                            </p>
                        </section>
                    )}
                </div>
            </div>
        );
    }

    return (
        <div className={`${styles.page} relative grid min-h-[calc(100svh-4rem)] content-center pb-[calc(7rem+env(safe-area-inset-bottom))] ${step === "mail" ? "px-3 pt-10 sm:pt-5" : "px-6 pt-14"}`}>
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
                    ) : <div className={styles.providers}><AuthButton callbackUrl="/mailing" /></div>)}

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
                            <p className="break-keep text-sm sm:col-span-2">무료 메일에는 선택한 조건에 맞는 종목이 시장별로 위 순서대로 최대 5개 실립니다. 종목은 발송할 때 최신 스캔으로 다시 고릅니다.</p>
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
                        <Link href={{ pathname: "/mailing", query: { preference: `${[...selectedMarkets].sort().join(",")}:${selectedCriteria.map(Number).join("")}` } }} className={`${button} ${styles.primary} flex items-center justify-center break-keep text-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[var(--ink)]`}>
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
