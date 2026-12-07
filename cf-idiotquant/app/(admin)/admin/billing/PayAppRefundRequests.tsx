"use client";

import { useCallback, useState } from "react";
import { PAGE_ACTION_CLS } from "@/components/pageHeader";
import { apiRequest } from "@/lib/features/apiRequest";
import { billingDate, formatBillingAmount } from "@/lib/utils/billingFormat";
import { useClientQuery } from "@/lib/utils/clientQuery";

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
        <section aria-labelledby="payapp-refunds" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="payapp-refunds" className="text-lg font-semibold">PayApp 환불 요청</h2>
                <button type="button" className={PAGE_ACTION_CLS} disabled={!result} onClick={() => {
                    setOffsets([0]);
                    setRevision(value => value + 1);
                }}>새로고침</button>
            </div>
            <p className="text-sm text-neutral-700 dark:text-neutral-300">
                PayApp 판매자 화면에서 결제 번호로 취소 금액만큼 취소해 주세요. 정산된 결제는 PayApp의 반환 절차를 따릅니다.
                전액 취소는 PayApp 통지로 완료되고, 부분 취소는 취소를 마친 뒤 완료로 표시해 주세요.
            </p>
            {!result && <p role="status" className="text-sm">환불 요청을 불러오는 중입니다.</p>}
            {response?.success === false && <p role="alert" className="text-sm">{response.error}</p>}
            {completeError && <p role="alert" className="text-sm">{completeError}</p>}
            {page && (page.refunds.length > 0 ? (
                <ul className="divide-y divide-neutral-300 border-y border-neutral-300 text-sm dark:divide-border-subtle-dark dark:border-border-subtle-dark">
                    {page.refunds.map(refund => (
                        <li key={refund.orderId} className="flex flex-wrap justify-between gap-x-6 gap-y-2 py-3">
                            <div>
                                <p className="font-semibold">PayApp 결제 번호 {refund.transactionId}</p>
                                <p>계정 {refund.accountId}</p>
                            </div>
                            <div>
                                <p className="font-semibold">
                                    취소 {formatBillingAmount({ amount: refund.refundAmount, currency: "krw" })}
                                    {refund.refundAmount < refund.amount && ` (결제 ${formatBillingAmount({ amount: refund.amount, currency: "krw" })} 중 부분 취소)`}
                                </p>
                                <p>결제 <time dateTime={refund.paidAt}>{billingDate.format(new Date(refund.paidAt))}</time></p>
                                <p>요청 <time dateTime={refund.requestedAt}>{billingDate.format(new Date(refund.requestedAt))}</time></p>
                            </div>
                            <div className="flex w-full flex-wrap items-center justify-end gap-2">
                                {confirmingId === refund.orderId ? <>
                                    <span>PayApp에서 취소를 마쳤나요? 고객의 이용권이 바로 끝납니다.</span>
                                    <button type="button" className={PAGE_ACTION_CLS} disabled={completing} onClick={() => setConfirmingId(null)}>돌아가기</button>
                                    <button type="button" className={PAGE_ACTION_CLS} disabled={completing} onClick={() => complete(refund.orderId)}>완료로 표시</button>
                                </> : (
                                    <button type="button" className={PAGE_ACTION_CLS} onClick={() => { setCompleteError(""); setConfirmingId(refund.orderId); }}>처리 완료</button>
                                )}
                            </div>
                        </li>
                    ))}
                </ul>
            ) : <p className="text-sm">처리 중인 PayApp 환불 요청이 없습니다.</p>)}
            {(offsets.length > 1 || nextOffset != null) && (
                <div className="flex gap-2">
                    <button type="button" className={PAGE_ACTION_CLS} disabled={offsets.length === 1 || !result}
                        onClick={() => setOffsets(offsets.slice(0, -1))}>이전</button>
                    <button type="button" className={PAGE_ACTION_CLS} disabled={nextOffset == null}
                        onClick={() => nextOffset != null && setOffsets([...offsets, nextOffset])}>다음</button>
                </div>
            )}
        </section>
    );
}
