"use client";

import { useCallback, useState } from "react";
import { useTranslations } from "next-intl";
import { PAGE_ACTION_CLS, PAGE_PRIMARY_ACTION_CLS } from "@/components/pageHeader";
import { apiRequest } from "@/lib/features/apiRequest";
import { useClientQuery } from "@/lib/utils/clientQuery";
import { billingPanel, useBillingFormat } from "./BillingMembers";

type RefundRequest = {
    orderId: string;
    accountId: string;
    transactionId: string;
    amount: number;
    refundAmount: number;
    paidAt: string;
    requestedAt: string;
};
type RefundPage = { refunds: RefundRequest[]; nextOffset: number | null };

export default function PayAppRefundRequests({ onComplete }: { onComplete: () => void }) {
    const t = useTranslations("admin.billing.payapp");
    const { date: billingDate, amount: formatBillingAmount } = useBillingFormat();
    const [offsets, setOffsets] = useState([0]);
    const [revision, setRevision] = useState(0);
    const [confirmingId, setConfirmingId] = useState<string | null>(null);
    const [completing, setCompleting] = useState(false);
    const [completeError, setCompleteError] = useState("");
    const offset = offsets[offsets.length - 1];
    const load = useCallback((signal: AbortSignal) => apiRequest("/billing/admin/payapp-refunds", {
        method: "POST", body: { offset }, signal,
    }), [offset]);
    const { result } = useClientQuery(load, revision);
    const response = result?.data;
    const page: RefundPage | undefined = response?.success ? response.data : undefined;
    const nextOffset = page?.nextOffset;

    async function complete(orderId: string) {
        setCompleting(true);
        setCompleteError("");
        const result = await apiRequest("/billing/admin/payapp-refunds/complete", { method: "POST", body: { orderId } });
        if (!result.success) setCompleteError(result.error ?? t("completeFailed"));
        setCompleting(false);
        setConfirmingId(null);
        setRevision(value => value + 1);
        onComplete();
    }

    return (
        <section aria-labelledby="payapp-refunds" className={billingPanel}>
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <h2 id="payapp-refunds" className="font-semibold">{t("title")}</h2>
                <button type="button" className={PAGE_ACTION_CLS} disabled={!result} onClick={() => {
                    setOffsets([0]);
                    setRevision(value => value + 1);
                }}>{t("refresh")}</button>
            </div>
            {!result && <p role="status" className="px-4 pb-4 text-sm">{t("loading")}</p>}
            {response?.success === false && <p role="alert" className="px-4 pb-4 text-sm">{response.error}</p>}
            {completeError && <p role="alert" className="px-4 pb-3 text-sm text-red-700 dark:text-red-300">{completeError}</p>}
            {page && (page.refunds.length > 0 ? (
                <div className="overflow-x-auto border-t border-neutral-200 dark:border-border-subtle-dark">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-surface-canvas dark:bg-surface-dark-hover">
                            <tr>
                                {[t("colTransaction"), t("colRefund"), t("colDates"), ""].map(label =>
                                    <th key={label} scope="col" className="px-4 py-3 text-xs font-semibold whitespace-nowrap">{label || <span className="sr-only">{t("action")}</span>}</th>
                                )}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-200 dark:divide-border-subtle-dark">
                            {page.refunds.map(refund => (
                                <tr key={refund.orderId}>
                                    <td className="px-4 py-2 align-top [overflow-wrap:anywhere]">
                                        <span className="block font-semibold">{refund.transactionId}</span>
                                        <span className="block text-xs text-neutral-700 dark:text-neutral-300">{t("account", { id: refund.accountId })}</span>
                                    </td>
                                    <td className="px-4 py-2 align-top tabular-nums">
                                        <span className="block font-semibold">{formatBillingAmount({ amount: refund.refundAmount, currency: "krw" })}</span>
                                        {refund.refundAmount < refund.amount && <span className="block text-xs text-neutral-700 dark:text-neutral-300">{t("partial", { amount: formatBillingAmount({ amount: refund.amount, currency: "krw" }) })}</span>}
                                    </td>
                                    <td className="px-4 py-2 align-top whitespace-nowrap tabular-nums">
                                        <time className="block" dateTime={refund.paidAt}>{billingDate.format(new Date(refund.paidAt))}</time>
                                        <time className="block text-xs text-neutral-700 dark:text-neutral-300" dateTime={refund.requestedAt}>{t("requested", { date: billingDate.format(new Date(refund.requestedAt)) })}</time>
                                    </td>
                                    <td className="px-4 py-2 align-top text-right">
                                        {confirmingId === refund.orderId ? (
                                            <div className="ml-auto max-w-64 space-y-2 text-left break-keep">
                                                <p>{t("confirm")}</p>
                                                <div className="flex flex-wrap justify-end gap-2">
                                                    <button type="button" className={PAGE_ACTION_CLS} disabled={completing} onClick={() => setConfirmingId(null)}>{t("back")}</button>
                                                    <button type="button" className={PAGE_PRIMARY_ACTION_CLS} disabled={completing} onClick={() => complete(refund.orderId)}>{t("markDone")}</button>
                                                </div>
                                            </div>
                                        ) : (
                                            <button type="button" className={`${PAGE_ACTION_CLS} whitespace-nowrap`} onClick={() => { setCompleteError(""); setConfirmingId(refund.orderId); }}>{t("done")}</button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : <p className="px-4 pb-4 text-sm">{t("none")}</p>)}
            {(offsets.length > 1 || nextOffset != null) && (
                <div className="flex gap-2 px-4 py-3">
                    <button type="button" className={PAGE_ACTION_CLS} disabled={offsets.length === 1 || !result}
                        onClick={() => setOffsets(offsets.slice(0, -1))}>{t("prev")}</button>
                    <button type="button" className={PAGE_ACTION_CLS} disabled={nextOffset == null}
                        onClick={() => nextOffset != null && setOffsets([...offsets, nextOffset])}>{t("next")}</button>
                </div>
            )}
            <details className="border-t border-neutral-200 px-4 py-2 text-sm dark:border-border-subtle-dark">
                <summary className="flex min-h-11 cursor-pointer items-center text-neutral-700 dark:text-neutral-300">{t("howTo")}</summary>
                <p className="mb-2 text-neutral-700 dark:text-neutral-300">
                    {t("howToBody")}
                </p>
            </details>
        </section>
    );
}
