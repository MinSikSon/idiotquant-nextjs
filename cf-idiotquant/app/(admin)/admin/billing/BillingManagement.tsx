"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { CreditCard } from "lucide-react";
import { PAGE_ACTION_CLS, PAGE_PRIMARY_ACTION_CLS, PAGE_WIDTH, PageHeader } from "@/components/pageHeader";
import { CONTROL_FOCUS_CLS } from "@/lib/ui-controls";
import BillingHistory from "./BillingHistory";
import BillingMembers, { type BillingMember } from "./BillingMembers";
import BillingSubscriptions from "./BillingSubscriptions";
import PayAppRefundRequests from "./PayAppRefundRequests";

const tabCls = (active: boolean) => `inline-flex min-h-11 shrink-0 items-center whitespace-nowrap border-b-2 px-0.5 text-sm font-semibold ${CONTROL_FOCUS_CLS} ${active
    ? "border-brand-ink text-brand-ink"
    : "border-transparent text-neutral-600 hover:text-brand-ink dark:text-neutral-300"}`;

function focusDetailHeading(heading: HTMLHeadingElement | null) {
    heading?.focus();
}

export default function BillingManagement() {
    const t = useTranslations("admin.billing.management");
    const [view, setView] = useState<"members" | "requests" | "payappRefunds">("members");
    const [requestAccountId, setRequestAccountId] = useState<string | null>(null);
    const [requestsOpened, setRequestsOpened] = useState(false);
    const [selected, setSelected] = useState<{ id: string; member?: BillingMember } | null>(null);
    const [revision, setRevision] = useState(0);
    const memberButton = useRef<HTMLButtonElement>(null);

    function openRequests(accountId: string | null) {
        setRequestAccountId(accountId);
        setRequestsOpened(true);
        setView("requests");
    }

    return (
        <>
            <PageHeader icon={<CreditCard size={18} />} title={t("title")} mobileTitleInNavigation
                primaryAction={<Link href="/admin/billing/paddle" className={PAGE_PRIMARY_ACTION_CLS}>{t("paddleTest")}</Link>} />
            <main className={`${PAGE_WIDTH.data} service-content flex flex-col gap-4`}>
                <nav aria-label={t("menu")} className="flex items-end gap-x-5 overflow-x-auto border-b border-neutral-300 dark:border-border-subtle-dark">
                    <button ref={memberButton} type="button" aria-pressed={view === "members"} className={tabCls(view === "members")}
                        onClick={() => setView("members")}>{t("members")}</button>
                    <button type="button" aria-pressed={view === "requests"} className={tabCls(view === "requests")}
                        onClick={() => openRequests(null)}>{t("requests")}</button>
                    <button type="button" aria-pressed={view === "payappRefunds"} className={tabCls(view === "payappRefunds")}
                        onClick={() => setView("payappRefunds")}>{t("payappRefunds")}</button>
                    <Link href="/admin" className={`ml-auto inline-flex min-h-11 shrink-0 items-center whitespace-nowrap text-sm font-semibold text-brand-ink hover:underline ${CONTROL_FOCUS_CLS}`}>{t("dashboard")}</Link>
                </nav>
                <div hidden={view !== "members" || Boolean(selected)}>
                    <BillingMembers revision={revision} onSelect={(id, member) => setSelected({ id, member })} />
                </div>
                {view === "members" && selected && (
                    <div className="flex flex-col gap-4">
                        <div className="flex flex-wrap justify-between gap-2">
                            <button type="button" className={PAGE_ACTION_CLS} onClick={() => {
                                setSelected(null);
                                memberButton.current?.focus();
                            }}>{t("backToMembers")}</button>
                            <button type="button" className={PAGE_ACTION_CLS}
                                onClick={() => openRequests(selected.id)}>{t("memberRequests")}</button>
                        </div>
                        <h2 ref={focusDetailHeading} tabIndex={-1} className="sr-only">{t("history")}</h2>
                        <BillingHistory key={selected.id} accountId={selected.id} member={selected.member} />
                    </div>
                )}
                {view === "payappRefunds" && <PayAppRefundRequests />}
                {requestsOpened && (
                    <div hidden={view !== "requests"}>
                        <div className="flex flex-col gap-4">
                            <BillingSubscriptions key={requestAccountId ?? "all"} accountId={requestAccountId} onDecision={() => {
                                setSelected(null);
                                setRevision(value => value + 1);
                            }} />
                        </div>
                    </div>
                )}
            </main>
        </>
    );
}
