"use client";

import { useCallback } from "react";
import { useTranslations } from "next-intl";
import { apiRequest, type ApiFailure } from "@/lib/features/apiRequest";
import { useClientQuery } from "@/lib/utils/clientQuery";

export default function ConfirmPayment({ orderId, paymentKey, amount }: {
    orderId: string;
    paymentKey: string;
    amount: number;
}) {
    const t = useTranslations("billing.confirm");
    const confirm = useCallback(async (signal: AbortSignal): Promise<ApiFailure | undefined> => {
        if (signal.aborted) return;
        const result = await apiRequest("/billing/confirm", { method: "POST", body: { orderId, paymentKey, amount } });
        if (signal.aborted) return;
        if (result.success) {
            window.location.replace("/billing?session_id=" + encodeURIComponent(orderId));
            return;
        }
        return result;
    }, [amount, orderId, paymentKey]);
    const { result, retry } = useClientQuery(confirm);
    const error = result?.data;

    if (!error) return <p role="status">{t("confirming")}</p>;
    return (
        <div>
            <p role="alert">{error.error}</p>
            {(error.status === 0 || error.status >= 500) && <button type="button" className="min-h-11 text-sm font-semibold text-brand-ink"
                onClick={retry}>
                {t("retry")}
            </button>}
        </div>
    );
}
