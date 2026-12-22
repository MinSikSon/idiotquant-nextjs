"use client";

import { useTranslations } from "next-intl";
import type { BalanceTab } from "./balanceTabs";
import styles from "./balanceTheme.module.css";

export function SectionNav({ tab, pendingCount, onChange }: {
  tab: BalanceTab;
  pendingCount: number;
  onChange: (tab: BalanceTab) => void;
}) {
  const t = useTranslations("portfolio");
  const balance = useTranslations("balance");
  return (
    <nav aria-label={balance("portfolioView")} className={styles.tabs}>
      {(["stocks", "orders", "settings"] as const).map(id => (
        <button key={id} type="button" aria-pressed={tab === id} onClick={() => onChange(id)}>
          {t(`tabs.${id}`)}{id === "orders" && pendingCount > 0 && <b aria-label={t("pendingLabel", { count: pendingCount })}> {pendingCount}</b>}
        </button>
      ))}
    </nav>
  );
}
