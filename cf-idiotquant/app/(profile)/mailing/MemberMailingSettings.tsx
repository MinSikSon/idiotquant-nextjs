"use client";

import { ChevronDown, CircleCheck, LoaderCircle, Mail } from "lucide-react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState, type FormEvent } from "react";
import { DEFAULT_MAILING_PREFERENCE, mailingMarkets, mailingPreference, parseMailingPreference } from "@/lib/mailingPreferences";
import { buildDigits, buildName, type Build } from "@/app/(screener)/screener/build";
import { InvestmentBuild } from "@/app/(screener)/screener/components/InvestmentBuild";
import { useClientQuery } from "@/lib/utils/clientQuery";
import { apiRequest } from "@/lib/features/apiRequest";
import { useMobilePageHeader } from "@/components/mobile-page-header";
import { EARLY_ACCESS } from "@/lib/researchAccess";
import PlanPicker, { usePlanPicker } from "@/app/(profile)/billing/PlanPicker";
import MailingChartPreview from "./onboarding/MailingChartPreview";
import mailStyles from "./onboarding/mailing.module.css";
import styles from "./settings.module.css";

type Preview = { count: number; stocks: { ticker: string; name: string }[]; counts: Record<string, number> };

type Settings = { accountEmail: string | null; recipient: string | null; pendingRecipient: string | null; cloudflarePending?: boolean; recipientNeedsVerification?: boolean; preference?: string };

/** 저장된 조건이 옛 형식이거나 깨져 있으면 기본 조건으로 연다. */
const readSaved = (value?: string) => parseMailingPreference(value) ? value! : DEFAULT_MAILING_PREFERENCE;

