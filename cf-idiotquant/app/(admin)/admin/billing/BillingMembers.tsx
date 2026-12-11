"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { PAGE_ACTION_CLS, PAGE_PRIMARY_ACTION_CLS } from "@/components/pageHeader";
import { useClientQuery } from "@/lib/utils/clientQuery";
import { apiRequest } from "@/lib/features/apiRequest";

const billingStatuses = ["none", "pending", "active", "expired", "canceled"] as const;
type Status = (typeof billingStatuses)[number];

/** 결제 화면의 날짜·금액 표기. 요청 언어로 쓴다. */
export function useBillingFormat() {
    const locale = useLocale();
    return useMemo(() => ({
        date: new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Seoul" }),
        amount({ amount, currency }: { amount: number; currency: string }) {
            const formatter = new Intl.NumberFormat(locale, { style: "currency", currency });
            // Stripe의 ISK, UGX 금액 표기는 소수점 두 자리를 사용합니다.
            const digits = ["isk", "ugx"].includes(currency) ? 2 : formatter.resolvedOptions().maximumFractionDigits ?? 2;
            return formatter.format(amount / 10 ** digits);
        },
    }), [locale]);
}

/** 이용권 상태 이름. 사전(admin.billing.status)에서 요청 언어로 읽는다. */
export function useBillingStatusLabels() {
    const t = useTranslations("admin.billing.status");
    return Object.fromEntries(billingStatuses.map(status => [status, t(status)])) as Record<Status, string>;
}

export type BillingMember = {
    id: string;
    name: string | null;
    email: string | null;
    providers: string[];
    status: Status;
    expiresAt: string | null;
    recipient: string | null;
    mailingRecipient: string | null;
    deliveryEnabled: boolean;
};

type MemberPage = { members: BillingMember[]; nextAfter: string | null };

/** `/admin/users` 의 한 줄. 이용권 목록에 없는 가입·로그인 정보만 골라 계정 ID 로 붙인다. */
type AccountInfo = { id: string; nickname?: string | null; role: string; createdAt: number | null; lastLoginAt: number | null };

const day = (seconds: number | null, locale: string) => seconds ? new Date(seconds * 1000).toLocaleDateString(locale) : "—";

export const billingPanel = "rounded-[var(--radius-panel)] border border-neutral-200 bg-surface-card dark:border-border-subtle-dark dark:bg-surface-dark-card";
const input = "min-h-11 rounded-[var(--radius-control)] border border-neutral-400 bg-transparent px-3 text-base focus-visible:outline-2 focus-visible:outline-brand-ink dark:border-border-subtle-dark dark:bg-surface-dark-card";

const badgeTones = {
    good: "border-green-700 bg-green-50 text-green-800 dark:border-green-400 dark:bg-green-950 dark:text-green-200",
    wait: "border-amber-700 bg-amber-50 text-amber-800 dark:border-amber-400 dark:bg-amber-950 dark:text-amber-200",
    off: "border-neutral-300 bg-neutral-100 text-neutral-700 dark:border-border-subtle-dark dark:bg-surface-dark-hover dark:text-neutral-300",
};

/** 이용권·결제·취소 상태 배지. 활성·완료는 초록, 대기는 주황, 나머지는 회색. */
export function StatusBadge({ tone, children }: { tone: keyof typeof badgeTones; children: ReactNode }) {
    return <span className={`inline-block whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold ${badgeTones[tone]}`}>{children}</span>;
}

export const billingStatusTone = (status: string): keyof typeof badgeTones =>
    status === "active" || status === "paid" ? "good" : status === "pending" ? "wait" : "off";

export function MemberProviders({ providers }: { providers: string[] }) {
    const t = useTranslations("admin.billing");
    return (
        <span className="inline-flex flex-wrap gap-1.5">
            {providers.length ? providers.map(provider => (
                <span key={provider} className="rounded border border-neutral-200 px-1.5 py-0.5 text-xs dark:border-border-subtle-dark">
                    {provider === "kakao" || provider === "google" ? t(`providers.${provider}`) : provider}
                </span>
            )) : <span className="text-sm">{t("noProvider")}</span>}
        </span>
    );
}

async function loadAccounts() {
    const result = await apiRequest("/admin/users");
    if (result.success) return new Map((result.users as AccountInfo[]).map(user => [user.id, user]));
}

