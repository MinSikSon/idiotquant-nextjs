"use client";

import { useTranslations } from "next-intl";
import { CreditCard } from "lucide-react";
import { PAGE_WIDTH, PageHeader } from "@/components/pageHeader";
import { useAdminTodos } from "../../../AdminTodos";
import BillingSubscriptions from "../BillingSubscriptions";

export default function BillingRequests({ accountId }: { accountId: string | null }) {
    const title = useTranslations("admin.shell.pages")("requests");
    const { refresh } = useAdminTodos();
    return <>
        <PageHeader icon={<CreditCard size={18} />} title={title} mobileTitleInNavigation />
        <main className={`${PAGE_WIDTH.data} service-content flex flex-col gap-4`}>
            <BillingSubscriptions key={accountId ?? "all"} accountId={accountId} onDecision={refresh} />
        </main>
    </>;
}
