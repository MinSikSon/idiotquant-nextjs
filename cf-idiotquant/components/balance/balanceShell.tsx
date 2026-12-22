"use client";

import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { useMobilePageHeader } from "@/components/mobile-page-header";
import { PAGE_WIDTH } from "@/components/pageHeader";
import { SectionNav } from "@/components/balance/sectionNav";
import { ToastContainer, BalanceHeaderActions, type ToastItem } from "@/components/balance/shared";
import { cn } from "@/lib/utils";
import { BalanceScrollControls } from "./balanceScrollControls";
import type { BalanceTab, BalanceTabs } from "./balanceTabs";
import styles from "./balanceTheme.module.css";

export function BalanceShell({
  toasts, onRemoveToast, tabs: { tab, setTab }, pendingCount, panels, mobile,
  countryToggle, accountSelector, scrollLabel, navigationInfo, orderNotice,
  trading, autoRefresh, onToggleAutoRefresh, isLoading, onRefresh,
}: {
  toasts: ToastItem[];
  onRemoveToast: (id: string) => void;
  tabs: BalanceTabs;
  pendingCount: number;
  panels: Record<BalanceTab, React.ReactNode>;
  mobile: boolean;
  countryToggle: React.ReactNode;
  accountSelector: React.ReactNode;
  scrollLabel: string;
  navigationInfo?: React.ReactNode;
  orderNotice?: React.ReactNode;
  trading: { active: boolean | null; pending: boolean; onToggle: () => void };
  autoRefresh: boolean;
  onToggleAutoRefresh: () => void;
  isLoading: boolean;
  onRefresh: () => void;
}) {
  const t = useTranslations("balance");
  const navigationTarget = useMobilePageHeader()?.actionsTarget;
  const nav = <SectionNav tab={tab} pendingCount={pendingCount} onChange={setTab} />;
  return (
    <div className={cn(styles.page, styles.desktop)}>
      <ToastContainer toasts={toasts} onRemove={onRemoveToast} />
      {!mobile && navigationInfo && navigationTarget && createPortal(navigationInfo, navigationTarget)}
      <header className={cn(PAGE_WIDTH.data, styles.portfolioBar)}>
        <h1 className="sr-only">{t("portfolio")}</h1>
        {!mobile && nav}
        <div className={styles.portfolioControls}>
          <BalanceScrollControls label={scrollLabel} className={styles.contextControls}>
            {countryToggle}
            {accountSelector}
          </BalanceScrollControls>
          <BalanceHeaderActions trading={trading} autoRefresh={autoRefresh} onToggleAutoRefresh={onToggleAutoRefresh}
            isLoading={isLoading} onRefresh={onRefresh} />
        </div>
        {mobile && nav}
      </header>
      <div className={cn(PAGE_WIDTH.data, "service-content flex flex-col", styles.content)} data-balance-tab={tab}>
        {orderNotice}
        {(Object.keys(panels) as BalanceTab[]).map(id => <div key={id} data-balance-panel={id} className={cn(tab !== id && "hidden")}>{panels[id]}</div>)}
      </div>
    </div>
  );
}
