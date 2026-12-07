"use client";

import Link from "next/link";
import Script from "next/script";
import { useCallback, useRef, useState, type FormEvent } from "react";
import { apiRequest } from "@/lib/features/apiRequest";
import { Check, ChevronDown, LockKeyhole } from "lucide-react";
import { hasPaidResearchAccess, passDaysLeft, RESEARCH_FEATURES, type ResearchPath } from "@/lib/researchAccess";
import { billingDate, formatBillingAmount } from "@/lib/utils/billingFormat";
import { useClientQuery } from "@/lib/utils/clientQuery";
import EarlyAccessNotice from "./EarlyAccessNotice";
import PayAppPaymentHistory, { type PayAppPayment, type Payment, type RefundResult } from "./PayAppPaymentHistory";
import { PassPlanPicker, PassPlanPrice, passPlans, type PassPlan } from "./PassPlanPricing";

type PayAppSdk = {
    // payapp-lite.js 의 setTarget 은 this 를 돌려주지 않아 체인으로 이을 수 없다.
    setTarget(target: string): void;
    payrequest(params: Record<string, string>): void;
};

type BillingData = {
    payments: Payment[];
    payappPayments?: PayAppPayment[];
    returnStatus: "paid" | "pending" | "canceled" | null;
    // 바꾸기 제안: 결제 후 7일 안의 이용권을 더 긴 이용권으로 바꾸면 워커가 refundAmount 를 자동 환불한다.
    payapp?: { userid: string; upgrade?: { orderId: string; plan: PassPlan; refundAmount: number; until: string } | null };
    alerts?: { status: "active" | "expired" | "canceled"; expiresAt: string; provider?: string; sessionId: string } | null;
};

const passDay = new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium", timeZone: "Asia/Seoul" });
const DAY = 24 * 60 * 60 * 1000;
const won = (amount: number) => `${amount.toLocaleString("ko-KR")}원`;

const payAppSdk = () => (window as Window & { PayApp?: PayAppSdk }).PayApp;

function waitForBillingRetry(signal: AbortSignal) {
    return new Promise<void>(resolve => {
        const timer = setTimeout(resolve, 3000);
        signal.addEventListener("abort", () => {
            clearTimeout(timer);
            resolve();
        }, { once: true });
    });
}

