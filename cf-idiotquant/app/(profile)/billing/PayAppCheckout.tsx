"use client";

import Link from "next/link";
import Script from "next/script";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useRef, useState, type FormEvent } from "react";
import { apiRequest } from "@/lib/features/apiRequest";
import { Check, ChevronDown, LockKeyhole } from "lucide-react";
import { hasPaidResearchAccess, passDaysLeft, type ResearchPath } from "@/lib/researchAccess";
import type { Locale } from "@/i18n/locales";
import { amountFor, billingDateFor, dayDateFor, researchKey, wonFor } from "./localeFormat";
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

const DAY = 24 * 60 * 60 * 1000;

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
    const t = useTranslations("billing");
    const locale = useLocale() as Locale;
    const won = (amount: number) => wonFor(locale, amount);
    const billingDate = billingDateFor(locale);
    const passDay = dayDateFor(locale);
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
                setCheckoutError(t("payappOpenFailed"));
            }
        }
        setCheckoutError(current => current || result.error || t("checkoutStartFailed"));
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
            .map(payment => ({ id: payment.orderId, paidAt: payment.paidAt, amount: amountFor(locale, { amount: payment.amount, currency: "krw" }) })),
        ...billing.payments.filter(payment => !payappIds.has(payment.stripe_session_id))
            .map(payment => ({ id: payment.stripe_session_id, paidAt: payment.paid_at, amount: amountFor(locale, payment) })),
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
    const status = billing?.returnStatus === "paid" ? t("status.paid")
        : pending ? t("status.pending")
        : billing?.returnStatus === "canceled" ? t("status.canceled")
        : returnedSessionId && billing ? t("status.notFound") : "";

    const passCard = "rounded-lg border border-neutral-300 bg-surface-card p-4 dark:border-border-subtle-dark dark:bg-surface-dark-card sm:p-5";
    const passSummary = <>
        <h2 id="billing-offer" className="text-lg font-semibold">{t("myPass")}</h2>
        {active && pass ? (
            <div className="mt-3 flex gap-3 rounded-lg border border-[var(--service-accent-ink)] bg-[var(--service-accent)] p-3">
                <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-brand text-brand-on"><Check size={18} strokeWidth={2.5} /></span>
                <div className="min-w-0 text-sm">
                    <p role="status" className="text-base font-semibold text-[var(--service-accent-ink)]">{t("inUseDays", { days: passDaysLeft(pass.expiresAt) })}</p>
                    <p className="text-neutral-700 dark:text-neutral-300">{t.rich("until", { date: `${billingDate.format(new Date(pass.expiresAt))} (KST)`, time: chunks => <time dateTime={pass.expiresAt}>{chunks}</time> })}</p>
                    {latestPayment && <p className="mt-1.5">
                        {t.rich("latestPayment", { date: billingDate.format(new Date(latestPayment.paidAt)), amount: latestPayment.amount, b: chunks => <span className="font-semibold">{chunks}</span> })}
                    </p>}
                </div>
            </div>
        ) : (
            <div className="mt-3 flex gap-3 rounded-lg border border-[var(--service-line)] bg-[var(--service-soft)] p-3">
                <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full border border-[var(--service-line)] bg-[var(--service-panel)]"><LockKeyhole size={17} /></span>
                <div className="min-w-0 text-sm">
                    <p role="status" className="text-base font-semibold">{t("locked", { state: pass?.status === "expired" ? t("offer.expired") : pass?.status === "canceled" ? t("offer.canceled") : t("noPass") })}</p>
                    {pass && <p className="text-neutral-600 dark:text-neutral-300">
                        {pass.status === "canceled" ? t("expiry.previous") : t("expiry.expires")} <time dateTime={pass.expiresAt}>{billingDate.format(new Date(pass.expiresAt))} (KST)</time>
                    </p>}
                    <p className="mt-1 text-neutral-600 dark:text-neutral-300">{t("buyOpens")}</p>
                </div>
            </div>
        )}
        {active && <p className="mt-3 text-sm">{t("allInUse")}</p>}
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
        {loading && <p role="status" className="text-sm text-neutral-600 dark:text-neutral-300">{t("loading")}</p>}
        {loadError && (
            <div>
                <p role="alert" className="text-sm">{loadError}</p>
                <button type="button" onClick={reload} className="service-button-quiet min-h-11 px-3 text-sm font-semibold">{t("reload")}</button>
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
                onError={() => setCheckoutError(t("payappLoadFailed"))}
            />
            <div>
                <Link href="/profile" className="inline-flex min-h-11 items-center text-sm font-medium text-brand-ink hover:underline">{t("myAccount")}</Link>
                <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("title")}</h1>
            </div>

            {loadStatus}
            {billing && (
                <>
                    {researchDestination && !loading && hasPaidResearchAccess({ success: true, data: billing }, false) && <Link
                        href={researchDestination.href}
                        prefetch={false}
                        className="service-button inline-flex min-h-11 items-center px-3 font-semibold">
                        {t("useFeature", { feature: t(`research.${researchKey(researchDestination.path)}.title`) })}
                    </Link>}
                    {status && (
                        <div className="flex flex-wrap items-center justify-between gap-x-4 text-sm">
                            <p role="status">{status}</p>
                            {pending && <button type="button" onClick={reload} disabled={loading} className="min-h-11 font-semibold text-brand-ink">{t("refreshStatus")}</button>}
                        </div>
                    )}
                    <section aria-labelledby="billing-offer" className={passCard}>
                        {passSummary}
                        {billing.payapp ? (
                            <div className="mt-4 border-t border-neutral-200 pt-4 dark:border-border-subtle-dark">
                                {active && <button type="button" aria-expanded={extending} aria-controls="pass-extend"
                                    onClick={() => setExtending(open => !open)}
                                    className="service-button inline-flex min-h-11 items-center gap-1.5 px-4 text-sm font-semibold">
                                    {t("extend")} <ChevronDown aria-hidden size={16} className={extending ? "rotate-180" : undefined} />
                                </button>}
                                {showCheckout && <form id="pass-extend" onSubmit={openCheckout} className={active ? "mt-4" : undefined}>
                                    <fieldset disabled={redirecting || pending || loading} className="space-y-4">
                                        {switching ? <p className="border-l-4 border-[var(--service-accent-ink)] bg-[var(--service-accent)] px-3 py-2.5 text-sm break-keep">
                                            {t.rich("switchNoticeLead", { months: passPlans[switching.plan].months, b: chunks => <span className="font-semibold">{chunks}</span> })}{" "}
                                            {t("switchNoticeBody", {
                                                newMonths: passPlans[plan].months, newAmount: won(passPlans[plan].amount),
                                                oldMonths: passPlans[switching.plan].months, refund: won(switching.refundAmount),
                                                used: switchedUsedDays ? t("excludingUsed", { days: switchedUsedDays }) : t("fullRefund"),
                                                days: passPlans[plan].days, until: passDay.format(new Date(Date.parse(switching.until) - 1)),
                                            })}
                                        </p> : active && pass && <p className="border-l-4 border-[var(--service-accent-ink)] bg-[var(--service-accent)] px-3 py-2.5 text-sm">
                                            {t.rich("alreadyHave", { b: chunks => <span className="font-semibold">{chunks}</span> })}{" "}
                                            {stacking
                                                ? <>{t.rich("stackNotice", { from: passDay.format(new Date(pass.expiresAt)), days: passPlans[plan].days, to: passDay.format(new Date(Date.parse(pass.expiresAt) + passPlans[plan].days * DAY)), b: chunks => <span className="font-semibold">{chunks}</span> })}</>
                                                : t("separateStart")}
                                        </p>}
                                        <PassPlanPicker plan={plan} onChange={setPlan} />
                                        <PassPlanPrice plan={plan} />
                                        <button type="submit" disabled={!sdkReady} className="service-button min-h-11 bg-brand px-4 text-sm font-semibold text-brand-on hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60">
                                            {redirecting ? t("openingPayapp") : switching ? t("switchPay", { months: passPlans[plan].months }) : stacking ? t("extendPay", { months: passPlans[plan].months }) : t("buyPay", { months: passPlans[plan].months })}
                                        </button>
                                    </fieldset>
                                </form>}
                            </div>
                        ) : <p className="mt-2 text-sm">{t("notSelling")}</p>}
                        {checkoutError && <p role="alert" className="mt-2 text-sm">{checkoutError}</p>}
                    </section>
                    {paymentHistory}
                </>
            )}
            <section aria-labelledby="pass-benefits-title" className="rounded-lg border border-neutral-300 bg-surface-card p-4 dark:border-border-subtle-dark dark:bg-surface-dark-card sm:p-5">
                <h2 id="pass-benefits-title" className="text-lg font-semibold">{t("passBenefits")}</h2>
                <dl className="mt-3 space-y-2 break-keep text-sm leading-relaxed">
                    {(["/analyze"] as const).map(path => (
                        <div key={path}>
                            <dt className="inline font-semibold">{t(`research.${researchKey(path)}.title`)}</dt>{" "}
                            <dd className="inline text-neutral-600 dark:text-neutral-300">{t(`research.${researchKey(path)}.description`)}</dd>
                        </div>
                    ))}
                </dl>
                <p className="mt-3 text-sm text-neutral-600 dark:text-neutral-300">{t("noAutoRenew")}</p>
            </section>
        </main>
    );
}
