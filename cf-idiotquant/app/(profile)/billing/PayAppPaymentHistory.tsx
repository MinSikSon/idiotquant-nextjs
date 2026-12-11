"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { apiRequest } from "@/lib/features/apiRequest";
import type { Locale } from "@/i18n/locales";
import { amountFor, billingDateFor, dayDateFor, wonFor } from "./localeFormat";
import { passPlans, type PassPlan } from "./PassPlanPricing";

export type Payment = { stripe_session_id: string; paid_at: string; amount: number; currency: string };
type Period = { startsAt: string; endsAt: string };
// 워커가 계산한 지금 환불 금액. 남은 일수 금액을 돌려주고, 결제일 다음 날부터 7일째 되는 날이 지나면(prorated) 10%를 더 뺀다.
export type RefundOffer =
    | ({ status: "early" | "prorated"; amount: number; remainingValue: number; deduction: number; usedDays: number; totalDays: number } & Period)
    | { status: "none" }
    // reason "upgrade": 더 긴 이용권으로 바꿔 워커가 자동 환불한 이용권.
    | { status: "pending" | "refunded"; amount: number; reason?: "upgrade" };
export type RefundResult = Extract<RefundOffer, { status: "pending" | "refunded" }>;
export type PayAppPayment = {
    orderId: string;
    plan: PassPlan;
    paidAt: string;
    amount: number;
    /** 이용 기간. 결제 전에 취소된 결제는 null. */
    startsAt: string | null;
    endsAt: string | null;
    /** 이 결제로 바꾼 기존 이용권의 결제. */
    upgradeOf: string | null;
    refund: RefundOffer;
};

type Translate = ReturnType<typeof useTranslations<"billing">>;

function refundLabel(t: Translate, won: (amount: number) => string, payment: PayAppPayment, switchedTo?: PassPlan) {
    const { refund } = payment;
    if (refund.status === "none") return t("refund.none");
    if (refund.status !== "pending" && refund.status !== "refunded") return null;
    const state = refund.status === "pending" ? t("refund.pending") : t("refund.done");
    if (refund.reason === "upgrade") {
        return switchedTo
            ? t("refund.switchedTo", { months: passPlans[switchedTo].months, amount: won(refund.amount), state })
            : t("refund.switched", { amount: won(refund.amount), state });
    }
    return refund.amount < payment.amount ? t("refund.partial", { amount: won(refund.amount), state }) : state;
}

function focusConfirmation(heading: HTMLHeadingElement | null) {
    heading?.focus();
}

