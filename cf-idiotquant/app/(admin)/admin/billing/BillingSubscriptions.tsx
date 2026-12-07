"use client";

import { useMemo, useState } from "react";
import { PAGE_ACTION_CLS, PAGE_PRIMARY_ACTION_CLS } from "@/components/pageHeader";
import { useClientQuery } from "@/lib/utils/clientQuery";
import { apiRequest } from "@/lib/features/apiRequest";
import { cancellationLabel, type Cancellation, type CancellationStatus } from "@/lib/utils/billingCancellation";
import { billingDate } from "@/lib/utils/billingFormat";
import { billingPanel as panel, billingStatusLabels, billingStatusTone, StatusBadge } from "./BillingMembers";

type Decision = Exclude<CancellationStatus, "pending">;
type Filter = "subscriptions" | "all" | CancellationStatus;
type Subscription = {
    accountId: string;
    email: string | null;
    sessionId: string;
    recipients: string[];
    paidAt: string;
    expiresAt: string;
    status: "active" | "expired" | "canceled";
    cancellation: (Cancellation & { resolvedBy: string | null }) | null;
};
type SubscriptionPage = { subscriptions: Subscription[]; nextOffset: number | null };

const cell = "px-4 py-2 align-top";
const muted = "text-xs text-neutral-700 dark:text-neutral-300";
const input = "min-h-11 rounded-[var(--radius-control)] border border-neutral-400 bg-transparent px-3 text-base focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-ink dark:border-border-subtle-dark dark:bg-surface-dark-card";

function Time({ value }: { value: string }) {
    return <time dateTime={value} className="tabular-nums">{billingDate.format(new Date(value))}</time>;
}

