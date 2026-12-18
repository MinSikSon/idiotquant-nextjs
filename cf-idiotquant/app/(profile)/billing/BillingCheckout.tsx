"use client";

import Link from "next/link";
import Script from "next/script";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useRef, useState, type FormEvent } from "react";
import { apiRequest } from "@/lib/features/apiRequest";
import { hasPaidResearchAccess, type ResearchPath } from "@/lib/researchAccess";
import type { Locale } from "@/i18n/locales";
import { amountFor, billingDateFor, researchKey } from "./localeFormat";

import type { Cancellation } from "@/lib/utils/billingCancellation";
import { useClientQuery } from "@/lib/utils/clientQuery";
import { PaddleCyclePicker, PaddlePlanPrice, type PaddleCycle, type PaddleOffers } from "./PaddlePlanPricing";

type Money = { amount: number; currency: string };
type PaddleSdk = {
    Initialized: boolean;
    Environment: { set(environment: "sandbox"): void };
    Initialize(options: {
        token: string;
        checkout: { settings: { displayMode: "overlay"; locale: "ko"; showAddDiscounts: false } };
        eventCallback(event: { name: string }): void;
    }): void;
    Checkout: {
        open(options: {
            transactionId: string;
            settings: { successUrl: string };
        }): void;
    };
};

const paddleSdk = () => (window as Window & { Paddle?: PaddleSdk }).Paddle;
const loadMailingSettings = (signal: AbortSignal) => apiRequest("/billing/mailing", { signal });

function waitForBillingRetry(signal: AbortSignal) {
    return new Promise<void>(resolve => {
        const finish = () => {
            clearTimeout(timer);
            signal.removeEventListener("abort", finish);
            resolve();
        };
        const timer = setTimeout(finish, 3000);
        signal.addEventListener("abort", finish, { once: true });
    });
}

type Payment = Money & { stripe_session_id: string; paid_at: string };
type BillingData = {
    offer: Money;
    payments: Payment[];
    returnStatus: "paid" | "pending" | "canceled" | null;
    paddle?: {
        clientToken: string;
        sandbox: boolean;
        subscriptionStatus: "active" | "trialing" | "past_due" | "paused" | null;
        pendingRecipient: string | null;
        pendingCycle?: PaddleCycle | null;
        offers?: PaddleOffers | null;
    };
    alerts?: {
        sessionId: string;
        status: "active" | "expired" | "canceled";
        expiresAt: string;
        provider?: "paddle";
        scheduledAction?: "cancel" | "pause" | null;
        scheduledEndAt?: string | null;
        deliveryEnabled?: boolean;
        recipients?: string[];
        cancellation: Cancellation | null;
    } | null;
};

