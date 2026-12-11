"use client";

import { useCallback, useState } from "react";
import { useTranslations } from "next-intl";
import { ExternalLink } from "lucide-react";
import { PAGE_ACTION_CLS } from "@/components/pageHeader";
import { useClientQuery } from "@/lib/utils/clientQuery";
import { apiRequest } from "@/lib/features/apiRequest";

import { billingPanel as panel, billingStatusTone, MemberProviders, StatusBadge, useBillingFormat, useBillingStatusLabels, type BillingMember } from "./BillingMembers";

type History = {
    account: { id: string; email: string | null };
    payments: {
        stripe_session_id: string;
        status: "pending" | "paid";
        amount: number;
        currency: string;
        created_at: string;
        paid_at: string | null;
        pass: { status: "active" | "expired" | "canceled"; expiresAt: string } | null;
        stripeUrl: string | null;
        provider?: "toss" | "paddle";
    }[];
    deliveries: { delivery_day: string; claimed_at: string; sent_at: string | null }[];
    nextOffset: number | null;
};

const cell = "px-4 py-2";

function Timestamp({ value }: { value: string }) {
    const { date } = useBillingFormat();
    return <time dateTime={value} className="whitespace-nowrap tabular-nums">{date.format(new Date(value))}</time>;
}

export default function BillingHistory({ accountId, member }: { accountId: string; member?: BillingMember }) {
    const t = useTranslations("admin.billing.historyView");
    const statusLabels = useBillingStatusLabels();
    const { amount } = useBillingFormat();
    const [offset, setOffset] = useState(0);
    const load = useCallback(() => apiRequest("/billing/admin", {
        method: "POST", body: { query: accountId, offset },
    }), [accountId, offset]);
    const { result, retry } = useClientQuery(load);
    const response = result?.data;
    const loading = !result;
    const history: History | null | undefined = response?.success ? response.data : undefined;
    const error = response?.success === false ? response.error : "";

    return (
        <>
            {loading && <p role="status" className="text-sm">{t("loading")}</p>}
            {error && (
                <div className="flex flex-wrap items-center gap-3">
                    <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>
                    <button type="button" className={PAGE_ACTION_CLS} onClick={retry}>{t("reload")}</button>
                </div>
            )}
            {history === null && <p role="status" className="text-sm">{t("notFound")}</p>}
            {history && (
                <>
                    <section className={`${panel} min-w-0 p-4 [overflow-wrap:anywhere]`} aria-labelledby="admin-member">
                        <div className="flex flex-wrap items-center gap-2">
                            <h3 id="admin-member" className="text-lg font-semibold">{member?.name || history.account.email || t("byAccount")}</h3>
                            {member && <StatusBadge tone={billingStatusTone(member.status)}>{t("passStatus", { status: statusLabels[member.status] })}</StatusBadge>}
                            {member && <MemberProviders providers={member.providers} />}
                        </div>
                        <p className="text-xs text-neutral-700 dark:text-neutral-300">{t("accountId", { id: history.account.id })}</p>
                        {member && (
                            <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
                                {([
                                    [t("loginEmail"), history.account.email ?? t("none")],
                                    [t("passExpiry"), member.expiresAt ? <Timestamp value={member.expiresAt} /> : "—"],
                                    [t("alertRecipient"), t("alertRecipientValue", { recipient: member.recipient ?? t("unregistered"), target: member.deliveryEnabled ? t("target") : t("notTarget") })],
                                    [t("freeMail"), member.mailingRecipient ?? t("noSubscription")],
                                ] as const).map(([label, value]) => (
                                    <div key={label} className="min-w-0">
                                        <dt className="text-xs text-neutral-700 dark:text-neutral-300">{label}</dt>
                                        <dd className="font-medium">{value}</dd>
                                    </div>
                                ))}
                            </dl>
                        )}
                    </section>
                    <section className={panel} aria-labelledby="admin-payments">
                        <div className="flex flex-wrap items-baseline gap-x-2 px-4 py-3">
                            <h3 id="admin-payments" className="font-semibold">{t("paymentsTitle")}</h3>
                            <p className="text-xs text-neutral-700 dark:text-neutral-300">{t("paymentsNote")}</p>
                        </div>
                        {history.payments.length ? (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="bg-surface-canvas dark:bg-surface-dark-hover">
                                        <tr>
                                            {[t("colPayStatus"), t("colAmount"), t("colPaidAt"), t("colPassStatus"), t("colExpiry"), t("colService")].map(label =>
                                                <th key={label} scope="col" className={`${cell} whitespace-nowrap`}>{label}</th>
                                            )}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-neutral-200 dark:divide-border-subtle-dark">
                                        {history.payments.map(payment => (
                                            <tr key={payment.stripe_session_id}>
                                                <td className={`${cell} whitespace-nowrap`}><StatusBadge tone={billingStatusTone(payment.status)}>{payment.status === "paid" ? t("done") : t("unconfirmed")}</StatusBadge></td>
                                                <td className={`${cell} tabular-nums`}>{amount(payment)}</td>
                                                <td className={cell}>
                                                    {payment.paid_at ? <Timestamp value={payment.paid_at} /> : <><span className="mr-1">{t("created")}</span><Timestamp value={payment.created_at} /></>}
                                                </td>
                                                <td className={`${cell} whitespace-nowrap`}><StatusBadge tone={billingStatusTone(payment.pass?.status ?? "none")}>{payment.pass ? statusLabels[payment.pass.status] : t("notGranted")}</StatusBadge></td>
                                                <td className={cell}>{payment.pass ? <Timestamp value={payment.pass.expiresAt} /> : "—"}</td>
                                                <td className={cell}>{payment.stripeUrl ? (
                                                    <a href={payment.stripeUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1 whitespace-nowrap font-semibold text-brand-ink hover:underline">
                                                        {t("paymentDetail")} <ExternalLink size={14} aria-hidden="true" />
                                                    </a>
                                                ) : payment.provider === "toss" ? t("toss") : payment.provider === "paddle" ? "Paddle" : "—"}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : <p className="px-4 pb-4 text-sm">{t("noPayments")}</p>}
                    </section>
                    <section className={panel} aria-labelledby="admin-deliveries">
                        <div className="flex flex-wrap items-baseline gap-x-2 px-4 py-3">
                            <h3 id="admin-deliveries" className="font-semibold">{t("deliveriesTitle")}</h3>
                            <p className="text-xs text-neutral-700 dark:text-neutral-300">KST</p>
                        </div>
                        {history.deliveries.length ? (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="bg-surface-canvas dark:bg-surface-dark-hover">
                                        <tr>
                                            {[t("colDay"), t("colState"), t("colClaimed"), t("colAccepted")].map(label =>
                                                <th key={label} scope="col" className={`${cell} whitespace-nowrap`}>{label}</th>
                                            )}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-neutral-200 dark:divide-border-subtle-dark">
                                        {history.deliveries.map(delivery => (
                                            <tr key={delivery.delivery_day}>
                                                <td className={`${cell} whitespace-nowrap`}><time dateTime={delivery.delivery_day}>{delivery.delivery_day}</time></td>
                                                <td className={`${cell} whitespace-nowrap`}>{delivery.sent_at ? t("accepted") : t("resultUnknown")}</td>
                                                <td className={cell}><Timestamp value={delivery.claimed_at} /></td>
                                                <td className={cell}>{delivery.sent_at ? <Timestamp value={delivery.sent_at} /> : "—"}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : <p className="px-4 pb-4 text-sm">{t("noDeliveries")}</p>}
                    </section>
                    <div className="flex flex-wrap gap-2">
                        {offset > 0 && <button type="button" className={PAGE_ACTION_CLS} disabled={loading} onClick={() => setOffset(offset - 50)}>{t("prev")}</button>}
                        {history.nextOffset !== null && <button type="button" className={PAGE_ACTION_CLS} disabled={loading} onClick={() => setOffset(history.nextOffset ?? 0)}>{t("next")}</button>}
                    </div>
                </>
            )}
        </>
    );
}
