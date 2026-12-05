"use client";

import { CircleCheck, LoaderCircle, Mail } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState, type FormEvent } from "react";
import { mailingCriteria, mailingMarkets } from "@/lib/mailingPreferences";
import { useClientQuery } from "@/lib/utils/clientQuery";
import { apiRequest } from "@/lib/features/apiRequest";
import MailingChartPreview from "./onboarding/MailingChartPreview";

type Settings = { accountEmail: string | null; recipient: string | null; pendingRecipient: string | null; cloudflarePending?: boolean; recipientNeedsVerification?: boolean; preference?: string };

export default function MemberMailingSettings({ confirmToken, initialPreference, plan }: { confirmToken: string | null; initialPreference: string | null; plan: "free" | "monthly" | null }) {
    const router = useRouter();
    const [settings, setSettings] = useState<Settings | null>(null);
    const [email, setEmail] = useState("");
    const [preference, setPreference] = useState(initialPreference ?? "KR,US:0000");
    const [markets, criteria] = preference.split(":");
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
    const attachSettings = useCallback((node: HTMLElement | null) => {
        if (!node) return;
        mounted.current = true;
        return () => {
            mounted.current = false;
            stopPolling.current?.();
        };
    }, []);

    // 저장 버튼은 화면 아래에 있으므로, 결과 안내가 생기면 위쪽 상태 영역을 보여 준다.
    const scrollToNotice = useCallback((status: HTMLDivElement | null) => {
        if (!status || !notice) return;
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        status.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
    }, [notice]);

    if (loadedSettings !== appliedSettings) {
        setAppliedSettings(loadedSettings);
        if (loadedSettings?.data?.success) {
            const next: Settings = loadedSettings.data.data;
            setSettings(next);
            setPreference(initialPreference ?? next.preference ?? "KR,US:0000");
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
        setEmail(next.pendingRecipient ?? next.recipient ?? next.accountEmail ?? "");
        if (body.action === "subscribe" && next.preference !== body.preference) {
            setError("메일 수신 조건을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.");
            return;
        }
        if (body.action === "subscribe" && plan === "monthly") {
            router.push("/billing");
            return;
        }
        if (body.action === "subscribe") {
            setNotice(next.pendingRecipient
                ? "인증 메일을 보냈습니다. 메일의 링크를 열어 수신 주소를 확인해 주세요."
                : `${subscribedNow ? "수신 설정을 저장했습니다." : "무료 종목 메일을 신청했습니다."} 매일 오전 9시(한국 시간)에 선택한 조건의 종목을 보내 드립니다.`);
        }
        if (body.action === "unsubscribe") {
            setSendResult(null);
            stopPolling.current?.();
            setCheckingTest(false);
            setNotice("메일 수신을 해제했습니다.");
        }
        if (body.action === "check-verification") {
            setNotice(next.pendingRecipient ? "아직 인증이 완료되지 않았습니다." : "수신 주소 상태를 확인했습니다.");
        }
        if (confirmToken || (initialPreference && body.action === "subscribe")) router.replace("/mailing");
    }

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        void update({ action: "subscribe", email: email.trim(), preference });
    }

    const subscribedNow = Boolean(settings?.recipient && !settings.recipientNeedsVerification);
    const unchanged = plan !== "monthly" && subscribedNow && email.trim().toLowerCase() === settings?.recipient?.toLowerCase()
        && preference === (settings?.preference ?? "KR,US:0000");

    return (
        <main ref={attachSettings} className={`mx-auto w-full max-w-xl space-y-5 px-4 py-6 text-neutral-900 dark:text-neutral-100 sm:px-6 ${plan ? "pb-28" : ""}`}>
            <div>
                {plan === "monthly"
                    ? <p className="text-sm font-semibold text-brand-ink">1 / 2 단계 · 로그인 완료</p>
                    : <Link href="/profile" className="inline-flex min-h-11 items-center text-sm font-medium text-brand-ink hover:underline">내 계정</Link>}
                <h1 className="text-2xl font-semibold tracking-tight">{plan ? "퀀트 레터 받을 주소" : "무료 종목 메일"}</h1>
                <p className="mt-2 break-keep text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
                    {plan
                        ? "매일 오전 9시(한국 시간)에 아래와 같은 메일을 보냅니다. 계정 이메일을 미리 채웠습니다."
                        : "오전 9시(한국 시간)에 선택한 시장과 투자 조건에 맞는 종목(시장별 최대 5개)의 최근 3년 분기별 주가와 전략별 적정가를 이메일로 확인할 수 있습니다."}
                </p>
            </div>

            {loading && <p role="status" className="text-sm">수신 설정을 불러오는 중입니다.</p>}
            {settings && (
                <section aria-labelledby="mailing-settings" className="space-y-4 rounded-lg border border-neutral-300 bg-surface-card p-4 dark:border-border-subtle-dark dark:bg-surface-dark-card">
                    <h2 id="mailing-settings" className="text-lg font-semibold">수신 설정</h2>
                    <div ref={scrollToNotice} role="status" aria-atomic="true" className="space-y-2">
                        {settings.recipient && !settings.recipientNeedsVerification && (
                            <div className="flex items-start gap-3 rounded-md border border-emerald-700/30 bg-emerald-50 p-3 text-emerald-950 dark:border-emerald-400/40 dark:bg-emerald-950 dark:text-emerald-100">
                                <CircleCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
                                <div className="min-w-0">
                                    <p className="font-semibold">무료 종목 메일 신청 완료</p>
                                    <p className="break-all text-sm">수신 주소 <strong>{settings.recipient}</strong></p>
                                </div>
                            </div>
                        )}
                        {settings.recipientNeedsVerification && !settings.pendingRecipient && (
                            <p className="break-keep text-sm">기존 수신 주소의 인증이 필요합니다. 아래에서 다시 신청해 주세요.</p>
                        )}
                        {settings.pendingRecipient && (
                            <div className="flex items-start gap-3 rounded-md border border-amber-700/30 bg-amber-50 p-3 text-amber-950 dark:border-amber-400/40 dark:bg-amber-950 dark:text-amber-100">
                                <Mail aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
                                <div className="min-w-0">
                                    <p className="font-semibold">이메일 인증 대기</p>
                                    <p className="break-all text-sm">인증 주소 <strong>{settings.pendingRecipient}</strong></p>
                                    <p className="mt-1 break-keep text-sm">{settings.cloudflarePending ? "Cloudflare 인증 메일의 링크를 열고 아래 버튼을 눌러 주세요." : "인증 메일의 링크를 열어 주소를 확인해 주세요."}</p>
                                </div>
                            </div>
                        )}
                        {notice && <p className="text-sm">{notice}</p>}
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
                    <form id="mailing-form" onSubmit={submit} className="space-y-3">
                        <label className="block text-sm font-semibold">
                            수신 이메일
                            <input name="email" type="email" required maxLength={254} value={email} autoComplete="email" disabled={busy}
                                onChange={event => setEmail(event.target.value)}
                                className="mt-1 block min-h-11 w-full rounded-md border border-neutral-400 bg-transparent px-3 text-base font-normal dark:border-border-subtle-dark" />
                        </label>
                        <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">{plan ? "처음 쓰는 주소면 인증 메일을 보냅니다." : "가입 이메일을 사용하거나 다른 주소를 입력해 인증할 수 있습니다."}</p>
                        <fieldset disabled={busy} className="space-y-1 text-sm">
                            <legend className="font-semibold">관심 시장</legend>
                            {mailingMarkets.map(({ id, label }) => (
                                <label key={id} className="flex min-h-11 items-center gap-2">
                                    <input type="checkbox" checked={markets.split(",").includes(id)}
                                        onChange={event => {
                                            const next = new Set(markets.split(",").filter(Boolean));
                                            if (event.target.checked) next.add(id);
                                            else next.delete(id);
                                            setPreference(`${[...next].sort().join(",")}:${criteria}`);
                                        }} />
                                    {label}
                                </label>
                            ))}
                        </fieldset>
                        <fieldset disabled={busy} className="space-y-1 text-sm">
                            <legend className="font-semibold">투자 조건</legend>
                            {mailingCriteria.map((label, index) => (
                                <label key={label} className="flex min-h-11 items-center gap-2">
                                    <input type="checkbox" checked={criteria[index] === "1"}
                                        onChange={event => {
                                            const next = [...criteria];
                                            next[index] = event.target.checked ? "1" : "0";
                                            setPreference(`${markets}:${next.join("")}`);
                                        }} />
                                    {label}
                                </label>
                            ))}
                        </fieldset>
                        <div className="flex flex-wrap gap-2">
                            {!plan && <button type="submit" disabled={busy || !markets || unchanged}
                                className="service-button min-h-11 bg-brand px-4 text-sm font-semibold text-brand-on disabled:opacity-50">
                                {subscribedNow ? "수신 설정 저장" : "무료 수신 신청"}
                            </button>}
                            {settings.accountEmail && email !== settings.accountEmail && (
                                <button type="button" onClick={() => setEmail(settings.accountEmail ?? "")} disabled={busy}
                                    className="service-button min-h-11 px-4 text-sm font-semibold disabled:opacity-50">가입 이메일 사용</button>
                            )}
                            {(settings.recipient || settings.pendingRecipient) && (
                                <button type="button" onClick={() => void update({ action: "unsubscribe" })} disabled={busy}
                                    className="min-h-11 px-3 text-sm font-semibold text-brand-ink disabled:opacity-50">수신 해제</button>
                            )}
                        </div>
                    </form>
                </section>
            )}
            {error && (
                <div>
                    <p role="alert" className="text-sm">{error}</p>
                    {!settings && <button type="button" className="min-h-11 text-sm font-semibold text-brand-ink"
                        onClick={() => { setError(""); retry(); }}>다시 불러오기</button>}
                </div>
            )}
            <section aria-labelledby="mailing-example">
                <h2 id="mailing-example" className="mb-2 text-lg font-semibold">이 주소로 받는 메일</h2>
                <MailingChartPreview />
            </section>
            {plan && settings && (
                <nav aria-label="단계 이동" className="fixed inset-x-0 bottom-0 z-30 border-t border-neutral-300 bg-surface-canvas px-4 pt-2.5 pb-[calc(.625rem+env(safe-area-inset-bottom))] dark:border-border-subtle-dark dark:bg-surface-dark-canvas sm:px-8">
                    <div className="mx-auto grid max-w-md grid-cols-2 gap-2">
                        <Link href="/?plans=1" className="service-button flex min-h-12 items-center justify-center px-3 font-semibold">이전</Link>
                        <button type="submit" form="mailing-form" disabled={busy || !markets || unchanged}
                            className="service-button min-h-12 break-keep bg-brand px-3 font-semibold text-brand-on hover:bg-brand-hover disabled:opacity-50">
                            {plan === "monthly" ? "다음 · 월 구독 결제" : subscribedNow ? "수신 설정 저장" : "무료 수신 신청"}
                        </button>
                    </div>
                </nav>
            )}
        </main>
    );
}