export default function MemberMailingSettings({ confirmToken, initialPreference }: { confirmToken: string | null; initialPreference: string | null }) {
    const router = useRouter();
    const [settings, setSettings] = useState<Settings | null>(null);
    const [email, setEmail] = useState("");
    const [preference, setPreference] = useState(initialPreference ?? DEFAULT_MAILING_PREFERENCE);
    const { markets, build } = parseMailingPreference(preference) ?? parseMailingPreference(DEFAULT_MAILING_PREFERENCE)!;
    // 미리보기 숫자는 시장 하나만 센다. 둘 다 고르면 국내 기준이다.
    const previewCountry = markets.includes("KR") ? "KR" : "US";
    const digits = buildDigits(build);
    const previewUrl = `/api/mailing-preview?country=${previewCountry}&build=${digits}`;
    const loadPreview = useCallback((signal: AbortSignal) =>
        fetch(previewUrl, { signal })
            .then(response => response.ok ? response.json() as Promise<Preview> : null), [previewUrl]);
    const { result: previewResult } = useClientQuery(settings ? loadPreview : null, `${previewCountry}:${digits}`);
    // 둘 다 고르면 미국 후보 수도 따로 센다.
    const bothMarkets = markets.length > 1;
    const usPreviewUrl = `/api/mailing-preview?country=US&build=${digits}`;
    const loadUsCount = useCallback((signal: AbortSignal) =>
        fetch(usPreviewUrl, { signal })
            .then(response => response.ok ? response.json() as Promise<Preview> : null), [usPreviewUrl]);
    const { result: usPreviewResult } = useClientQuery(settings && bothMarkets ? loadUsCount : null, `US:${digits}`);
    const [counts, setCounts] = useState<Record<string, number>>({});
    const [seenPreview, setSeenPreview] = useState(previewResult);
    const [seenUsPreview, setSeenUsPreview] = useState(usPreviewResult);
    const mergeCounts = (country: "KR" | "US", fresh?: Record<string, number>) => {
        if (fresh) setCounts(current => ({ ...current, ...Object.fromEntries(Object.entries(fresh).map(([key, value]) => [`${country}:${key}`, value])) }));
    };
    if (previewResult !== seenPreview) {
        setSeenPreview(previewResult);
        mergeCounts(previewCountry, previewResult?.data?.counts);
    }
    if (usPreviewResult !== seenUsPreview) {
        setSeenUsPreview(usPreviewResult);
        mergeCounts("US", usPreviewResult?.data?.counts);
    }
    const preview = previewResult?.data ?? null;
    const countFor = (variant: Build) => counts[`${previewCountry}:${buildDigits(variant)}`] ?? null;
    const marketCounts = bothMarkets ? [
        { label: "국내", count: counts[`KR:${digits}`] ?? null },
        { label: "미국", count: counts[`US:${digits}`] ?? null },
    ] : undefined;
    const form = useRef<HTMLFormElement>(null);
    const [pendingAction, setPendingAction] = useState<string | null>(null);
    const busy = pendingAction !== null;
    const sendingTest = pendingAction === "send-now";
    const loadSettings = useCallback(() => apiRequest("/billing/mailing"), []);
    const { result: loadedSettings, retry } = useClientQuery(loadSettings, initialPreference ?? "");
    const [appliedSettings, setAppliedSettings] = useState(loadedSettings);
    const loading = !loadedSettings;
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [sendResult, setSendResult] = useState<{ message: string; error: boolean } | null>(null);
    const [checkingTest, setCheckingTest] = useState(false);
    const mounted = useRef(false);
    const stopPolling = useRef<(() => void) | null>(null);
    const flashTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const attachSettings = useCallback((node: HTMLElement | null) => {
        if (!node) return;
        mounted.current = true;
        return () => {
            mounted.current = false;
            stopPolling.current?.();
            clearTimeout(flashTimer.current);
        };
    }, []);
    const header = useMobilePageHeader();
    const planPicker = usePlanPicker();
    const [statusHidden, setStatusHidden] = useState(false);
    const [flash, setFlash] = useState("");
    const showFlash = (message: string) => {
        clearTimeout(flashTimer.current);
        setFlash(message);
        flashTimer.current = setTimeout(() => setFlash(""), 4000);
    };
    const [showExample, setShowExample] = useState(false);

    // 모바일에서 상태 카드가 헤더 뒤로 지나가면 신청 상태를 헤더에 띄운다.
    const statusBox = useRef<HTMLDivElement | null>(null);
    const observeStatus = useCallback((status: HTMLDivElement | null) => {
        statusBox.current = status;
        const bar = document.querySelector<HTMLElement>("[data-navigation-header]");
        if (!status || !bar) return;
        const update = () => setStatusHidden(status.getBoundingClientRect().bottom <= bar.getBoundingClientRect().bottom);
        update();
        window.addEventListener("scroll", update, { passive: true });
        window.addEventListener("resize", update);
        return () => {
            window.removeEventListener("scroll", update);
            window.removeEventListener("resize", update);
        };
    }, []);

    if (loadedSettings !== appliedSettings) {
        setAppliedSettings(loadedSettings);
        if (loadedSettings?.data?.success) {
            const next: Settings = loadedSettings.data.data;
            setSettings(next);
            setPreference(initialPreference ?? readSaved(next.preference));
            setEmail(next.pendingRecipient ?? next.recipient ?? next.accountEmail ?? "");
        } else if (loadedSettings) {
            setError(loadedSettings.data?.error ?? "메일 수신 설정을 불러오지 못했습니다.");
        }
    }

    function pollTestStatus(id: string, recipient: string) {
        setCheckingTest(true);
        const startedAt = Date.now();
        let active = true;
        let timer: ReturnType<typeof setTimeout>;
        function finish(message: string, error: boolean) {
            setSendResult({ message, error });
            stopPolling.current?.();
            setCheckingTest(false);
        }
        async function checkStatus() {
            const result = await apiRequest(`/billing/mailing?testRequestId=${encodeURIComponent(id)}`);
            if (!active) return;
            const elapsed = Date.now() - startedAt;
            if (result.success && result.data.status === "sent") {
                finish(`테스트 메일을 보냈습니다. 수신 주소 ${recipient}`, false);
            } else if (result.success && result.data.status === "failed") {
                finish("테스트 메일 발송에 실패했습니다. 잠시 후 다시 시도해 주세요.", true);
            } else if ((result.success && result.data.status === "unknown")
                || elapsed >= 600_000 || [400, 401, 403, 404].includes(result.status)) {
                finish("발송 요청은 접수됐지만 완료 여부를 확인하지 못했습니다.", true);
            } else {
                timer = setTimeout(checkStatus, elapsed < 60_000 ? 2000 : 10_000);
            }
        }
        stopPolling.current = () => {
            active = false;
            clearTimeout(timer);
            stopPolling.current = null;
        };
        void checkStatus();
    }

    async function update(body: { action: "send-now" | "unsubscribe" | "confirm" | "subscribe" | "check-verification"; email?: string; token?: string; preference?: string }) {
        if (busy) return;
        setPendingAction(body.action);
        setError("");
        setNotice("");
        if (body.action === "send-now") {
            setSendResult(null);
            stopPolling.current?.();
            setCheckingTest(false);
        }
        const result = await apiRequest("/billing/mailing", { method: "POST", body });
        if (!mounted.current) return;
        setPendingAction(null);
        if (body.action === "send-now") {
            setSendResult({
                message: result.success
                    ? result.status === 202
                        ? `발송 요청을 접수했어요. 수신 주소 ${result.data.recipient}`
                        : `테스트 메일을 보냈습니다. 수신 주소 ${result.data.recipient}`
                    : result.error,
                error: !result.success,
            });
            if (result.success && result.status === 202 && typeof result.data.requestId === "string") {
                pollTestStatus(result.data.requestId, result.data.recipient);
            }
            return;
        }
        if (!result.success) {
            setError(result.error);
            return;
        }
        const next: Settings = result.data;
        setSettings(next);
        // 해제는 받는 주소만 지운다. 칸까지 비우면 가입 이메일이 없는 계정은 다시 신청할 주소가 사라진다.
        if (body.action !== "unsubscribe") setEmail(next.pendingRecipient ?? next.recipient ?? next.accountEmail ?? "");
        if (body.action === "subscribe" && next.preference !== body.preference) {
            setError("메일 수신 조건을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.");
            return;
        }
        if (body.action === "subscribe") {
            showFlash(next.pendingRecipient ? "인증 메일을 보냈어요" : subscribedNow ? "✓ 이 빌드로 저장했어요" : "✓ 메일을 신청했어요");
            setNotice(next.pendingRecipient
                ? "인증 메일을 보냈습니다. 메일의 링크를 열어 수신 주소를 확인해 주세요."
                : `${subscribedNow ? "수신 설정을 저장했습니다." : "투자 빌드 종목 메일을 신청했습니다."} 매일 오전 9시(한국 시간)에 선택한 조건의 종목을 보내 드립니다.`);
        }
        if (body.action === "unsubscribe") {
            setSendResult(null);
            stopPolling.current?.();
            setCheckingTest(false);
            showFlash("수신을 해제했어요");
            setNotice("메일 수신을 해제했습니다.");
        }
        if (body.action === "check-verification") {
            setNotice(next.pendingRecipient ? "아직 인증이 완료되지 않았습니다." : "수신 주소 상태를 확인했습니다.");
        }
        if (confirmToken || (initialPreference && body.action === "subscribe")) router.replace("/mailing");
    }

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (markets.length === 0) return;
        if (unchanged) {
            setNotice("이미 이 설정으로 받고 있습니다.");
            return;
        }
        void update({ action: "subscribe", email: email.trim(), preference });
    }

    const subscribedNow = Boolean(settings?.recipient && !settings.recipientNeedsVerification);
    const unchanged = subscribedNow && email.trim().toLowerCase() === settings?.recipient?.toLowerCase()
        && preference === readSaved(settings?.preference);

    const toggleMarket = (id: "KR" | "US", on: boolean) => {
        const next = new Set(markets);
        if (on) next.add(id);
        else next.delete(id);
        setPreference(mailingPreference([...next], build));
    };

    // 인증을 마치기 전에는 메일이 오지 않으므로, 스크롤 위치와 상관없이 헤더에서 눈에 띄게 알린다.
    const needsVerification = Boolean(settings?.pendingRecipient);
    const chip = flash || (subscribedNow ? "✓ 신청 중 · 오전 9시" : "미신청");
    const showVerification = () => {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        statusBox.current?.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
    };

    return (
        <main ref={attachSettings} className={`${styles.page} mx-auto w-full max-w-3xl space-y-5 lg:max-w-5xl px-4 py-6 sm:px-6`}>
            <h1 className="sr-only">투자 빌드 종목 메일</h1>
            {settings && (flash || statusHidden || needsVerification) && header?.primaryActionTarget && createPortal(
                needsVerification && !flash
                    ? <button type="button" onClick={showVerification} className="relative flex min-h-11 items-center">
                        <span className="inline-flex min-h-8 items-center gap-1.5 whitespace-nowrap rounded-full border-2 border-neutral-900 bg-brand px-3 text-xs font-extrabold text-brand-on shadow-[0_0_0_4px_rgb(247_165_1/0.35)]">
                            <Mail aria-hidden="true" className="size-3.5 shrink-0" />메일 인증 필요
                        </span>
                        <span aria-hidden="true" className="absolute right-0 top-1.5 size-2.5 rounded-full border-2 border-neutral-900 bg-red-500" />
                    </button>
                    : <span aria-hidden="true" className={`inline-flex min-h-7 items-center whitespace-nowrap rounded-full border border-brand px-2.5 text-xs font-bold ${flash ? "bg-brand text-brand-on" : "text-brand-ink"}`}>{chip}</span>,
                header.primaryActionTarget,
            )}

            {loading && <p role="status" className="text-sm">수신 설정을 불러오는 중입니다.</p>}
            {settings && <>
                {/* 아직 한 번도 신청하지 않은 사람(대개 방금 가입한 사람)에게 무료·유료로 무엇을 쓸 수 있는지 먼저 알린다. */}
                {!settings.recipient && !settings.pendingRecipient && (
                    <section aria-labelledby="mailing-welcome" className={styles.welcome}>
                        <h2 id="mailing-welcome">가입을 환영해요</h2>
                        <p>{initialPreference
                            ? `공유받은 빌드 「${buildName(build, markets[0] ?? "KR")}」가 아래에 채워져 있어요.`
                            : "원하는 조건을 투자 빌드로 찍으면 그 조건의 종목을 매일 메일로 보내 드려요."}</p>
                        <ul>
                            <li data-on="true"><b>무료</b>투자 빌드 종목 메일<br />매일 오전 9시 · 5종목</li>
                            <li><b>종목 분석</b>종목 분석·발굴·비교<br />{EARLY_ACCESS ? "얼리액세스 기간 무료" : "유료 이용권"}</li>
                        </ul>
                        <div>
                            <button type="button" className="service-button min-h-11 bg-brand px-3 text-sm font-bold text-brand-on"
                                onClick={() => form.current?.querySelector<HTMLInputElement>("input[name=email]")?.focus()}>무료 메일부터 받기</button>
                            <button type="button" className="service-button min-h-11 px-3 text-sm font-semibold" onClick={planPicker.show}>요금제 보기</button>
                        </div>
                    </section>
                )}
                {planPicker.open && <PlanPicker onClose={planPicker.close} />}
                <div ref={observeStatus} className="space-y-2">
                    {subscribedNow && (
                        <div className={styles.stamp}>
                            <b aria-hidden="true">신청<br />완료</b>
                            <p className="min-w-0">
                                <strong>메일 신청 완료</strong>
                                <span className="break-all">수신 주소 {settings.recipient}</span>
                            </p>
                            <button type="button" onClick={() => void update({ action: "unsubscribe" })} disabled={busy}
                                className={`service-button-quiet ${styles.unsubscribe}`}>수신 해제</button>
                        </div>
                    )}
                    {settings.recipientNeedsVerification && !settings.pendingRecipient && (
                        <div className="flex items-center gap-2">
                            <p className="min-w-0 flex-1 break-keep text-sm">기존 수신 주소의 인증이 필요합니다. 아래에서 다시 신청해 주세요.</p>
                            <button type="button" onClick={() => void update({ action: "unsubscribe" })} disabled={busy}
                                className={`service-button-quiet ${styles.unsubscribe}`}>수신 해제</button>
                        </div>
                    )}
                    {settings.pendingRecipient && (
                        <div className={`${styles.stamp} ${styles.pending}`}>
                            <Mail aria-hidden="true" className="size-5 shrink-0" />
                            <p className="min-w-0">
                                <strong>이메일 인증 대기</strong>
                                <span className="block break-all">인증 주소 {settings.pendingRecipient}</span>
                                <span className="block break-keep">{settings.cloudflarePending ? "Cloudflare 인증 메일의 링크를 열고 아래 버튼을 눌러 주세요." : "인증 메일의 링크를 열어 주소를 확인해 주세요."}</span>
                            </p>
                            {!subscribedNow && <button type="button" onClick={() => void update({ action: "unsubscribe" })} disabled={busy}
                                className={`service-button-quiet ${styles.unsubscribe}`}>수신 해제</button>}
                        </div>
                    )}
                </div>
                {settings.pendingRecipient && settings.cloudflarePending && (
                    <button type="button" onClick={() => void update({ action: "check-verification" })} disabled={busy}
                        className="service-button min-h-11 px-4 text-sm font-semibold disabled:opacity-50">
                        인증 상태 확인
                    </button>
                )}
                {confirmToken && (
                    <button type="button" onClick={() => void update({ action: "confirm", token: confirmToken })} disabled={busy}
                        className="service-button min-h-11 bg-brand px-4 text-sm font-semibold text-brand-on disabled:opacity-50">
                        수신 주소 인증하기
                    </button>
                )}
                {subscribedNow && (
                    <div className="space-y-2">
                        <button type="button" onClick={() => void update({ action: "send-now" })} disabled={busy || checkingTest}
                            className={`service-button inline-flex min-h-11 items-center gap-2 px-4 text-sm font-semibold ${sendingTest ? "disabled:opacity-100" : "disabled:opacity-50"}`}>
                            {sendingTest
                                ? <LoaderCircle aria-hidden="true" className="size-4 shrink-0 motion-safe:animate-spin" />
                                : <Mail aria-hidden="true" className="size-4 shrink-0" />}
                            <span className="inline-grid">
                                <span aria-hidden={sendingTest} className={`col-start-1 row-start-1 ${sendingTest ? "invisible" : ""}`}>
                                    내게 테스트 메일 보내기
                                </span>
                                {sendingTest && <span className="col-start-1 row-start-1 justify-self-start">요청 중…</span>}
                            </span>
                        </button>
                        <div role="status" className={sendResult && !sendResult.error
                            ? "flex items-start gap-2 break-words text-sm font-medium text-emerald-800 dark:text-emerald-300"
                            : "sr-only"}>
                            {sendingTest && "테스트 메일 발송을 요청하고 있습니다."}
                            {sendResult && !sendResult.error && <>
                                <CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                                <span className="min-w-0">{sendResult.message}</span>
                            </>}
                        </div>
                        {sendResult?.error && <p role="alert" className="break-words text-sm">{sendResult.message}</p>}
                    </div>
                )}

                <form ref={form} onSubmit={submit} className="space-y-4">
                    <section aria-labelledby="mailing-recipient" className={styles.card}>
                        <h2 id="mailing-recipient" className={styles.step}><i>1</i>받는 곳</h2>
                        <input aria-label="수신 이메일" name="email" type="email" required maxLength={254} value={email} autoComplete="email" disabled={busy}
                            onChange={event => setEmail(event.target.value)} className={styles.input} />
                        <p className={styles.hint}>가입 이메일을 쓰거나 다른 주소를 적어 인증할 수 있습니다.</p>
                        {settings.accountEmail && email !== settings.accountEmail && (
                            <button type="button" onClick={() => setEmail(settings.accountEmail ?? "")} disabled={busy}
                                className="service-button mt-3 min-h-11 px-3 text-sm font-semibold disabled:opacity-50">가입 이메일 사용</button>
                        )}
                    </section>
                    <fieldset disabled={busy} className={styles.card}>
                        <legend className="sr-only">관심 시장</legend>
                        <p aria-hidden="true" className={styles.step}><i>2</i>시장<small>둘 다 고르면 시장마다 5개씩</small></p>
                        <div className={styles.markets}>
                            {mailingMarkets.map(({ id, label }) => {
                                const on = markets.includes(id);
                                return <label key={id} className={styles.market} data-on={on}>
                                    <input type="checkbox" checked={on} onChange={event => toggleMarket(id, event.target.checked)} />
                                    <b aria-hidden="true">{on ? "✓" : ""}</b>
                                    <span>{label}<small>{id === "KR" ? "코스피·코스닥" : "뉴욕·나스닥"}</small></span>
                                </label>;
                            })}
                        </div>
                    </fieldset>
                    <section aria-labelledby="mailing-build" className="space-y-2">
                        <h2 id="mailing-build" className={styles.step}><i>3</i>투자 빌드<small>포인트로 조건 정하기</small></h2>
                        <InvestmentBuild country={previewCountry} initialBuild={build} guideRequest={0} countFor={countFor}
                            onBuildChange={next => setPreference(mailingPreference(markets, next))}
                            onApply={() => form.current?.requestSubmit()}
                            applyLabel={subscribedNow ? "이 빌드로 저장" : "이 빌드로 메일 받기"}
                            countLabel="오늘 후보" marketCounts={marketCounts} />
                        {preview && preview.stocks.length > 0 && (
                            <p className={styles.preview}>
                                오늘 아침이라면 <strong>{preview.stocks.map(stock => stock.name).join(" · ")}</strong>
                                을 보냅니다.{preview.count > preview.stocks.length && ` 후보 ${preview.count.toLocaleString("ko-KR")}개 중 빌드 점수 상위 ${preview.stocks.length}개입니다.`}
                            </p>
                        )}
                        {markets.length === 0 && <p role="alert" className="text-sm">시장을 하나 이상 골라 주세요.</p>}
                        <div role="status" aria-atomic="true">{notice && <p className="text-sm">{notice}</p>}</div>
                        {error && <p role="alert" className="text-sm font-semibold">{error}</p>}
                    </section>
                </form>
            </>}
            {error && !settings && (
                <div>
                    <p role="alert" className="text-sm">{error}</p>
                    <button type="button" className="min-h-11 text-sm font-semibold text-brand-ink"
                        onClick={() => { setError(""); retry(); }}>다시 불러오기</button>
                </div>
            )}
            <details onToggle={event => setShowExample(event.currentTarget.open)} className={`${styles.example} group`}>
                <summary className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-ink">
                    예시 메일 보기
                    <ChevronDown aria-hidden="true" className="size-4 shrink-0 group-open:rotate-180" />
                </summary>
                {showExample && <div className={`pb-4 ${mailStyles.flat}`}><MailingChartPreview /></div>}
            </details>
        </main>
    );
}
