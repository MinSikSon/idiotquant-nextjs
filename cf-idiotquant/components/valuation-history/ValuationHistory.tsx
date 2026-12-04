"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { apiRequest } from "@/lib/features/apiRequest";
import { seoulDate, stockKey, type Market, type ValuationSnapshot } from "@/lib/utils/newsletterValuation";
import { HistoricalComparison } from "./ValuationCharts";
import styles from "./valuation-history.module.css";

type History = { snapshots: ValuationSnapshot[]; current?: ValuationSnapshot; partial: boolean } | { error: string };

export function ValuationHistory({ market, ticker }: { market: Market; ticker: string }) {
    const t = useTranslations("analysis");
    const key = stockKey({ market, ticker });
    const [through] = useState(seoulDate);
    const [revision, setRevision] = useState(0);
    const [result, setResult] = useState<{ key: string; revision: number; history: History }>();

    useEffect(() => {
        let active = true;
        const query = `?stock=${encodeURIComponent(key)}`;
        void Promise.all([apiRequest(`/newsletter-history${query}`), apiRequest(`/newsletter-current${query}`)])
            .then(([history, current]) => {
                if (!active) return;
                setResult({
                    key, revision, history: history.success !== true ? { error: history.error || t("valuationHistoryError") } : {
                        snapshots: Array.isArray(history.data) ? history.data : [],
                        current: current.success === true && current.data ? current.data : undefined,
                        partial: history.partial === true,
                    },
                });
            });
        return () => { active = false; };
    }, [key, revision, t]);

    const history = result?.key === key && result.revision === revision ? result.history : undefined;
    const retry = () => setRevision(count => count + 1);
    return (
        <section className={styles.root} aria-labelledby="valuation-history-title">
            <div>
                <h2 id="valuation-history-title">{t("valuationHistory")}</h2>
                <p className={styles.note}>{t("valuationHistoryHint")}</p>
            </div>
            {!history && <p role="status" className={styles.note}>{t("valuationHistoryLoading")}</p>}
            {history && "error" in history && <div role="alert" className={styles.note}>
                <p>{history.error}</p>
                <button type="button" className="service-button-quiet min-h-11 font-semibold" onClick={retry}>{t("retry")}</button>
            </div>}
            {history && "snapshots" in history && <>
                {history.partial && <p role="status" className={styles.note}>{t("valuationHistoryPartial")}</p>}
                <HistoricalComparison snapshots={history.snapshots} current={history.current} market={market} through={through} />
            </>}
        </section>
    );
}
