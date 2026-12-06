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
    paidAt: string;
    requestedAt: string;
};
type RefundPage = { refunds: RefundRequest[]; nextOffset: number | null };

export default function PayAppRefundRequests() {
    const [offsets, setOffsets] = useState([0]);
    const [revision, setRevision] = useState(0);
    const offset = offsets[offsets.length - 1];
    const load = useCallback((signal: AbortSignal) => apiRequest("/billing/admin/payapp-refunds", {
        method: "POST", body: { offset }, signal,
    }), [offset]);
    const { result } = useClientQuery(load, revision);
    const response = result?.data;
    const page: RefundPage | undefined = response?.success ? response.data : undefined;
    const nextOffset = page?.nextOffset;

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
                PayApp 판매자 화면에서 결제 번호로 취소 상태를 확인해 주세요. 정산된 결제는 PayApp의 반환 절차를 따릅니다.
                전액 취소 통지가 도착하면 완료로 반영됩니다.
            </p>
            {!result && <p role="status" className="text-sm">환불 요청을 불러오는 중입니다.</p>}
            {response?.success === false && <p role="alert" className="text-sm">{response.error}</p>}
            {page && (page.refunds.length > 0 ? (
                <ul className="divide-y divide-neutral-300 border-y border-neutral-300 text-sm dark:divide-border-subtle-dark dark:border-border-subtle-dark">
                    {page.refunds.map(refund => (
                        <li key={refund.orderId} className="flex flex-wrap justify-between gap-x-6 gap-y-2 py-3">
                            <div>
                                <p className="font-semibold">PayApp 결제 번호 {refund.transactionId}</p>
                                <p>계정 {refund.accountId}</p>
                            </div>
                            <div>
                                <p className="font-semibold">{formatBillingAmount({ amount: refund.amount, currency: "krw" })}</p>
                                <p>결제 <time dateTime={refund.paidAt}>{billingDate.format(new Date(refund.paidAt))}</time></p>
                                <p>요청 <time dateTime={refund.requestedAt}>{billingDate.format(new Date(refund.requestedAt))}</time></p>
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