export default function BillingCheckout({ adminSandbox = false, memberSandbox = false, paddleEnabled, returnedSessionId, canceled, failed, researchDestination, initialCycle = "monthly" }: {
    adminSandbox?: boolean;
    memberSandbox?: boolean;
    paddleEnabled: boolean;
    returnedSessionId: string | null;
    canceled: boolean;
    failed: boolean;
    researchDestination?: { path: ResearchPath; href: string };
    initialCycle?: PaddleCycle;
}) {
    const t = useTranslations("billing");
    const locale = useLocale() as Locale;
    const sandboxOnly = adminSandbox || memberSandbox;
    const billingEndpoint = adminSandbox ? "/billing/sandbox" : memberSandbox ? "/billing/test" : "/billing";
    const submitting = useRef(false);
    const [billing, setBilling] = useState<BillingData | null>(null);
    const [sdkReady, setSdkReady] = useState(false);
    const [loading, setLoading] = useState(true);
    const [refresh, setRefresh] = useState(0);
    const [redirecting, setRedirecting] = useState(false);
    const [openingPortal, setOpeningPortal] = useState(false);
    const [loadError, setLoadError] = useState("");
    const [checkoutError, setCheckoutError] = useState("");
    const [testRecipient, setTestRecipient] = useState("");
    const [cycle, setCycle] = useState(initialCycle);
    const paddleOffers = billing?.paddle?.offers;
    const pendingRecipient = billing?.paddle?.pendingRecipient;
    const selectedCycle = billing?.paddle?.pendingCycle ?? (paddleOffers ? cycle : "monthly");
    const unavailablePendingPlan = Boolean(paddleOffers && pendingRecipient && !billing.paddle?.pendingCycle);
    const [requestingCancellation, setRequestingCancellation] = useState(false);
    const [cancellationError, setCancellationError] = useState("");
    const [reason, setReason] = useState("");

    const paddleConfig = useRef<BillingData["paddle"]>();
    const initializePaddle = useCallback(() => {
        if (!paddleEnabled) return;
        const sdk = paddleSdk();
        const config = paddleConfig.current;
        if (!sdk || !config?.clientToken) return;
        if (!sdk.Initialized) {
            if (config.sandbox) sdk.Environment.set("sandbox");
            sdk.Initialize({
                token: config.clientToken,
                checkout: { settings: { displayMode: "overlay", locale: "ko", showAddDiscounts: false } },
                eventCallback: event => window.dispatchEvent(new CustomEvent("paddle-checkout", { detail: event.name })),
            });
        }
        setSdkReady(true);
    }, [paddleEnabled]);

    const loadBilling = useCallback(async (signal: AbortSignal) => {
        const query = returnedSessionId ? `?session_id=${encodeURIComponent(returnedSessionId)}` : "";
        for (let attempt = 0; attempt <= 10 && !signal.aborted; attempt++) {
            const result = await apiRequest(`${billingEndpoint}${query}`, { signal });
            if (signal.aborted) return;
            let shouldRetry: boolean;
            if (result.success) {
                if (sandboxOnly && result.data.paddle?.sandbox !== true) {
                    setLoadError(t("sandboxMismatch"));
                    setLoading(false);
                    return;
                }
                setLoadError("");
                setBilling(result.data);
                paddleConfig.current = result.data.paddle;
                initializePaddle();
                shouldRetry = result.data.returnStatus === "pending";
            } else {
                setLoadError(result.error);
                shouldRetry = Boolean(returnedSessionId);
            }
            setLoading(false);
            if (!shouldRetry || attempt === 10) return;
            await waitForBillingRetry(signal);
        }
    }, [sandboxOnly, billingEndpoint, initializePaddle, returnedSessionId, t]);
    useClientQuery(loadBilling, refresh);

    const needsMailingSettings = paddleEnabled && !adminSandbox && billing?.paddle && !pendingRecipient &&
        !billing.paddle.subscriptionStatus && billing.alerts?.status !== "active";
    const { result: mailingSettings, retry: retryMailingSettings } = useClientQuery(needsMailingSettings ? loadMailingSettings : null);
    const mailingResult = mailingSettings?.data;
    const savedAddress = mailingResult?.success ? mailingResult.data?.recipient : null;
    const savedRecipient = typeof savedAddress === "string" ? savedAddress.trim() : "";
    const checkoutRecipient = pendingRecipient ?? (adminSandbox ? testRecipient.trim() : savedRecipient);
    const mailingFailed = Boolean(mailingSettings && !mailingResult?.success);
    const mailingMessage = mailingFailed ? t("mailingLoadFailed") :
        mailingSettings ? t("mailingRegister") : t("mailingLoading");

    const bindPaddleEvents = useCallback((checkout: HTMLElement | null) => {
        if (!checkout) return;
        function handlePaddleEvent(event: Event) {
            const name = (event as CustomEvent<string>).detail;
            if (name !== "checkout.closed" && name !== "checkout.error") return;
            submitting.current = false;
            setRedirecting(false);
            if (name === "checkout.error") setCheckoutError(t("paddleOpenFailed"));
        }
        window.addEventListener("paddle-checkout", handlePaddleEvent);
        return () => window.removeEventListener("paddle-checkout", handlePaddleEvent);
    }, [t]);

    function reload() {
        setLoading(true);
        setLoadError("");
        setRefresh(count => count + 1);
    }

    async function openCheckout(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const sdk = paddleSdk();
        if (submitting.current || !sdk?.Initialized || unavailablePendingPlan || !checkoutRecipient) return;
        submitting.current = true;
        setRedirecting(true);
        setCheckoutError("");

        const result = await apiRequest(`${billingEndpoint}/checkout`, {
            method: "POST",
            body: {
                provider: "paddle",
                cycle: selectedCycle,
                recipients: [checkoutRecipient],
            },
        });
        const checkout = result.data;
        if (result.success && typeof checkout?.checkoutId === "string") {
            const success = new URL(adminSandbox ? "/admin/billing/paddle" : "/billing", window.location.origin);
            success.searchParams.set("session_id", checkout.checkoutId);
            if (!adminSandbox && researchDestination) success.searchParams.set("research", researchDestination.href);
            if (checkout.pending) {
                window.location.assign(success.href);
                return;
            }
            if (typeof checkout.transactionId === "string" && /^txn_[a-z0-9]{26}$/.test(checkout.transactionId)) {
                try {
                    sdk.Checkout.open({
                        transactionId: checkout.transactionId,
                        settings: { successUrl: success.href },
                    });
                    reload();
                    return;
                } catch {
                    setCheckoutError(t("paddleOpenFailed"));
                }
            }
        }
        setCheckoutError(current => current || result.error || t("checkoutStartFailed"));
        if (result.status === 409) reload();
        submitting.current = false;
        setRedirecting(false);
    }

    async function openPortal() {
        setOpeningPortal(true);
        setCheckoutError("");
        const result = await apiRequest(`${billingEndpoint}/portal`, { method: "POST", body: {} });
        if (result.success && typeof result.data?.url === "string") {
            window.location.assign(result.data.url);
        } else {
            setCheckoutError(result.error || t("portalOpenFailed"));
            setOpeningPortal(false);
        }
    }

    async function submitCancellation(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const sessionId = billing?.alerts?.sessionId;
        if (!sessionId || requestingCancellation) return;
        setRequestingCancellation(true);
        setCancellationError("");
        const result = await apiRequest("/billing/cancellation", {
            method: "POST", body: { sessionId, reason },
        });
        if (result.success) {
            setReason("");
            setBilling(current => current && current.alerts?.sessionId === sessionId ? {
                ...current,
                alerts: {
                    ...current.alerts,
                    status: result.data.status === "approved" ? "canceled" : current.alerts.status,
                    cancellation: result.data,
                },
            } : current);
        } else {
            setCancellationError(result.error);
        }
        setRequestingCancellation(false);
    }

    const pending = billing?.returnStatus === "pending";
    const subscriptionStatus = billing?.paddle?.subscriptionStatus;
    const scheduledEndAt = billing?.alerts?.scheduledEndAt;
    const status = billing?.returnStatus === "paid" ? t("status.paid")
        : pending ? t("status.pending")
        : billing?.returnStatus === "canceled" ? t("status.canceled")
        : returnedSessionId ? t("status.notFound")
        : canceled ? t("status.testCanceled")
        : failed ? t("status.authFailed") : "";

    return (
        <main ref={bindPaddleEvents} className="mx-auto w-full max-w-2xl space-y-6 px-4 py-6 text-neutral-900 dark:text-neutral-100 sm:px-6 sm:py-10">
            {paddleEnabled && <Script
                src="https://cdn.paddle.com/paddle/v2/paddle.js"
                onReady={initializePaddle}
                onError={() => setCheckoutError(t("paddleLoadFailed"))}
            />}
            <div>
                <Link href={adminSandbox ? "/admin/billing" : "/profile"} className="inline-flex min-h-11 items-center text-sm font-medium text-brand-ink hover:underline">
                    {adminSandbox ? t("adminBack") : t("myAccount")}
                </Link>
                <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{adminSandbox ? t("adminTitle") : memberSandbox ? t("title") : researchDestination ? t("researchTitle") : t("title")}</h1>
                {(sandboxOnly || billing?.paddle?.sandbox) && <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-300">{t("sandboxInfo")}</p>}
            </div>

            {loading && <p role="status" className="text-sm text-neutral-600 dark:text-neutral-300">{t("loading")}</p>}
            {loadError && (
                <div>
                    <p role="alert" className="text-sm">{loadError}</p>
                    <button type="button" onClick={reload} className="min-h-11 text-sm font-semibold text-brand-ink">{t("reload")}</button>
                </div>
            )}
            {billing && (
                <>
                    {!adminSandbox && researchDestination && !loading && !loadError && hasPaidResearchAccess({ success: true, data: billing }, memberSandbox) && <Link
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
                    <section aria-labelledby="billing-offer" className="rounded-lg border border-neutral-300 bg-surface-card p-4 dark:border-border-subtle-dark dark:bg-surface-dark-card sm:p-5">
                        <h2 id="billing-offer" className="text-lg font-semibold">{t("myPass")}</h2>
                        <p className="mt-2 text-sm font-semibold" role="status">
                            {subscriptionStatus === "past_due" ? t("offer.pastDue") : subscriptionStatus === "paused" ? t("offer.paused") : billing.alerts?.status === "active" ? (memberSandbox ? t("offer.activeTest") : t("offer.active")) : billing.alerts?.status === "expired" ? t("offer.expired") : billing.alerts?.status === "canceled" ? t("offer.canceled") : t("offer.none")}
                        </p>
                        {billing.alerts && <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-300">
                            {billing.alerts.status === "canceled" ? t("expiry.previous") : billing.alerts.provider === "paddle" && billing.alerts.status === "active" && !scheduledEndAt ? t("expiry.periodEnd") : t("expiry.expires")} <time dateTime={billing.alerts.expiresAt}>{billingDateFor(locale).format(new Date(billing.alerts.expiresAt))} (KST)</time>
                            {billing.alerts.status === "active" && (billing.alerts.deliveryEnabled ? t("testTarget") : t("testNoMail"))}
                        </p>}
                        {scheduledEndAt && billing.alerts?.status === "active" && <p className="mt-1 text-sm">
                            {billing.alerts.scheduledAction === "cancel" ? t("scheduledCancel") : t("scheduledPause")}
                        </p>}
                        {paddleEnabled && billing.paddle && !paddleOffers && !subscriptionStatus && billing.alerts?.status !== "active" && <p className="mt-2 text-lg font-semibold tabular-nums">
                            {memberSandbox && <span className="mr-2 text-sm font-normal">{t("testPrice")}</span>}{amountFor(locale, billing.offer)} <span className="text-sm font-normal">{t("perMonth")}</span>
                        </p>}
                        {billing.alerts?.status === "active" || subscriptionStatus ? (
                            billing.alerts?.recipients?.[0] && (
                                <div className="mt-4 text-sm">
                                    <p className="font-semibold">{t("alertEmail")}</p>
                                    <p className="mt-1 break-all text-neutral-600 dark:text-neutral-300">{billing.alerts.recipients[0]}</p>
                                </div>
                            )
                        ) : paddleEnabled && billing.paddle ? (
                            <form onSubmit={openCheckout} className="mt-4">
                                <fieldset disabled={redirecting || pending || loading} className="space-y-4">
                                    {paddleOffers && (
                                        <>
                                            {!pendingRecipient &&
                                                <PaddleCyclePicker cycle={selectedCycle} offers={paddleOffers} onChange={setCycle} />}
                                            {!unavailablePendingPlan &&
                                                <PaddlePlanPrice cycle={selectedCycle} offers={paddleOffers} />}
                                        </>
                                    )}
                                    {unavailablePendingPlan && <p role="status" className="text-sm">{t("planUnavailable")}</p>}
                                    {adminSandbox ? <label className="block text-sm font-semibold">
                                        {t("alertEmail")}
                                        <input type="email" name="recipient" value={pendingRecipient ?? testRecipient} required maxLength={254} autoComplete="email"
                                            readOnly={Boolean(pendingRecipient)}
                                            onChange={event => {
                                                setCheckoutError("");
                                                setTestRecipient(event.target.value);
                                            }}
                                            className="mt-1 block min-h-11 w-full rounded-md border border-neutral-400 bg-transparent px-3 text-base font-normal dark:border-border-subtle-dark" />
                                    </label> : (
                                        <div className="text-sm">
                                            <p className="font-semibold">{t("alertEmail")}</p>
                                            <p className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                                                <span className="break-all text-neutral-600 dark:text-neutral-300" aria-live="polite">
                                                    {checkoutRecipient || mailingMessage}
                                                </span>
                                                {!pendingRecipient && (mailingFailed ? (
                                                    <button type="button" onClick={retryMailingSettings} className="font-medium text-brand-ink underline underline-offset-4">{t("reload")}</button>
                                                ) : mailingSettings && (
                                                    <Link href="/screener?mailing=1" className="font-medium text-brand-ink underline underline-offset-4">{savedRecipient ? t("change") : t("registerEmail")}</Link>
                                                ))}
                                            </p>
                                        </div>
                                    )}
                                    <button type="submit" disabled={!sdkReady || unavailablePendingPlan || !checkoutRecipient} className="service-button mt-2 min-h-11 bg-brand px-4 text-sm font-semibold text-brand-on hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60">
                                        {redirecting ? t("start.redirecting") : pendingRecipient ? t("start.pendingOpen") : sandboxOnly ? t("start.test") : selectedCycle === "annual" ? t("start.annual") : t("start.monthly")}
                                    </button>
                                </fieldset>
                            </form>
                        ) : <p className="mt-2 text-sm">{t("notAccepting")}</p>}
                        {subscriptionStatus && <button type="button" onClick={openPortal} disabled={openingPortal}
                            className="service-button mt-3 min-h-11 px-4 text-sm font-semibold disabled:opacity-60">
                            {openingPortal ? t("portalOpening") : t("portalButton")}
                        </button>}
                        {checkoutError && <p role="alert" className="mt-2 text-sm">{checkoutError}</p>}
                        {billing.alerts?.cancellation ? (
                            <p role="status" className="mt-4 text-sm">
                                {t("cancelRequested", { status: t(`cancelStatus.${billing.alerts.cancellation.status}`) })}{" "}
                                <time dateTime={billing.alerts.cancellation.requestedAt}>{billingDateFor(locale).format(new Date(billing.alerts.cancellation.requestedAt))} (KST)</time>
                            </p>
                        ) : !sandboxOnly && billing.alerts?.status === "active" && billing.alerts.provider !== "paddle" && (
                            <details className="mt-3 border-t border-neutral-200 dark:border-border-subtle-dark">
                                <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">{t("cancelSummary")}</summary>
                                <form onSubmit={submitCancellation} className="space-y-2">
                                    <p className="text-sm">{t("cancelNote")}</p>
                                    <label className="block text-sm font-semibold">
                                        {t("cancelReason")}
                                        <textarea value={reason} onChange={event => setReason(event.target.value)} maxLength={500} rows={3}
                                            className="mt-1 block w-full rounded-md border border-neutral-400 bg-transparent p-2 text-base font-normal dark:border-border-subtle-dark" />
                                    </label>
                                    <button type="submit" disabled={requestingCancellation || loading} className="min-h-11 rounded-md border border-neutral-400 px-3 text-sm font-semibold hover:border-brand disabled:opacity-60 dark:border-border-subtle-dark">
                                        {requestingCancellation ? t("cancelSubmitting") : t("cancelSubmit")}
                                    </button>
                                    {cancellationError && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{cancellationError}</p>}
                                </form>
                            </details>
                        )}
                    </section>
                    <section aria-labelledby="billing-history">
                        <h2 id="billing-history" className="text-lg font-semibold">{t("history")}</h2>
                        {billing.payments.length ? (
                            <ul className="mt-2 divide-y divide-neutral-300 border-y border-neutral-300 dark:divide-border-subtle-dark dark:border-border-subtle-dark">
                                {billing.payments.map(payment => (
                                    <li key={payment.stripe_session_id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 text-sm">
                                        <time dateTime={payment.paid_at}>{billingDateFor(locale).format(new Date(payment.paid_at))}</time>
                                        <span className="font-semibold tabular-nums">{amountFor(locale, payment)}</span>
                                    </li>
                                ))}
                            </ul>
                        ) : <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-300">{t("noPayments")}</p>}
                    </section>
                </>
            )}
            {!adminSandbox && <section id="alert-benefits" aria-labelledby="alert-benefits-title" className="scroll-mt-16 rounded-lg border border-neutral-300 bg-surface-card p-4 dark:border-border-subtle-dark dark:bg-surface-dark-card sm:p-5">
                <h2 id="alert-benefits-title" className="text-lg font-semibold">{t("benefits")}</h2>
                <dl className="mt-3 space-y-2 break-keep text-sm leading-relaxed">
                    {(["/analyze"] as const).map(path => (
                        <div key={path}>
                            <dt className="inline font-semibold">{t(`research.${researchKey(path)}.title`)}</dt>{" "}
                            <dd className="inline text-neutral-600 dark:text-neutral-300">{t(`research.${researchKey(path)}.description`)}</dd>
                        </div>
                    ))}
                    <div>
                        <dt className="inline font-semibold">{t("pastFairValue")}</dt>{" "}
                        <dd className="inline text-neutral-600 dark:text-neutral-300">{t("pastFairValueDesc")}</dd>
                    </div>
                </dl>
                {!memberSandbox && <p className="mt-3 text-sm text-neutral-600 dark:text-neutral-300">{t("testOnlyMail")}</p>}
                <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-300">{t("autoRenew")}</p>
            </section>}
        </main>
    );
}
