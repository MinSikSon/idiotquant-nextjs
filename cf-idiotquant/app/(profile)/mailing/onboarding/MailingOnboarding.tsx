"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { useSession } from "next-auth/react";
import { useViewAsUser } from "@/lib/viewAsUser";
import styles from "./mailing.module.css";
import MailingChartPreview from "./MailingChartPreview";
import AuthButton from "@/components/authButton";
import PlanPicker, { usePlanPicker } from "@/app/(profile)/billing/PlanPicker";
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
// 분기별 주가처럼 지그재그로 들어와 적정가 원(r=112)으로 수렴하는 선
const PRICE_TICKS = [[64, 274], [74, 284], [86, 262], [96, 270], [104, 250]];
const PRICE_SPIRAL = "M52 292L64 274L74 284L86 262L96 270L104 250L92 241L82 231L74 219L67 206L63 191L62 176L62 162L66 147L71 134L78 121L87 110L97 100L107 91L119 83L131 76L144 71L157 67L172 65L186 65L201 67L215 71L229 77L241 86L252 96L261 108L268 122L272 136L275 150L276 165L274 179L271 193L267 207L261 220L254 232L245 244L235 254L223 263L211 271L197 276L182 280L167 281L152 280L137 276L123 270L110 262L99 253L89 242L80 229L74 216L69 202L65 188L64 174L64 159L65 145L69 130L75 116L82 103L92 91L103 81L115 72L129 66L144 61L159 59L174 59L189 61L204 66L217 72L230 79L242 89L252 99L261 111L269 124L275 138L279 152L281 167L281 183L278 198L274 212L267 226L259 239L248 250L236 260L223 268L209 274L195 278L180 280L164 280L149 278L135 275L121 269L108 262L95 252L85 242L75 229L68 216L62 202L59 187L58 171L59 156L62 141L67 127L74 113L82 100L93 89L105 79L118 71L132 65L146 61L162 58L177 58";