export default function PayAppCheckout({ returnedSessionId, researchDestination, initialPlan, earlyAccess = false }: {
    returnedSessionId: string | null;
    researchDestination?: { path: ResearchPath; href: string };
    initialPlan: PassPlan;
    earlyAccess?: boolean;
}) {
    const submitting = useRef(false);
    const [billing, setBilling] = useState<BillingData | null>(null);
    // 결제 정보를 받은 시각. 지금 이용 중인 이용권은 이 시각으로 고른다.
    const [loadedAt, setLoadedAt] = useState(0);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [refresh, setRefresh] = useState(0);
    const [sdkReady, setSdkReady] = useState(false);
    const [redirecting, setRedirecting] = useState(false);
    const [checkoutError, setCheckoutError] = useState("");
    const [plan, setPlan] = useState(initialPlan);
    // 이미 이용 중이면 결제 칸을 접어 두어 실수로 다시 사지 않게 한다.
    const [extending, setExtending] = useState(false);

    const loadBilling = useCallback(async (signal: AbortSignal) => {
        const query = returnedSessionId ? `?session_id=${encodeURIComponent(returnedSessionId)}` : "";
        for (let attempt = 0; attempt <= 10 && !signal.aborted; attempt++) {
            const result = await apiRequest(`/billing${query}`, { signal });
            if (signal.aborted) return;
            if (result.success) {
                setLoadError("");
                setBilling(result.data);
                setLoadedAt(Date.now());
            } else {
                setLoadError(result.error);
            }
            setLoading(false);
            // 결제 직후에는 페이앱 통보가 늦게 올 수 있어 잠시 다시 확인한다.
            const shouldRetry = result.success ? result.data.returnStatus === "pending" : Boolean(returnedSessionId);
            if (!shouldRetry || attempt === 10) return;
            await waitForBillingRetry(signal);
        }
    }, [returnedSessionId]);
    useClientQuery(loadBilling, refresh);

    function reload() {
        setLoading(true);
        setLoadError("");
        setRefresh(count => count + 1);
    }

    function showRefundStatus(orderId: string, refund: RefundResult) {
        setBilling(current => current && ({
            ...current,
            payappPayments: current.payappPayments?.map(payment =>
                payment.orderId === orderId ? { ...payment, refund } : payment),
        }));
    }

    async function openCheckout(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const sdk = payAppSdk();
        if (submitting.current || !sdk) return;
        submitting.current = true;
        setRedirecting(true);
        setCheckoutError("");

        const result = await apiRequest("/billing/checkout", { method: "POST", body: { provider: "payapp", plan, upgradeOf: switching?.orderId } });
        const order = result.data;
        if (result.success && typeof order?.orderId === "string") {
            const returnUrl = new URL(order.returnurl, window.location.origin);
            if (researchDestination) returnUrl.searchParams.set("research", researchDestination.href);
            try {
                // 팝업 차단을 피하려고 현재 창에서 결제창으로 이동한다.
                sdk.setTarget("_self");
                sdk.payrequest({
                    userid: order.userid,
                    shopname: order.shopname,
                    goodname: order.goodname,
                    price: String(order.price),
                    feedbackurl: order.feedbackurl,
                    redirect: "self",
                    redirecturl: returnUrl.href,
                    returnurl: returnUrl.href,
                    var1: order.var1,
                    smsuse: "y",
                    // 휴대전화 결제는 당월만 취소돼 환불정책을 지키기 어려워 받지 않는다.
                    openpaytype: "card,kakaopay,naverpay,tosspay,applepay,rbank,myaccount",
                    checkretry: "y",
                });
                return;
            } catch {
                setCheckoutError("페이앱 결제창을 열지 못했습니다. 다시 시도해 주세요.");
            }
        }
        setCheckoutError(current => current || result.error || "결제를 시작하지 못했습니다. 다시 시도해 주세요.");
        if (result.status === 409) reload();
        submitting.current = false;
        setRedirecting(false);
    }

    const pass = billing?.alerts;
    const active = pass?.status === "active";
    // 새 이용권은 페이앱 이용권 뒤에만 이어 붙는다. 예전 테스트 이용권과는 따로 시작한다.
    const stacking = active && pass?.provider === "payapp";
    const pending = billing?.returnStatus === "pending";
    // 환불한 결제는 빼고 가장 최근 결제. 페이앱 결제는 영수증(payments)에도 있으므로 한 번만 센다.
    const payappIds = new Set(billing?.payappPayments?.map(payment => payment.orderId));
    const latestPayment = billing && [
        ...(billing.payappPayments ?? []).filter(payment => payment.refund.status !== "refunded")
            .map(payment => ({ id: payment.orderId, paidAt: payment.paidAt, amount: formatBillingAmount({ amount: payment.amount, currency: "krw" }) })),
        ...billing.payments.filter(payment => !payappIds.has(payment.stripe_session_id))
            .map(payment => ({ id: payment.stripe_session_id, paidAt: payment.paid_at, amount: formatBillingAmount(payment) })),
    ].sort((a, b) => Date.parse(b.paidAt) - Date.parse(a.paidAt))[0];
    // 지금 이용 중인 이용권의 결제. 이어 산 페이앱 이용권은 기간이 지금을 포함하는 결제다.
    const currentId = !active ? undefined : pass.provider === "payapp"
        ? billing?.payappPayments?.find(({ startsAt, endsAt, refund }) => refund.status !== "refunded" && startsAt && endsAt
            && Date.parse(startsAt) <= loadedAt && loadedAt < Date.parse(endsAt))?.orderId
        : pass.sessionId;
    const showCheckout = !active || extending;
    // 고른 기간이 바꿀 수 있는 이용권보다 길면 연장 대신 바꾸기로 결제한다.
    const upgrade = billing?.payapp?.upgrade;
    const switching = upgrade && passPlans[plan].days > passPlans[upgrade.plan].days ? upgrade : null;
    const switchedRefund = billing?.payappPayments?.find(payment => payment.orderId === switching?.orderId)?.refund;
    const switchedUsedDays = switchedRefund && "usedDays" in switchedRefund ? switchedRefund.usedDays : 0;
    const status = billing?.returnStatus === "paid" ? "결제가 확인되었습니다."
        : pending ? "결제를 확인 중입니다. 확인되면 이용권이 자동으로 활성화됩니다."
        : billing?.returnStatus === "canceled" ? "결제가 취소되었습니다."
        : returnedSessionId && billing ? "이 계정에서 해당 결제 내역을 찾을 수 없습니다." : "";

    const passCard = "rounded-lg border border-neutral-300 bg-surface-card p-4 dark:border-border-subtle-dark dark:bg-surface-dark-card sm:p-5";
    const passSummary = <>
        <h2 id="billing-offer" className="text-lg font-semibold">내 이용권</h2>
        {active && pass ? (
            <div className="mt-3 flex gap-3 rounded-lg border border-[var(--service-accent-ink)] bg-[var(--service-accent)] p-3">
                <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-brand text-brand-on"><Check size={18} strokeWidth={2.5} /></span>
                <div className="min-w-0 text-sm">
                    <p role="status" className="text-base font-semibold text-[var(--service-accent-ink)]">이용 중 · {passDaysLeft(pass.expiresAt)}일 남음</p>
                    <p className="text-neutral-700 dark:text-neutral-300"><time dateTime={pass.expiresAt}>{billingDate.format(new Date(pass.expiresAt))} (KST)</time>까지</p>
                    {latestPayment && <p className="mt-1.5">
                        최근 결제 <span className="font-semibold">{billingDate.format(new Date(latestPayment.paidAt))} · {latestPayment.amount}</span>
                    </p>}
                </div>
            </div>
        ) : (
            <div className="mt-3 flex gap-3 rounded-lg border border-[var(--service-line)] bg-[var(--service-soft)] p-3">
                <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full border border-[var(--service-line)] bg-[var(--service-panel)]"><LockKeyhole size={17} /></span>
                <div className="min-w-0 text-sm">
                    <p role="status" className="text-base font-semibold">잠김 · {pass?.status === "expired" ? "이용권 만료" : pass?.status === "canceled" ? "이용권 취소" : "이용권 없음"}</p>
                    {pass && <p className="text-neutral-600 dark:text-neutral-300">
                        {pass.status === "canceled" ? "기존 만료 시각" : "만료 시각"} <time dateTime={pass.expiresAt}>{billingDate.format(new Date(pass.expiresAt))} (KST)</time>
                    </p>}
                    <p className="mt-1 text-neutral-600 dark:text-neutral-300">이용권을 사면 종목 검색·발굴·분석·비교가 바로 열립니다.</p>
                </div>
            </div>
        )}
        {active && <p className="mt-3 text-sm">종목 검색·발굴·분석·비교를 모두 쓰고 있습니다. 지금 다시 결제할 필요는 없습니다.</p>}
    </>;
    const paymentHistory = billing && <PayAppPaymentHistory
        payments={billing.payments}
        payappPayments={billing.payappPayments ?? []}
        loading={loading}
        onRefresh={reload}
        onRefund={showRefundStatus}
        currentId={currentId}
    />;
    const loadStatus = <>
        {loading && <p role="status" className="text-sm text-neutral-600 dark:text-neutral-300">결제 정보를 불러오는 중입니다.</p>}
        {loadError && (
            <div>
                <p role="alert" className="text-sm">{loadError}</p>
                <button type="button" onClick={reload} className="service-button-quiet min-h-11 px-3 text-sm font-semibold">다시 불러오기</button>
            </div>
        )}
    </>;

    if (earlyAccess) return (
        <EarlyAccessNotice researchDestination={researchDestination}>
            {loadStatus}
            {!!billing?.payappPayments?.length && <section aria-labelledby="billing-offer" className={passCard}>{passSummary}</section>}
            {paymentHistory}
        </EarlyAccessNotice>
    );

    return (
        <main className="mx-auto w-full max-w-2xl space-y-6 px-4 py-6 text-neutral-900 dark:text-neutral-100 sm:px-6 sm:py-10">
            <Script
                src="https://lite.payapp.kr/public/api/v2/payapp-lite.js"
                onReady={() => setSdkReady(Boolean(payAppSdk()))}
                onError={() => setCheckoutError("페이앱을 불러오지 못했습니다. 페이지를 새로고침해 주세요.")}
            />
            <div>
                <Link href="/profile" className="inline-flex min-h-11 items-center text-sm font-medium text-brand-ink hover:underline">내 계정</Link>
                <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">이용권 관리</h1>
            </div>

            {loadStatus}
            {billing && (
                <>
                    {researchDestination && !loading && hasPaidResearchAccess({ success: true, data: billing }, false) && <Link
                        href={researchDestination.href}
                        prefetch={false}
                        className="service-button inline-flex min-h-11 items-center px-3 font-semibold">
                        {RESEARCH_FEATURES[researchDestination.path].title} 이용하기
                    </Link>}
                    {status && (
                        <div className="flex flex-wrap items-center justify-between gap-x-4 text-sm">
                            <p role="status">{status}</p>
                            {pending && <button type="button" onClick={reload} disabled={loading} className="min-h-11 font-semibold text-brand-ink">결제 상태 새로고침</button>}
                        </div>
                    )}
                    <section aria-labelledby="billing-offer" className={passCard}>
                        {passSummary}
                        {billing.payapp ? (
                            <div className="mt-4 border-t border-neutral-200 pt-4 dark:border-border-subtle-dark">
                                {active && <button type="button" aria-expanded={extending} aria-controls="pass-extend"
                                    onClick={() => setExtending(open => !open)}
                                    className="service-button inline-flex min-h-11 items-center gap-1.5 px-4 text-sm font-semibold">
                                    기간 연장하기 <ChevronDown aria-hidden size={16} className={extending ? "rotate-180" : undefined} />
                                </button>}
                                {showCheckout && <form id="pass-extend" onSubmit={openCheckout} className={active ? "mt-4" : undefined}>
                                    <fieldset disabled={redirecting || pending || loading} className="space-y-4">
                                        {switching ? <p className="border-l-4 border-[var(--service-accent-ink)] bg-[var(--service-accent)] px-3 py-2.5 text-sm break-keep">
                                            <span className="font-semibold">{passPlans[switching.plan].months}개월 이용권을 결제한 지 7일이 지나지 않았습니다.</span>{" "}
                                            {`${passPlans[plan].months}개월 이용권(${won(passPlans[plan].amount)})을 결제하면 ${passPlans[switching.plan].months}개월 이용권은 자동으로 환불되고(${won(switching.refundAmount)}, ${switchedUsedDays ? `사용한 ${switchedUsedDays}일 제외` : "전액"}), ${passPlans[plan].months}개월 이용권은 결제한 때부터 ${passPlans[plan].days}일 이용합니다. (${passDay.format(new Date(Date.parse(switching.until) - 1))}까지 바꿀 수 있습니다.) 환불 금액은 카드사에 따라 영업일 5~10일 뒤 반영될 수 있습니다.`}
                                        </p> : active && pass && <p className="border-l-4 border-[var(--service-accent-ink)] bg-[var(--service-accent)] px-3 py-2.5 text-sm">
                                            <span className="font-semibold">이미 이용권이 있습니다.</span>{" "}
                                            {stacking
                                                ? <>이번에 결제하면 {passDay.format(new Date(pass.expiresAt))} 뒤로 {passPlans[plan].days}일이 늘어나 <span className="font-semibold">{passDay.format(new Date(Date.parse(pass.expiresAt) + passPlans[plan].days * DAY))}</span>까지 이용합니다.</>
                                                : "이번에 결제하면 새 이용권이 지금부터 따로 시작합니다."}
                                        </p>}
                                        <PassPlanPicker plan={plan} onChange={setPlan} />
                                        <PassPlanPrice plan={plan} />
                                        <button type="submit" disabled={!sdkReady} className="service-button min-h-11 bg-brand px-4 text-sm font-semibold text-brand-on hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60">
                                            {redirecting ? "페이앱 결제창 여는 중" : switching ? `${passPlans[plan].months}개월로 바꾸기 결제` : `${passPlans[plan].months}개월 ${stacking ? "연장 결제" : "이용권 구매"}`}
                                        </button>
                                    </fieldset>
                                </form>}
                            </div>
                        ) : <p className="mt-2 text-sm">현재 이용권을 판매하지 않고 있습니다.</p>}
                        {checkoutError && <p role="alert" className="mt-2 text-sm">{checkoutError}</p>}
                    </section>
                    {paymentHistory}
                </>
            )}
            <section aria-labelledby="pass-benefits-title" className="rounded-lg border border-neutral-300 bg-surface-card p-4 dark:border-border-subtle-dark dark:bg-surface-dark-card sm:p-5">
                <h2 id="pass-benefits-title" className="text-lg font-semibold">이용권 혜택</h2>
                <dl className="mt-3 space-y-2 break-keep text-sm leading-relaxed">
                    {(["/search", "/screener", "/analyze", "/compare"] as const).map(path => (
                        <div key={path}>
                            <dt className="inline font-semibold">{RESEARCH_FEATURES[path].title}</dt>{" "}
                            <dd className="inline text-neutral-600 dark:text-neutral-300">{RESEARCH_FEATURES[path].description}</dd>
                        </div>
                    ))}
                </dl>
                <p className="mt-3 text-sm text-neutral-600 dark:text-neutral-300">이용권은 자동 갱신되지 않습니다. 만료 후에는 다시 구매해야 합니다.</p>
            </section>
        </main>
    );
}
