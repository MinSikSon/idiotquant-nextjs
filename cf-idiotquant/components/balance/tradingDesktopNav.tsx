"use client";

import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import styles from "./balanceTheme.module.css";

const tabs = ["stocks", "receipts", "targets"] as const;

const settings = ["funding", "plan", "conditions"] as const;

export type TradingDesktopView = (typeof tabs | typeof settings)[number];

export default function TradingDesktopNav({ view, onChange, status, mobile }: {
  view: TradingDesktopView;
  onChange: (view: TradingDesktopView) => void;
  status: React.ReactNode;
  mobile?: boolean;
}) {
  const t = useTranslations("balanceTrading.nav");
  const setting = settings.find(id => id === view);
  const settingLabel = setting ? t(setting) : t("settings");
  if (mobile) {
    const active = view === "plan" ? "funding" : view === "targets" ? "receipts" : view;
    return (
      <nav className={styles.mobileTradingNav} aria-label={t("label")}>
        <div className={styles.mobileTradingStatus}>{status}</div>
        <div className={styles.mobileTradingTabs}>
          {(["stocks", "funding", "receipts", "conditions"] as const).map(id => (
            <button key={id} type="button" aria-pressed={active === id} onClick={() => onChange(id)}>
              {t(id === "stocks" ? "stocks" : id === "funding" ? "mobileFunding" : id === "receipts" ? "mobileActivity" : "mobileConditions")}
            </button>
          ))}
        </div>
        {active === "receipts" && <div className={styles.mobileActivityTabs}>
          {(["receipts", "targets"] as const).map(id => <button key={id} type="button" aria-pressed={view === id} onClick={() => onChange(id)}>{t(id === "targets" ? "targetsShort" : id)}</button>)}
        </div>}
      </nav>
    );
  }
  return (
    <nav className={styles.tradingNav} aria-label={t("label")}>
      {tabs.map(id => (
        <button key={id} type="button" aria-pressed={id === view} onClick={() => onChange(id)}>{id === "targets" ? <><span className="hidden lg:inline">{t(id)}</span><span className="lg:hidden">{t("targetsShort")}</span></> : t(id)}</button>
      ))}
      <div className={styles.tradingStatus}>{status}</div>
      <details className={styles.tradingSettings}>
        <summary aria-label={settingLabel}>
          <span className="hidden lg:inline">{settingLabel}</span>
          <ChevronDown size={13} className="hidden lg:block" aria-hidden="true" />
          <SlidersHorizontal size={16} className="lg:hidden" aria-hidden="true" />
        </summary>
        <div>
          <div className="px-2 py-1 lg:hidden">{status}</div>
          {settings.map(id => (
            <button key={id} type="button" aria-pressed={id === view} onClick={event => {
              event.currentTarget.closest("details")?.removeAttribute("open");
              onChange(id);
            }}>{t(id)}</button>
          ))}
        </div>
      </details>
    </nav>
  );
}
