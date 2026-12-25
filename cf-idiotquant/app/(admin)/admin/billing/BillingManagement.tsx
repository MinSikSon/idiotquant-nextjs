"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { CreditCard } from "lucide-react";
import { PAGE_ACTION_CLS, PAGE_WIDTH, PageHeader } from "@/components/pageHeader";
import BillingHistory from "./BillingHistory";
import BillingMembers, { type BillingMember } from "./BillingMembers";

function focusDetailHeading(heading: HTMLHeadingElement | null) {
    heading?.focus();
}

export default function BillingManagement() {
    const t = useTranslations("admin.billing.management");
    const title = useTranslations("admin.shell.pages")("members");
    const [selected, setSelected] = useState<{ id: string; member?: BillingMember } | null>(null);
    const listTop = useRef<HTMLDivElement>(null);

    return (
        <>
            <PageHeader icon={<CreditCard size={18} />} title={title} mobileTitleInNavigation />
            <main className={`${PAGE_WIDTH.data} service-content flex flex-col gap-4`}>
                <div ref={listTop} tabIndex={-1} hidden={Boolean(selected)}>
                    <BillingMembers revision={0} onSelect={(id, member) => setSelected({ id, member })} />
                </div>
                {selected && (
                    <div className="flex flex-col gap-4">
                        <div className="flex flex-wrap justify-between gap-2">
                            <button type="button" className={PAGE_ACTION_CLS} onClick={() => {
                                setSelected(null);
                                listTop.current?.focus();
                            }}>{t("backToMembers")}</button>
                            <Link className={PAGE_ACTION_CLS} href={`/admin/billing/requests?${new URLSearchParams({ account: selected.id })}`}>{t("memberRequests")}</Link>
                        </div>
                        <h2 ref={focusDetailHeading} tabIndex={-1} className="sr-only">{t("history")}</h2>
                        <BillingHistory key={selected.id} accountId={selected.id} member={selected.member} />
                    </div>
                )}
            </main>
        </>
    );
}
