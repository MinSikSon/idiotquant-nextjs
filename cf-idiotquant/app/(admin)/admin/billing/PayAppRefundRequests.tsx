"use client";

import { useCallback, useState } from "react";
import { PAGE_ACTION_CLS, PAGE_PRIMARY_ACTION_CLS } from "@/components/pageHeader";
import { apiRequest } from "@/lib/features/apiRequest";
import { billingDate, formatBillingAmount } from "@/lib/utils/billingFormat";
import { useClientQuery } from "@/lib/utils/clientQuery";
import { billingPanel } from "./BillingMembers";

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

export default function PayAppRefundRequests() {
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
        if (!result.success) setCompleteError(result.error ?? "완료로 표시하지 못했습니다.");
        setCompleting(false);
        setConfirmingId(null);
        setRevision(value => value + 1);
    }

    return (
        <section aria-labelledby="payapp-refunds" className={billingPanel}>
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <h2 id="payapp-refunds" className="font-semibold">PayApp 환불 요청</h2>
                <button type="button" className={PAGE_ACTION_CLS} disabled={!result} onClick={() => {
                    setOffsets([0]);
                    setRevision(value => value + 1);
                }}>새로고침</button>
            </div>
            {!result && <p role="status" className="px-4 pb-4 text-sm">환불 요청을 불러오는 중입니다.</p>}
            {response?.success === false && <p role="alert" className="px-4 pb-4 text-sm">{response.error}</p>}
            {completeError && <p role="alert" className="px-4 pb-3 text-sm text-red-700 dark:text-red-300">{completeError}</p>}
            {page && (page.refunds.length > 0 ? (
                <div className="overflow-x-auto border-t border-neutral-200 dark:border-border-subtle-dark">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-surface-canvas dark:bg-surface-dark-hover">
                            <tr>
                                {["PayApp 결제 번호 · 계정", "취소 금액", "결제 / 요청", ""].map(label =>
                                    <th key={label} scope="col" className="px-4 py-3 text-xs font-semibold whitespace-nowrap">{label || <span className="sr-only">처리</span>}</th>
                                )}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-200 dark:divide-border-subtle-dark">
                            {page.refunds.map(refund => (
                                <tr key={refund.orderId}>
                                    <td className="px-4 py-2 align-top [overflow-wrap:anywhere]">
                                        <span className="block font-semibold">{refund.transactionId}</span>
                                        <span className="block text-xs text-neutral-700 dark:text-neutral-300">계정 {refund.accountId}</span>
                                    </td>
                                    <td className="px-4 py-2 align-top tabular-nums">
                                        <span className="block font-semibold">{formatBillingAmount({ amount: refund.refundAmount, currency: "krw" })}</span>
                                        {refund.refundAmount < refund.amount && <span className="block text-xs text-neutral-700 dark:text-neutral-300">결제 {formatBillingAmount({ amount: refund.amount, currency: "krw" })} 중 부분 취소</span>}
                                    </td>
                                    <td className="px-4 py-2 align-top whitespace-nowrap tabular-nums">
                                        <time className="block" dateTime={refund.paidAt}>{billingDate.format(new Date(refund.paidAt))}</time>
                                        <time className="block text-xs text-neutral-700 dark:text-neutral-300" dateTime={refund.requestedAt}>요청 {billingDate.format(new Date(refund.requestedAt))}</time>
                                    </td>
                                    <td className="px-4 py-2 align-top text-right">
                                        {confirmingId === refund.orderId ? (
                                            <div className="ml-auto max-w-64 space-y-2 text-left break-keep">
                                                <p>PayApp에서 취소를 마쳤나요? 고객의 이용권이 바로 끝납니다.</p>
                                                <div className="flex flex-wrap justify-end gap-2">
                                                    <button type="button" className={PAGE_ACTION_CLS} disabled={completing} onClick={() => setConfirmingId(null)}>돌아가기</button>
                                                    <button type="button" className={PAGE_PRIMARY_ACTION_CLS} disabled={completing} onClick={() => complete(refund.orderId)}>완료로 표시</button>
                                                </div>
                                            </div>
                                        ) : (
                                            <button type="button" className={`${PAGE_ACTION_CLS} whitespace-nowrap`} onClick={() => { setCompleteError(""); setConfirmingId(refund.orderId); }}>처리 완료</button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : <p className="px-4 pb-4 text-sm">처리 중인 PayApp 환불 요청이 없습니다.</p>)}
            {(offsets.length > 1 || nextOffset != null) && (
                <div className="flex gap-2 px-4 py-3">
                    <button type="button" className={PAGE_ACTION_CLS} disabled={offsets.length === 1 || !result}
                        onClick={() => setOffsets(offsets.slice(0, -1))}>이전</button>
                    <button type="button" className={PAGE_ACTION_CLS} disabled={nextOffset == null}
                        onClick={() => nextOffset != null && setOffsets([...offsets, nextOffset])}>다음</button>
                </div>
            )}
            <details className="border-t border-neutral-200 px-4 py-2 text-sm dark:border-border-subtle-dark">
                <summary className="flex min-h-11 cursor-pointer items-center text-neutral-700 dark:text-neutral-300">처리 방법 보기</summary>
                <p className="mb-2 text-neutral-700 dark:text-neutral-300">
                    PayApp 판매자 화면에서 결제 번호로 취소 금액만큼 취소해 주세요. 정산된 결제는 PayApp의 반환 절차를 따릅니다.
                    전액 취소는 PayApp 통지로 완료되고, 부분 취소는 취소를 마친 뒤 완료로 표시해 주세요.
                </p>
            </details>
        </section>
    );
}
