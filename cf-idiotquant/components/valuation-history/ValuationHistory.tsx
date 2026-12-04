"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { apiRequest } from "@/lib/features/apiRequest";
import { useClientQuery } from "@/lib/utils/clientQuery";
import { seoulDate, stockKey, type Market, type ValuationSnapshot } from "@/lib/utils/newsletterValuation";
import { HistoricalComparison } from "./ValuationCharts";
import styles from "./valuation-history.module.css";

type History = { snapshots: ValuationSnapshot[]; current?: ValuationSnapshot; partial: boolean } | { error?: string };

export function ValuationHistory({ market, ticker }: { market: Market; ticker: string }) {
    const t = useTranslations("analysis");
    const key = stockKey({ market, ticker });
    const [through] = useState(seoulDate);
    const load = useMemo(() => async (signal: AbortSignal): Promise<History> => {
        const query = `?stock=${encodeURIComponent(key)}`;
        const [history, current] = await Promise.all([
            apiRequest(`/newsletter-history${query}`, { signal }),
            apiRequest(`/newsletter-current${query}`, { signal }),
        ]);
        if (history.success !== true) return { error: history.error };
        return {
            snapshots: Array.isArray(history.data) ? history.data : [],
            current: current.success === true && current.data ? current.data : undefined,
            partial: history.partial === true,
        };
    }, [key]);
    const { result, retry } = useClientQuery(load);
    const history = result?.data;
    const failed = result && (!history || !("snapshots" in history));

    return (
        <section className={styles.root} aria-labelledby="valuation-history-title">
            <div>
                <h2 id="valuation-history-title">{t("valuationHistory")}</h2>
                <p className={styles.note}>{t("valuationHistoryHint")}</p>
            </div>
            {!result && <p role="status" className={styles.note}>{t("valuationHistoryLoading")}</p>}
            {failed && <div role="alert" className={styles.note}>
                <p>{(history && "error" in history && history.error) || t("valuationHistoryError")}</p>
                <button type="button" className="service-button-quiet min-h-11 font-semibold" onClick={retry}>{t("retry")}</button>
            </div>}
            {history && "snapshots" in history && <>
                {history.partial && <p role="status" className={styles.note}>{t("valuationHistoryPartial")}</p>}
                <HistoricalComparison snapshots={history.snapshots} current={history.current} market={market} through={through} />
            </>}
        </section>
    );
}
