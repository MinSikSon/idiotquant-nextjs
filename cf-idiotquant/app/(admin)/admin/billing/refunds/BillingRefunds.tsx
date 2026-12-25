"use client";

import { useTranslations } from "next-intl";
import { CreditCard } from "lucide-react";
import { PAGE_WIDTH, PageHeader } from "@/components/pageHeader";
import { useAdminTodos } from "../../../AdminTodos";
import PayAppRefundRequests from "../PayAppRefundRequests";

export default function BillingRefunds() {
    const title = useTranslations("admin.shell.pages")("refunds");
    const { refresh } = useAdminTodos();
    return <>
        <PageHeader icon={<CreditCard size={18} />} title={title} mobileTitleInNavigation />
        <main className={`${PAGE_WIDTH.data} service-content flex flex-col gap-4`}>
            <PayAppRefundRequests onComplete={refresh} />
        </main>
    </>;
}
