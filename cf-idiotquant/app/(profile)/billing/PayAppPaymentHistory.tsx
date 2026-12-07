"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { apiRequest } from "@/lib/features/apiRequest";
import { billingDate, formatBillingAmount } from "@/lib/utils/billingFormat";
import { passPlans, type PassPlan } from "./PassPlanPricing";

export type Payment = { stripe_session_id: string; paid_at: string; amount: number; currency: string };
export type PayAppPayment = {
    orderId: string;
    plan: PassPlan;
    paidAt: string;
    amount: number;
    refundStatus: "eligible" | "expired" | "pending" | "refunded";
};

const refundLabels = { expired: "환불 기간 종료", pending: "환불 처리 중", refunded: "환불 완료" };
const won = new Intl.NumberFormat("ko-KR");

function focusConfirmation(heading: HTMLHeadingElement | null) {
    heading?.focus();
}

export default function PayAppPaymentHistory({ payments, payappPayments, loading, onRefresh, onRefund, currentId }: {
    payments: Payment[];
    payappPayments: PayAppPayment[];
    loading: boolean;
    onRefresh: () => void;
    onRefund: (orderId: string, status: "pending" | "refunded") => void;
    /** 지금 이용 중인 이용권의 결제. 그 줄에 "이용 중" 을 붙인다. */
    currentId?: string;
}) {
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [announcement, setAnnouncement] = useState("");
    const inFlight = useRef(false);
    const heading = useRef<HTMLHeadingElement>(null);
    const selected = payappPayments.find(payment => payment.orderId === selectedId && payment.refundStatus === "eligible");
    const payappIds = new Set(payappPayments.map(payment => payment.orderId));
    const rows = [
        ...payappPayments.map(payment => ({ id: payment.orderId, date: payment.paidAt, payment })),
        ...payments.filter(payment => !payappIds.has(payment.stripe_session_id)).map(payment => ({
            id: payment.stripe_session_id, date: payment.paid_at, payment,
        })),
    ].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));

    async function requestRefund() {
        if (!selected || inFlight.current) return;
        inFlight.current = true;
        setSubmitting(true);
        setError("");
        const result = await apiRequest("/billing/payapp/refund", { method: "POST", body: { orderId: selected.orderId } });
        const status = result.data?.status;
        if (result.success && (status === "pending" || status === "refunded")) {
            onRefund(selected.orderId, status);
            setAnnouncement(status === "refunded" ? "환불이 완료되었습니다." : "환불 요청을 접수했습니다.");
        } else {
            setError(result.error ?? "환불 요청을 확인하지 못했습니다. 결제 내역을 확인해 주세요.");
        }
        setSelectedId(null);
        setSubmitting(false);
        inFlight.current = false;
        heading.current?.focus();
        onRefresh();
    }

    function closeConfirmation() {
        setSelectedId(null);
        heading.current?.focus();
    }

    const pending = payappPayments.some(payment => payment.refundStatus === "pending");
    return (
        <section aria-labelledby="billing-history">
            <h2 id="billing-history" tabIndex={-1} ref={heading} className="text-lg font-semibold">결제 내역</h2>
            {rows.length ? (
                <ul className="mt-2 divide-y divide-neutral-300 border-y border-neutral-300 dark:divide-border-subtle-dark dark:border-border-subtle-dark">
                    {rows.map(({ id, date, payment }) => {
                        const current = id === currentId && <span className="ml-2 rounded-full border border-[var(--service-accent-ink)] bg-[var(--service-accent)] px-2 text-xs font-semibold leading-5 text-[var(--service-accent-ink)]">이용 중</span>;
                        if (!("refundStatus" in payment)) return (
                            <li key={id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 text-sm">
                                <span><time dateTime={date}>{billingDate.format(new Date(date))}</time>{current}</span>
                                <span className="font-semibold tabular-nums">{formatBillingAmount(payment)}</span>
                            </li>
                        );
                        const amount = `${won.format(payment.amount)}원`;
                        const plan = `${passPlans[payment.plan].months}개월 이용권`;
                        const confirming = selected?.orderId === id;
                        return (
                            <li key={id} className="py-3 text-sm">
                                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                                    <div>
                                        <p className="font-semibold">{plan}{current}</p>
                                        <time dateTime={date} className="block text-neutral-600 dark:text-neutral-300">{billingDate.format(new Date(date))}</time>
                                    </div>
                                    <div className="flex flex-wrap items-center justify-end gap-x-2 text-right">
                                        <div>
                                            <p className="font-semibold tabular-nums">{amount}</p>
                                            {payment.refundStatus !== "eligible" && <p className="text-neutral-600 dark:text-neutral-300">{refundLabels[payment.refundStatus]}</p>}
                                        </div>
                                        {payment.refundStatus === "eligible" && !confirming && (
                                            <button type="button" className="service-button min-h-11 px-3 font-semibold"
                                                aria-label={`${billingDate.format(new Date(date))} ${plan} 환불 요청`} disabled={loading || submitting}
                                                onClick={() => { setError(""); setAnnouncement(""); setSelectedId(id); }}>환불 요청</button>
                                        )}
                                    </div>
                                </div>
                                {confirming && (
                                    <div role="group" aria-labelledby="refund-confirm-title" className="mt-3 rounded-lg border border-neutral-300 bg-surface-card p-3 dark:border-border-subtle-dark dark:bg-surface-dark-card">
                                        <h3 id="refund-confirm-title" tabIndex={-1} ref={focusConfirmation} className="text-base font-semibold">{amount}을 환불할까요?</h3>
                                        <p className="mt-2 break-keep leading-relaxed text-neutral-600 dark:text-neutral-300">
                                            결제에 사용한 수단으로 전액 환불합니다. 환불이 완료되면 이 이용권은 종료되고, 이후 구매한 이용권의 이용 기간은 앞당겨집니다.
                                        </p>
                                        <div className="mt-3 flex flex-wrap justify-end gap-2">
                                            <button type="button" className="service-button min-h-11 px-3 font-semibold" disabled={submitting} onClick={closeConfirmation}>돌아가기</button>
                                            <button type="button" className="service-button min-h-11 bg-brand px-3 font-semibold text-brand-on hover:bg-brand-hover" disabled={submitting || loading} onClick={requestRefund}>
                                                {submitting ? "환불 요청 중" : "환불 요청하기"}
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </li>
                        );
                    })}
                </ul>
            ) : <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-300">확인된 결제가 없습니다.</p>}
            <p className="mt-3 text-sm text-neutral-600 dark:text-neutral-300">
                결제 후 14일 이내에 전액 환불을 요청할 수 있습니다. <Link href="/refund" className="font-medium text-brand-ink underline underline-offset-4">환불정책</Link>
            </p>
            {announcement && <p role="status" className="mt-2 text-sm font-semibold">{announcement}</p>}
            {error && <p role="alert" className="mt-2 text-sm">{error}</p>}
            {pending && (
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-neutral-300 bg-surface-card px-3 py-2 text-sm dark:border-border-subtle-dark dark:bg-surface-dark-card">
                    <p className="break-keep">정산이 끝난 결제는 환불 완료까지 시간이 더 걸릴 수 있습니다.</p>
                    <button type="button" className="service-button min-h-11 px-3 font-semibold" onClick={onRefresh} disabled={loading || submitting}>환불 상태 새로고침</button>
                </div>
            )}
        </section>
    );
}