export default function PayAppPaymentHistory({ payments, payappPayments, loading, onRefresh, onRefund, currentId }: {
    payments: Payment[];
    payappPayments: PayAppPayment[];
    loading: boolean;
    onRefresh: () => void;
    onRefund: (orderId: string, refund: RefundResult) => void;
    /** 지금 이용 중인 이용권의 결제. 그 줄에 "이용 중" 을 붙인다. */
    currentId?: string;
}) {
    const t = useTranslations("billing");
    const locale = useLocale() as Locale;
    const won = (amount: number) => wonFor(locale, amount);
    const billingDate = billingDateFor(locale);
    const periodDate = dayDateFor(locale);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [acknowledged, setAcknowledged] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [announcement, setAnnouncement] = useState("");
    const inFlight = useRef(false);
    const heading = useRef<HTMLHeadingElement>(null);
    const selected = payappPayments.find(payment => payment.orderId === selectedId);
    const offer = selected?.refund.status === "early" || selected?.refund.status === "prorated" ? selected.refund : null;
    const payappIds = new Set(payappPayments.map(payment => payment.orderId));
    const rows = [
        ...payappPayments.map(payment => ({ id: payment.orderId, date: payment.paidAt, payment })),
        ...payments.filter(payment => !payappIds.has(payment.stripe_session_id)).map(payment => ({
            id: payment.stripe_session_id, date: payment.paid_at, payment,
        })),
    ].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));

    async function requestRefund() {
        if (!selected || !offer || inFlight.current) return;
        inFlight.current = true;
        setSubmitting(true);
        setError("");
        const result = await apiRequest("/billing/payapp/refund", { method: "POST", body: { orderId: selected.orderId, amount: offer.amount } });
        const refund = result.data;
        if (result.success && (refund?.status === "pending" || refund?.status === "refunded")) {
            onRefund(selected.orderId, refund);
            setAnnouncement(refund.status === "refunded" ? t("refund.announceDone", { amount: won(refund.amount) }) : t("refund.announceReceived"));
        } else {
            setError(result.error ?? t("refund.checkFailed"));
        }
        setSelectedId(null);
        setSubmitting(false);
        inFlight.current = false;
        heading.current?.focus();
        onRefresh();
    }

    function openConfirmation(id: string) {
        setError("");
        setAnnouncement("");
        setAcknowledged(false);
        setSelectedId(id);
    }

    function closeConfirmation() {
        setSelectedId(null);
        heading.current?.focus();
    }

    const pending = payappPayments.some(payment => payment.refund.status === "pending");
    return (
        <section aria-labelledby="billing-history">
            <h2 id="billing-history" tabIndex={-1} ref={heading} className="text-lg font-semibold">{t("history")}</h2>
            {rows.length ? (
                <ul className="mt-2 divide-y divide-neutral-300 border-y border-neutral-300 dark:divide-border-subtle-dark dark:border-border-subtle-dark">
                    {rows.map(({ id, date, payment }) => {
                        const current = id === currentId && <span className="ml-2 rounded-full border border-[var(--service-accent-ink)] bg-[var(--service-accent)] px-2 text-xs font-semibold leading-5 text-[var(--service-accent-ink)]">{t("currentBadge")}</span>;
                        if (!("refund" in payment)) return (
                            <li key={id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 text-sm">
                                <span><time dateTime={date}>{billingDate.format(new Date(date))}</time>{current}</span>
                                <span className="font-semibold tabular-nums">{amountFor(locale, payment)}</span>
                            </li>
                        );
                        const plan = t("planName", { months: passPlans[payment.plan].months });
                        const refundable = payment.refund.status === "early" || payment.refund.status === "prorated";
                        const confirming = offer && selected?.orderId === id;
                        const label = refundLabel(t, won, payment, payappPayments.find(other => other.upgradeOf === id)?.plan);
                        return (
                            <li key={id} className="py-3 text-sm">
                                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                                    <div>
                                        <p className="font-semibold">{plan}{current}</p>
                                        <time dateTime={date} className="block text-neutral-600 dark:text-neutral-300">{billingDate.format(new Date(date))}</time>
                                        {payment.startsAt && payment.endsAt && payment.refund.status !== "refunded" && <p className="text-neutral-600 dark:text-neutral-300">
                                            {t.rich("period", {
                                                start: periodDate.format(new Date(payment.startsAt)), end: periodDate.format(new Date(payment.endsAt)),
                                                startTag: chunks => <time dateTime={payment.startsAt!}>{chunks}</time>,
                                                endTag: chunks => <time dateTime={payment.endsAt!}>{chunks}</time>,
                                            })}
                                        </p>}
                                    </div>
                                    <div className="flex flex-wrap items-center justify-end gap-x-2 text-right">
                                        <div>
                                            <p className="font-semibold tabular-nums">{won(payment.amount)}</p>
                                            {label && <p className="text-neutral-600 dark:text-neutral-300">{label}</p>}
                                        </div>
                                        {refundable && !confirming && (
                                            <button type="button" className="service-button min-h-11 px-3 font-semibold"
                                                aria-label={t("refundAria", { date: billingDate.format(new Date(date)), plan, action: payment.refund.status === "early" ? t("refundRequest") : t("earlyTerminate") })}
                                                disabled={loading || submitting} onClick={() => openConfirmation(id)}>
                                                {payment.refund.status === "early" ? t("refundRequest") : t("earlyTerminate")}
                                            </button>
                                        )}
                                    </div>
                                </div>
                                {confirming && (
                                    <div role="group" aria-labelledby="refund-confirm-title" className="mt-3 rounded-lg border border-neutral-300 bg-surface-card p-3 dark:border-border-subtle-dark dark:bg-surface-dark-card sm:p-4">
                                        <h3 id="refund-confirm-title" tabIndex={-1} ref={focusConfirmation} className="text-base font-semibold">
                                            {offer.status === "early" ? t("confirmRefund", { amount: won(offer.amount) }) : t("confirmTerminate", { plan })}
                                        </h3>
                                        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                                            <dt className="text-neutral-600 dark:text-neutral-300">{t("usagePeriod")}</dt>
                                            <dd className="font-semibold">
                                                <time dateTime={offer.startsAt}>{periodDate.format(new Date(offer.startsAt))}</time> ~ <time dateTime={offer.endsAt}>{periodDate.format(new Date(offer.endsAt))}</time>
                                            </dd>
                                            <dt className="text-neutral-600 dark:text-neutral-300">{t("usedLabel")}</dt>
                                            <dd className="font-semibold tabular-nums">{t("usedDays", { used: offer.usedDays, total: offer.totalDays })}</dd>
                                        </dl>
                                        <dl className="mt-3 tabular-nums">
                                            <div className="flex justify-between gap-3 py-1">
                                                <dt>{t("remainingValue", { days: offer.totalDays - offer.usedDays })}</dt><dd>{won(offer.remainingValue)}</dd>
                                            </div>
                                            {offer.status === "early" ? (
                                                <div className="flex justify-between gap-3 py-1">
                                                    <dt>{t("feeLabel")}</dt><dd>{t("feeNone")}</dd>
                                                </div>
                                            ) : (
                                                <div className="flex justify-between gap-3 py-1">
                                                    <dt>{t("feeTen")}</dt><dd>−{won(offer.deduction)}</dd>
                                                </div>
                                            )}
                                            <div className="mt-1 flex justify-between gap-3 border-t border-neutral-300 pt-2 text-base font-semibold dark:border-border-subtle-dark">
                                                <dt>{t("refundAmount")}</dt><dd>{won(offer.amount)}</dd>
                                            </div>
                                        </dl>
                                        <div className="mt-3 rounded-lg bg-neutral-200/60 px-3 py-2 break-keep leading-relaxed dark:bg-white/5">
                                            <p className="font-semibold">{offer.status === "early" ? t("warnEarlyTitle") : t("warnTerminateTitle")}</p>
                                            <p>{offer.status === "early" ? t("warnEarlyBody") : t("warnTerminateBody")}</p>
                                        </div>
                                        <label className="mt-3 flex min-h-11 items-center gap-3">
                                            <input type="checkbox" checked={acknowledged} onChange={event => setAcknowledged(event.target.checked)}
                                                className="h-5 w-5 shrink-0 accent-brand" />
                                            <span>{t("acknowledge")}</span>
                                        </label>
                                        <div className="mt-2 flex flex-wrap justify-end gap-2">
                                            <button type="button" className="service-button min-h-11 px-3 font-semibold" disabled={submitting} onClick={closeConfirmation}>{t("goBack")}</button>
                                            <button type="button" className="service-button min-h-11 bg-brand px-3 font-semibold text-brand-on hover:bg-brand-hover disabled:opacity-50"
                                                disabled={!acknowledged || submitting || loading} onClick={requestRefund}>
                                                {submitting ? t("requesting") : offer.status === "early" ? t("doRefund", { amount: won(offer.amount) }) : t("refundAndTerminate", { amount: won(offer.amount) })}
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </li>
                        );
                    })}
                </ul>
            ) : <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-300">{t("noPayments")}</p>}
            <p className="mt-3 break-keep text-sm text-neutral-600 dark:text-neutral-300">
                {t.rich("refundPolicy", { link: chunks => <Link href="/refund" className="font-medium text-brand-ink underline underline-offset-4">{chunks}</Link> })}
            </p>
            {announcement && <p role="status" className="mt-2 text-sm font-semibold">{announcement}</p>}
            {error && <p role="alert" className="mt-2 text-sm">{error}</p>}
            {pending && (
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-neutral-300 bg-surface-card px-3 py-2 text-sm dark:border-border-subtle-dark dark:bg-surface-dark-card">
                    <p className="break-keep">{t("settleNote")}</p>
                    <button type="button" className="service-button min-h-11 px-3 font-semibold" onClick={onRefresh} disabled={loading || submitting}>{t("refreshRefund")}</button>
                </div>
            )}
        </section>
    );
}