export default function MailingOnboarding({ signedIn, email, marketIndicators }: { signedIn: boolean; email: string | null; marketIndicators?: ReactNode }) {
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
                            <p className={styles.welcomeSchedule}>무료 아침 종목 메일 · 한국 시간 오전 9시</p>
                            <h1 ref={focusHeading} tabIndex={-1} className="focus:outline-none">어떤 주식부터 살펴볼까요?</h1>
                            <p className={styles.welcomeSummary}>
                                운영팀이 고른 국내외 종목을 살펴보세요.<br />
                                최근 3년 분기별 주가와 전략별 적정가를 알려드려요.
                            </p>
                            {signedIn ? (
                                <Link href="/mailing" className={`service-button ${styles.control} ${styles.primary} ${styles.startButton} inline-flex items-center justify-center`}>
                                    메일 수신 설정
                                </Link>
                            ) : (
                                <button type="button" className={`service-button ${styles.control} ${styles.primary} ${styles.startButton}`} onClick={planPicker.show}>
                                    뉴스레터 신청
                                </button>
                            )}
                        </div>
                        {marketIndicators}
                    </div>
                    {planPicker.open && <PlanPicker onClose={planPicker.close} />}
                    <section className={`${styles.homeProse} ${styles.homeResearch}`} aria-label="종목 리서치">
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
                        <p>
                            <strong>원·달러 환율</strong>은 1달러를 사는 데 필요한 원화 금액이에요. 미국 주가가 그대로여도 환율이 오르면 보유 주식의 원화 환산액이 커지고, 새로 달러를 사는 비용도 늘어요.
                        </p>
                        <p>
                            현재가와 적정가치의 차이가 크다면 분석 화면에서 매출과 이익의 변화를 확인하세요.
                            부채와 거래 상태에 위험 신호가 있는지도 보세요.
                            적정가치 추정치는 어떤 재무 항목과 가정을 쓰느냐에 따라 달라집니다.
                            같은 전략끼리 비교할 때도 재무 자료의 기간을 맞추세요.
                        </p>
                        <p>
                            자산 기준으로 볼 때는 장부상 자산의 구성부터 확인하세요.
                            현금과 매출채권은 둘 다
                            유동자산이지만 돈이 들어오는 시점이 다릅니다.
                            순유동자산 전략은 유동자산에서 부채를 뺀 값을 시가총액과 비교합니다.
                            이익 기준으로 볼 때는 최근 흑자가 일회성인지, 앞선 분기에도 비슷했는지 재무 흐름에서 확인하세요.
                        </p>
                        <p>
                            종목을 비교할 때는 가격과 함께 기준일, 통화, 재무 기간을 확인하세요.
                            한국과 미국 기업은 원화와 달러를 구분하고, 주당 가격과 시가총액도 따로 보세요.
                            고른 후보는 로그인 후 관심종목에 저장할 수 있어요.
                        </p>
                        <p>
                            분석 화면의 전략별 적정가치는 모두 같은 현재가를 기준선으로 씁니다.
                            기준선과 차이가 큰 전략이 있으면 그 차이가 매출·이익 추정에서 나왔는지, 장부상 자산의 가정에서 나왔는지 확인하세요.
                            재무 흐름은 한 분기 값과 여러 분기의 방향을 함께 봐야 최근 변화가 드러납니다.
                        </p>
                        <p>
                            거래량 조건을 켜면 거래가 드문 종목을 걸러낼 수 있어요.
                            후보를 고른 뒤에는 사업이 비슷한 기업끼리 같은 지표를 비교하세요.
                            사업이 다른 기업끼리는 이익률과 자산 구성이 왜 다른지 볼 수 있어요.
                        </p>
                        <p>
                            비교할 종목을 정했다면 같은 날짜의 가격을 맞춰 보세요.
                            그날 거래가 없던 종목은 화면에 표시된 실제 거래일을 확인하세요.
                            가격 차이가 커진 이유는 각 기업의 분석 화면에서 재무 흐름으로 확인할 수 있어요.
                        </p>
                        <p>
                            퀀트 투자는 같은 기준을 여러 기업에 적용해 후보를 찾는 방법이에요.
                            PBR은 주가가 주당 장부가치의 몇 배인지 나타냅니다.
                            PER은 주가가 주당 이익의 몇 배인지 나타냅니다.
                            이익이 일시적으로 늘었거나 적자로 돌아선 기업은 PER로 판단하기 어려워요.
                            두 배수가 낮은 종목을 찾았다면 최근 공시와 여러 분기 실적을 함께 확인하세요.
                        </p>
                    </section>
                    <section className={`${styles.homeProse} ${styles.homeMailing}`} aria-label="아침 종목 메일과 종목 살펴보기">
                        <p>
                            <strong>3년 평균 환율</strong>은 지난 3년 동안 매일 공표된 환율의 평균이에요.
                            지금 환율이 평소보다
                            얼마나 높거나 낮은지 가늠할 때 씁니다.
                        </p>
                        <p>
                            <strong>국제 금값</strong>은 시장이 불안할 때 금 수요가 어떻게 변하는지 볼 때 참고할 수 있어요.
                            원화로 환산한 금값은 국제 금값과 원·달러 환율을 모두 따라 움직여요.
                        </p>
                        <p>
                            무료 아침 종목 메일은 한국 시간 오전 9시에 도착합니다.
                            운영팀이 고른 국내외 종목의 분기별 주가와 전략별 적정가를 담았어요.
                            예시 메일은 로그인 없이 열 수 있어요.
                        </p>
                        <p>
                            구독하려면 예시 메일을 연 뒤 계정을 선택하고 수신 주소를 확인하세요.
                            메일에서 궁금한 종목은 분석에서 살펴보고, 비슷한 기업과 비교해 보세요.
                            주가가 낮다면 매출과 이익이 함께 줄고 있는지도 확인하세요.
                        </p>
                        <p>
                            예시 메일에서 종목별 주가와 전략별 적정가가 표시되는 형식을 볼 수 있어요.
                            가입할 때 국내주식이나 미국주식을 고르면 그 조건에 맞는 최근 발굴 결과를 미리 보여 드립니다.
                            무료 메일에는 운영팀이 고른 종목 중 신청할 때 고른 조건에 맞는 종목이 실립니다.
                        </p>
                        <p>
                            메일에 실린 종목은 종목 분석에서 최근 주가와 전략별 적정가치 추정치를 함께 볼 수 있어요.
                            가격 차이가 큰 전략을 찾은 뒤 주요
                            지표와 재무 흐름을 보면 다음에 확인할 수치를 정하기 쉬워요.
                            위험 점검에서는 재무 상태나 거래에 주의 신호가 있는지 확인할 수 있어요.
                        </p>
                        <p>
                            메일에 나온 기업과 비슷한 곳을 더 찾으려면 발굴 화면에서 같은 시장을 고르세요.
                            흑자 기업을 찾을 때와 자산에 비해 주가가 낮은 기업을 찾을 때는 쓰는 조건이 다릅니다.
                            거래량 조건을 더하면 같은 재무 기준을 통과한 후보의 거래 규모도 알 수 있어요.
                        </p>
                        <p>
                            메일에서 본 종목과 직접 발굴한 종목은 비교 화면에 함께 놓을 수 있어요.
                            날짜를 고르면 그날의 가격이 나옵니다.
                            주요
                            재무 지표는 현재 기준이므로 그날 가격과 구분해서 읽으세요.
                            후보가 여럿이면 이익 규모와 자산 구성의 차이를 한 화면에서 볼 수 있어요.
                        </p>
                        <p>
                            메일에는 최근 분기 주가와 전략별 적정가의 차이도 나옵니다.
                            계산에 쓰인 재무 항목은 종목 분석에서, 다른 후보와의 지표 대조는 종목 비교에서 확인하세요.
                            수신 주소 변경과 수신 해제는 로그인 후 메일 수신 설정에서 할 수 있어요.
                        </p>
                        <p>
                            처음 보는 기업이라면 메일에 표시된 전략부터 확인하세요.
                            그다음 분석에서 현재가와 적정가치가 얼마나 차이 나는지 보세요.
                            다른 후보가 궁금하면 발굴에서 같은 시장의 종목을 찾고, 비교 화면에서 기업별 수치를 한곳에 놓고 볼 수 있어요.
                        </p>
                        <p>
                            수익성을 비교할 때는 이익의 크기와 이익률을 구분하세요.
                            매출 규모가 다른 기업도 같은 기간의 이익률을 보면 매출 중 얼마가 이익으로 남았는지 비교할 수 있어요.
                            과거 주가를 볼 때는 비교 기준일과 실제 거래일을 확인하세요.
                            그 뒤에 공개된 실적을 당시에 알 수 있던 정보처럼 해석하지 마세요.
                        </p>
                    </section>
                </div>
                <footer className="mt-10 flex flex-wrap justify-center gap-x-4 gap-y-2 whitespace-nowrap text-[12px] text-neutral-400 dark:text-neutral-500">
                    <button type="button" aria-haspopup="dialog" onClick={planPicker.show} className="hover:text-neutral-600 dark:hover:text-neutral-300 transition-colors">요금제</button>
                    <span aria-hidden className="text-neutral-300 dark:text-neutral-700">·</span>
                    <Link href="/terms" className="hover:text-neutral-600 dark:hover:text-neutral-300 transition-colors">이용약관</Link>
                    <span aria-hidden className="text-neutral-300 dark:text-neutral-700">·</span>
                    <Link href="/privacy" className="hover:text-neutral-600 dark:hover:text-neutral-300 transition-colors">개인정보 처리방침</Link>
                    <span aria-hidden className="text-neutral-300 dark:text-neutral-700">·</span>
                    <Link href="/refund" className="hover:text-neutral-600 dark:hover:text-neutral-300 transition-colors">환불정책</Link>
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
                    <button type="button" className={button} onClick={goBack}>이전</button>
                    {step === 3 ? (
                        <Link href={{ pathname: "/mailing", query: { preference: `${[...selectedMarkets].sort().join(",")}:${selectedCriteria.map(Number).join("")}` } }} className={`${button} ${styles.primary} flex items-center justify-center break-keep text-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[var(--ink)]`}>
                            무료 종목 메일 신청
                        </Link>
                    ) : (
                        <button type="button" className={`${button} ${styles.primary}`}
                            disabled={(step === 1 && !email) || (step === 2 && selectedMarkets.length === 0)}
                            onClick={() => {
                                if (step === 2) openPreview();
                                else setStep(step === "mail" ? 1 : 2);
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