// 회원 목록에는 결제일이 없다. 이용권의 계정별 첫 결제일을 모은다.
async function loadFirstSubscriptions(signal: AbortSignal) {
    const first = new Map<string, string>();
    for (let offset: number | null = 0; offset !== null && !signal.aborted;) {
        const result = await apiRequest("/billing/admin/subscriptions", { method: "POST", body: { offset, accountId: null, requestStatus: null } });
        if (!result.success) return;
        for (const row of result.data.subscriptions as { accountId: string; paidAt: string }[]) {
            const seen = first.get(row.accountId);
            if (!seen || row.paidAt < seen) first.set(row.accountId, row.paidAt);
        }
        offset = result.data.nextOffset;
    }
    return first;
}

export default function BillingMembers({ onSelect, revision }: {
    onSelect: (id: string, member?: BillingMember) => void;
    revision: number;
}) {
    const t = useTranslations("admin.billing");
    const locale = useLocale();
    const statusLabels = useBillingStatusLabels();
    const monthDay = new Intl.DateTimeFormat(locale, { month: "numeric", day: "numeric", timeZone: "Asia/Seoul" });
    const [inputQuery, setInputQuery] = useState("");
    const [query, setQuery] = useState("");
    const [provider, setProvider] = useState("");
    const [status, setStatus] = useState("");
    const [cursors, setCursors] = useState([""]);
    const [refresh, setRefresh] = useState(0);
    const after = cursors[cursors.length - 1];
    const { result: accountResult } = useClientQuery(loadAccounts);
    const accounts = accountResult?.data;
    const { result: subscriptionResult } = useClientQuery(loadFirstSubscriptions);
    const subscribedAt = subscriptionResult?.data;

    const load = useMemo(() => () => apiRequest("/billing/admin/members", {
        method: "POST", body: { query, provider: provider || null, status: status || null, after },
    }), [query, provider, status, after]);
    const { result } = useClientQuery(load, `${refresh}:${revision}`);
    const response = result?.data;
    const loading = !result;
    const page: MemberPage | null = response?.success ? response.data : null;
    const error = response?.success === false ? response.error : "";

    const orphanLookup = !after && !provider && !status && /^[a-zA-Z0-9_-]{1,100}$/.test(query);
    const nextAfter = page?.nextAfter;
    return (
        <section aria-labelledby="billing-members" className={billingPanel}>
            <form className="px-4 py-3" onSubmit={event => {
                event.preventDefault();
                setCursors([""]);
                setQuery(inputQuery.trim());
                setRefresh(value => value + 1);
            }}>
                <h2 id="billing-members" className="sr-only">{t("members")}</h2>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-[minmax(0,1fr)_10rem_10rem]">
                    <div className="col-span-2 min-w-0 sm:col-span-1">
                        <label htmlFor="billing-account" className="mb-1 block text-xs text-neutral-700 dark:text-neutral-300">{t("emailOrId")}</label>
                        <div className="flex gap-2">
                            <input id="billing-account" type="search" autoComplete="off" maxLength={254}
                                className={`${input} min-w-0 flex-1`} value={inputQuery} onChange={event => {
                                    setInputQuery(event.target.value);
                                    if (!event.target.value) {
                                        setCursors([""]);
                                        setQuery("");
                                    }
                                }} />
                            <button type="submit" className={PAGE_PRIMARY_ACTION_CLS}>{t("search")}</button>
                        </div>
                    </div>
                    <label className="block min-w-0 text-sm">
                        <span className="mb-1 block text-xs text-neutral-700 dark:text-neutral-300">{t("provider")}</span>
                        <select className={`${input} w-full`} value={provider} onChange={event => {
                            setCursors([""]);
                            setProvider(event.target.value);
                        }}>
                            <option value="">{t("all")}</option>
                            <option value="kakao">{t("providers.kakao")}</option>
                            <option value="google">{t("providers.google")}</option>
                        </select>
                    </label>
                    <label className="block min-w-0 text-sm">
                        <span className="mb-1 block text-xs text-neutral-700 dark:text-neutral-300">{t("passStatus")}</span>
                        <select className={`${input} w-full`} value={status} onChange={event => {
                            setCursors([""]);
                            setStatus(event.target.value);
                        }}>
                            <option value="">{t("all")}</option>
                            {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>
                    </label>
                </div>
            </form>
            {loading ? <p role="status" className="px-4 pb-4 text-sm">{t("loadingMembers")}</p> : error ? (
                <div className="flex flex-wrap items-center gap-3 px-4 pb-4">
                    <p role="alert" className="text-sm">{t("loadMembersFailed")} {error}</p>
                    <button type="button" className={PAGE_ACTION_CLS} onClick={() => setRefresh(value => value + 1)}>{t("reload")}</button>
                </div>
            ) : page?.members.length ? (
                <div className="relative overflow-x-auto border-t border-neutral-200 dark:border-border-subtle-dark">
                    <table className="w-full text-sm">
                        <thead className="bg-surface-canvas dark:bg-surface-dark-hover">
                            <tr>
                                {[t("colMember"), t("colEmail"), t("colPass"), t("colFirst"), t("colJoined"), ""].map(label =>
                                    <th key={label} scope="col" className="px-4 py-3 text-left text-xs font-semibold whitespace-nowrap">{label || <span className="sr-only">{t("history")}</span>}</th>
                                )}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-200 dark:divide-border-subtle-dark">
                            {page.members.map(member => {
                                const account = accounts?.get(member.id);
                                return (
                                    <tr key={member.id}>
                                        <td className="px-4 py-2 min-w-40 [overflow-wrap:anywhere]">
                                            <span className="flex flex-wrap items-center gap-x-1.5">
                                                <span className="font-semibold">{member.name || "—"}</span>
                                                {account?.nickname && <span className="text-xs text-neutral-700 dark:text-neutral-300">· {account.nickname}</span>}
                                                {account?.role === "admin" && <StatusBadge tone="off">{t("admin")}</StatusBadge>}
                                            </span>
                                            <span className="block text-xs text-neutral-700 dark:text-neutral-300">ID {member.id}</span>
                                        </td>
                                        <td className="px-4 py-2">
                                            <span className="mr-1.5">{member.email ?? "—"}</span>
                                            {member.providers.length > 0 && <MemberProviders providers={member.providers} />}
                                        </td>
                                        <td className="px-4 py-2 whitespace-nowrap">
                                            <StatusBadge tone={billingStatusTone(member.status)}>{statusLabels[member.status]}</StatusBadge>
                                            {member.status === "active" && member.expiresAt && <span className="ml-1.5 text-xs tabular-nums text-neutral-700 dark:text-neutral-300">~{monthDay.format(new Date(member.expiresAt))}</span>}
                                        </td>
                                        <td className="px-4 py-2 whitespace-nowrap tabular-nums">{subscribedAt?.has(member.id) ? new Date(subscribedAt.get(member.id)!).toLocaleDateString(locale, { timeZone: "Asia/Seoul" }) : "—"}</td>
                                        <td className="px-4 py-2 whitespace-nowrap tabular-nums">
                                            {day(account?.createdAt ?? null, locale)}
                                            <span className="text-xs text-neutral-700 dark:text-neutral-300"> / {day(account?.lastLoginAt ?? null, locale)}</span>
                                        </td>
                                        <td className="px-4 py-2 text-right">
                                            <button type="button" className={`${PAGE_ACTION_CLS} whitespace-nowrap`}
                                                aria-label={t("viewHistoryFor", { name: member.name || member.email || member.id })}
                                                onClick={() => onSelect(member.id, member)}>{t("viewHistory")}</button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            ) : (
                <div className="space-y-2 px-4 pb-4 text-sm">
                    <p role="status">{nextAfter ? t("noneInRange") : t("none")}</p>
                    {orphanLookup && <button type="button" className={PAGE_ACTION_CLS} onClick={() => onSelect(query)}>{t("lookupOrphan")}</button>}
                </div>
            )}
            {!loading && !error && (cursors.length > 1 || nextAfter) && (
                <div className="flex flex-wrap gap-2 px-4 pb-4 pt-3">
                    <button type="button" className={PAGE_ACTION_CLS} disabled={cursors.length === 1}
                        onClick={() => setCursors(values => values.slice(0, -1))}>{t("prev")}</button>
                    <button type="button" className={PAGE_ACTION_CLS} disabled={!nextAfter}
                        onClick={() => nextAfter && setCursors(values => [...values, nextAfter])}>{t("next")}</button>
                </div>
            )}
        </section>
    );
}
