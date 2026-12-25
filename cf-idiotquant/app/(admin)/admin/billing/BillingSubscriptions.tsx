"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { PAGE_ACTION_CLS, PAGE_PRIMARY_ACTION_CLS } from "@/components/pageHeader";
import { useClientQuery } from "@/lib/utils/clientQuery";
import { apiRequest } from "@/lib/features/apiRequest";
import type { Cancellation, CancellationStatus } from "@/lib/utils/billingCancellation";
import { billingPanel as panel, billingStatusTone, StatusBadge, useBillingFormat, useBillingStatusLabels } from "./BillingMembers";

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
    const { date } = useBillingFormat();
    return <time dateTime={value} className="tabular-nums">{date.format(new Date(value))}</time>;
}

export default function BillingSubscriptions({ accountId, onDecision }: { accountId: string | null; onDecision: () => void }) {
    const t = useTranslations("admin.billing.subscriptions");
    const statusLabels = useBillingStatusLabels();
    const cancellationLabel = { pending: t("cancelPending"), approved: t("cancelApproved"), rejected: t("cancelRejected") } satisfies Record<CancellationStatus, string>;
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
            setNotice(confirmation.decision === "approved" ? t("approvedNotice") : t("rejectedNotice"));
        } else {
            setActionError(result.error);
        }
    }

    return (
        <>
            <section aria-labelledby="subscription-list" className={panel}>
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                    <div className="min-w-0">
                        <h2 id="subscription-list" className="font-semibold">{t("title")}</h2>
                        {accountId && <p className="text-sm [overflow-wrap:anywhere]">{t("accountId", { id: accountId })}</p>}
                    </div>
                    <label className="flex flex-wrap items-center gap-2 text-sm">
                        {t("view")}
                        <select value={filter} disabled={saving} className={input} onChange={event => {
                            setConfirmation(null);
                            setActionError("");
                            setNotice("");
                            setPageOffsets([0]);
                            setFilter(event.target.value as Filter);
                        }}>
                            <option value="subscriptions">{t("allPasses")}</option>
                            <option value="pending">{t("pendingRequests")}</option>
                            <option value="all">{t("allRequests")}</option>
                            <option value="approved">{t("approvedRequests")}</option>
                            <option value="rejected">{t("rejectedRequests")}</option>
                        </select>
                    </label>
                </div>
                {notice && <p role="status" className="px-4 pb-3 text-sm">{notice}</p>}
                {actionError && <p role="alert" className="px-4 pb-3 text-sm text-red-700 dark:text-red-300">{actionError}</p>}
                {loading ? <p role="status" className="px-4 pb-4 text-sm">{t("loading")}</p> : error ? (
                    <div className="flex flex-wrap items-center gap-3 px-4 pb-4">
                        <p role="alert" className="text-sm">{error}</p>
                        <button type="button" className={PAGE_ACTION_CLS} onClick={refreshList}>{t("reload")}</button>
                    </div>
                ) : page?.subscriptions.length ? (
                    <div className="relative overflow-x-auto border-t border-neutral-200 dark:border-border-subtle-dark">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-surface-canvas dark:bg-surface-dark-hover">
                                <tr>
                                    {[t("colMember"), t("colRecipient"), t("colPass"), t("colRequest"), ""].map(label =>
                                        <th key={label} scope="col" className="px-4 py-3 text-xs font-semibold whitespace-nowrap">{label || <span className="sr-only">{t("action")}</span>}</th>
                                    )}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-neutral-200 dark:divide-border-subtle-dark">
                                {page.subscriptions.map(row => (
                                    <tr key={row.sessionId}>
                                        <td className={`${cell} min-w-48 [overflow-wrap:anywhere]`}>
                                            <span className="block font-semibold">{row.email ?? t("noEmail")}</span>
                                            <span className={`block ${muted}`}>ID {row.accountId}</span>
                                        </td>
                                        <td className={cell}>{row.recipients[0] ?? t("noAddress")}</td>
                                        <td className={`${cell} whitespace-nowrap`}>
                                            <StatusBadge tone={billingStatusTone(row.status)}>{statusLabels[row.status]}</StatusBadge>
                                            <span className={`block ${muted}`}>{t("paid")} <Time value={row.paidAt} /></span>
                                            <span className={`block ${muted}`}>{row.status === "canceled" ? t("prevExpiry") : t("expiry")} <Time value={row.expiresAt} /></span>
                                        </td>
                                        <td className={`${cell} min-w-56`}>
                                            {row.cancellation ? <>
                                                <span className="flex flex-wrap items-center gap-x-1.5">
                                                    <StatusBadge tone={billingStatusTone(row.cancellation.status)}>{cancellationLabel[row.cancellation.status]}</StatusBadge>
                                                    <span className={muted}>{t("received")} <Time value={row.cancellation.requestedAt} /></span>
                                                </span>
                                                {row.cancellation.reason && <p className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{row.cancellation.reason}</p>}
                                                {row.cancellation.resolvedAt && <p className={`${muted} [overflow-wrap:anywhere]`}>{t("processed")} <Time value={row.cancellation.resolvedAt} /> · {t("adminId", { id: row.cancellation.resolvedBy ?? "" })}</p>}
                                            </> : <span className={muted}>—</span>}
                                        </td>
                                        <td className={`${cell} text-right`}>
                                            {row.cancellation?.status === "pending" && (
                                                confirmation?.sessionId === row.sessionId ? (
                                                    <div className="ml-auto max-w-64 space-y-2 text-left break-keep">
                                                        <p>{confirmation.decision === "approved"
                                                            ? t("approveWarning")
                                                            : t("rejectWarning")}</p>
                                                        <div className="flex flex-wrap justify-end gap-2">
                                                            <button type="button" className={PAGE_ACTION_CLS} disabled={saving} onClick={() => setConfirmation(null)}>{t("back")}</button>
                                                            <button type="button" className={PAGE_PRIMARY_ACTION_CLS} disabled={saving} onClick={() => void decide()}>{saving ? t("processing") : t("confirmDecision", { decision: cancellationLabel[confirmation.decision] })}</button>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div className="flex justify-end gap-2">
                                                        <button type="button" className={PAGE_ACTION_CLS} disabled={saving} onClick={() => setConfirmation({ sessionId: row.sessionId, decision: "approved" })}>{t("approve")}</button>
                                                        <button type="button" className={PAGE_ACTION_CLS} disabled={saving} onClick={() => setConfirmation({ sessionId: row.sessionId, decision: "rejected" })}>{t("reject")}</button>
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
                    <p className="px-4 pb-4 text-sm">{filter === "subscriptions" ? t("noPasses") : t("noRequests")}</p>
                )}
                {!loading && !error && (pageOffsets.length > 1 || page?.nextOffset != null) && (
                    <div className="flex flex-wrap gap-2 px-4 py-3">
                        <button type="button" className={PAGE_ACTION_CLS} disabled={saving || pageOffsets.length === 1} onClick={() => {
                            setConfirmation(null);
                            setPageOffsets(pageOffsets.slice(0, -1));
                        }}>{t("prevPage")}</button>
                        <button type="button" className={PAGE_ACTION_CLS} disabled={saving || page?.nextOffset == null} onClick={() => {
                            if (page?.nextOffset == null) return;
                            setConfirmation(null);
                            setPageOffsets([...pageOffsets, page.nextOffset]);
                        }}>{t("nextPage")}</button>
                    </div>
                )}
                <details className="border-t border-neutral-200 px-4 py-2 text-sm dark:border-border-subtle-dark">
                    <summary className="flex min-h-11 cursor-pointer items-center text-neutral-700 dark:text-neutral-300">{t("flow")}</summary>
                    <ol className="mb-2 list-decimal space-y-1 pl-5 text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">
                    <li>{t("flow1")}</li>
                    <li>{t("flow2")}</li>
                    <li>{t("flow3")}</li>
                </ol>
                </details>
            </section>
        </>
    );
}