export default function BillingSubscriptions({ accountId, onDecision }: { accountId: string | null; onDecision: () => void }) {
    const [filter, setFilter] = useState<Filter>("pending");
    const [pageOffsets, setPageOffsets] = useState([0]);
    const [refresh, setRefresh] = useState(0);
    const [confirmation, setConfirmation] = useState<{ sessionId: string; decision: Decision } | null>(null);
    const [saving, setSaving] = useState(false);
    const [notice, setNotice] = useState("");
    const [actionError, setActionError] = useState("");
    const offset = pageOffsets[pageOffsets.length - 1];

    const load = useMemo(() => () => apiRequest("/billing/admin/subscriptions", {
        method: "POST",
        body: { offset, accountId, requestStatus: filter === "subscriptions" ? null : filter },
    }), [offset, accountId, filter]);
    const { result } = useClientQuery(load, refresh);
    const response = result?.data;
    const page: SubscriptionPage | null = response?.success ? response.data : null;
    const error = response?.success === false ? response.error : "";
    const loading = !result;

    function refreshList() {
        setRefresh(value => value + 1);
    }

    async function decide() {
        if (!confirmation || saving) return;
        setSaving(true);
        setActionError("");
        setNotice("");
        const result = await apiRequest("/billing/admin/cancellation", {
            method: "POST", body: confirmation,
        });
        setSaving(false);
        if (result.success || result.status === 409) {
            setConfirmation(null);
            setPageOffsets([0]);
            refreshList();
        }
        if (result.success) {
            onDecision();
            setNotice(confirmation.decision === "approved" ? "취소 요청을 승인했습니다." : "취소 요청을 반려했습니다.");
        } else {
            setActionError(result.error);
        }
    }

    return (
        <>
            <section aria-labelledby="subscription-list" className={panel}>
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                    <div className="min-w-0">
                        <h2 id="subscription-list" className="font-semibold">이용권과 취소 요청</h2>
                        {accountId && <p className="text-sm [overflow-wrap:anywhere]">계정 ID {accountId}</p>}
                    </div>
                    <label className="flex flex-wrap items-center gap-2 text-sm">
                        목록 보기
                        <select value={filter} disabled={saving} className={input} onChange={event => {
                            setConfirmation(null);
                            setActionError("");
                            setNotice("");
                            setPageOffsets([0]);
                            setFilter(event.target.value as Filter);
                        }}>
                            <option value="subscriptions">전체 이용권</option>
                            <option value="pending">대기 중인 취소 요청</option>
                            <option value="all">모든 취소 요청</option>
                            <option value="approved">승인된 취소 요청</option>
                            <option value="rejected">반려된 취소 요청</option>
                        </select>
                    </label>
                </div>
                {notice && <p role="status" className="px-4 pb-3 text-sm">{notice}</p>}
                {actionError && <p role="alert" className="px-4 pb-3 text-sm text-red-700 dark:text-red-300">{actionError}</p>}
                {loading ? <p role="status" className="px-4 pb-4 text-sm">목록을 불러오는 중입니다.</p> : error ? (
                    <div className="flex flex-wrap items-center gap-3 px-4 pb-4">
                        <p role="alert" className="text-sm">{error}</p>
                        <button type="button" className={PAGE_ACTION_CLS} onClick={refreshList}>다시 불러오기</button>
                    </div>
                ) : page?.subscriptions.length ? (
                    <div className="overflow-x-auto border-t border-neutral-200 dark:border-border-subtle-dark">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-surface-canvas dark:bg-surface-dark-hover">
                                <tr>
                                    {["회원", "알림 수신 이메일", "이용권", "취소 요청", ""].map(label =>
                                        <th key={label} scope="col" className="px-4 py-3 text-xs font-semibold whitespace-nowrap">{label || <span className="sr-only">처리</span>}</th>
                                    )}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-neutral-200 dark:divide-border-subtle-dark">
                                {page.subscriptions.map(row => (
                                    <tr key={row.sessionId}>
                                        <td className={`${cell} min-w-48 [overflow-wrap:anywhere]`}>
                                            <span className="block font-semibold">{row.email ?? "로그인 이메일 없음"}</span>
                                            <span className={`block ${muted}`}>ID {row.accountId}</span>
                                        </td>
                                        <td className={cell}>{row.recipients[0] ?? "등록 주소 없음"}</td>
                                        <td className={`${cell} whitespace-nowrap`}>
                                            <StatusBadge tone={billingStatusTone(row.status)}>{billingStatusLabels[row.status]}</StatusBadge>
                                            <span className={`block ${muted}`}>결제 <Time value={row.paidAt} /></span>
                                            <span className={`block ${muted}`}>{row.status === "canceled" ? "기존 만료" : "만료"} <Time value={row.expiresAt} /></span>
                                        </td>
                                        <td className={`${cell} min-w-56`}>
                                            {row.cancellation ? <>
                                                <span className="flex flex-wrap items-center gap-x-1.5">
                                                    <StatusBadge tone={billingStatusTone(row.cancellation.status)}>{cancellationLabel[row.cancellation.status]}</StatusBadge>
                                                    <span className={muted}>접수 <Time value={row.cancellation.requestedAt} /></span>
                                                </span>
                                                {row.cancellation.reason && <p className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{row.cancellation.reason}</p>}
                                                {row.cancellation.resolvedAt && <p className={`${muted} [overflow-wrap:anywhere]`}>처리 <Time value={row.cancellation.resolvedAt} /> · 관리자 ID {row.cancellation.resolvedBy}</p>}
                                            </> : <span className={muted}>—</span>}
                                        </td>
                                        <td className={`${cell} text-right`}>
                                            {row.cancellation?.status === "pending" && (
                                                confirmation?.sessionId === row.sessionId ? (
                                                    <div className="ml-auto max-w-64 space-y-2 text-left break-keep">
                                                        <p>{confirmation.decision === "approved"
                                                            ? "승인하면 이용권과 알림 발송이 종료됩니다. 환불은 해당 결제 서비스에서 별도로 처리합니다."
                                                            : "이 취소 요청을 반려합니다."}</p>
                                                        <div className="flex flex-wrap justify-end gap-2">
                                                            <button type="button" className={PAGE_ACTION_CLS} disabled={saving} onClick={() => setConfirmation(null)}>돌아가기</button>
                                                            <button type="button" className={PAGE_PRIMARY_ACTION_CLS} disabled={saving} onClick={() => void decide()}>{saving ? "처리 중" : `${cancellationLabel[confirmation.decision]} 확정`}</button>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div className="flex justify-end gap-2">
                                                        <button type="button" className={PAGE_ACTION_CLS} disabled={saving} onClick={() => setConfirmation({ sessionId: row.sessionId, decision: "approved" })}>승인</button>
                                                        <button type="button" className={PAGE_ACTION_CLS} disabled={saving} onClick={() => setConfirmation({ sessionId: row.sessionId, decision: "rejected" })}>반려</button>
                                                    </div>
                                                )
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <p className="px-4 pb-4 text-sm">{filter === "subscriptions" ? "결제가 확인된 이용권이 없습니다." : "선택한 상태의 취소 요청이 없습니다."}</p>
                )}
                {!loading && !error && (pageOffsets.length > 1 || page?.nextOffset != null) && (
                    <div className="flex flex-wrap gap-2 px-4 py-3">
                        <button type="button" className={PAGE_ACTION_CLS} disabled={saving || pageOffsets.length === 1} onClick={() => {
                            setConfirmation(null);
                            setPageOffsets(pageOffsets.slice(0, -1));
                        }}>이전 페이지</button>
                        <button type="button" className={PAGE_ACTION_CLS} disabled={saving || page?.nextOffset == null} onClick={() => {
                            if (page?.nextOffset == null) return;
                            setConfirmation(null);
                            setPageOffsets([...pageOffsets, page.nextOffset]);
                        }}>다음 페이지</button>
                    </div>
                )}
                <details className="border-t border-neutral-200 px-4 py-2 text-sm dark:border-border-subtle-dark">
                    <summary className="flex min-h-11 cursor-pointer items-center text-neutral-700 dark:text-neutral-300">서비스 흐름 보기</summary>
                    <ol className="mb-2 list-decimal space-y-1 pl-5 text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">
                    <li>사용자가 수신 이메일을 등록하고 Paddle에서 월 구독을 결제합니다.</li>
                    <li>결제가 확인되면 이용권이 활성화됩니다. 지정된 테스트 계정은 매일 오전 9시(KST) 발송 작업에서 새 목표가 현황을 받습니다.</li>
                    <li>Paddle 구독은 매월 갱신되며 사용자가 Paddle에서 해지합니다. 이전 30일 이용권의 취소 요청은 관리자가 처리합니다.</li>
                </ol>
                </details>
            </section>
        </>
    );
}
