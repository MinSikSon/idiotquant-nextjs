"use client";

import { BalanceScrollControls } from "./balanceScrollControls";
import styles from "./balanceTheme.module.css";
import { createPortal } from "react-dom";
import { useMobilePageHeader } from "@/components/mobile-page-header";

import { PageHeader, PAGE_WIDTH } from "@/components/pageHeader";
import { Clock, Ellipsis } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { NavigationPopover } from "@/components/navigation-popover";
import { cn } from "@/lib/utils";
import { SectionNav, type NavSection } from "@/components/balance/sectionNav";
import {
  ToastContainer, BalanceHeaderActions, type ToastItem,
} from "@/components/balance/shared";


export interface BalanceSection {
  id: string;
  tab?: string;
  node: React.ReactNode;
}

export function BalanceShell({
  toasts, onRemoveToast,
  breadcrumb, title, lastUpdated,
  countryToggle, autoRefresh, onToggleAutoRefresh, isLoading, onRefresh, headerExtra, navigationInfo, footerBadge,
  accountSelector, scrollLabel, orderNotice,
  navSections, mobileTab, onMobileTabChange,
  sections, compactDesktop = false, mobile = false,
}: {
  toasts: ToastItem[];
  onRemoveToast: (id: string) => void;
  breadcrumb: React.ReactNode;
  title: React.ReactNode;
  lastUpdated: Date | null;
  countryToggle?: React.ReactNode;
  autoRefresh: boolean;
  onToggleAutoRefresh: () => void;
  isLoading: boolean;
  onRefresh: () => void;
  headerExtra?: React.ReactNode;
  navigationInfo?: React.ReactNode;
  footerBadge?: React.ReactNode;
  accountSelector?: React.ReactNode;
  orderNotice?: React.ReactNode;
  scrollLabel: string;
  navSections: NavSection[];
  mobileTab: string;
  onMobileTabChange: (id: string) => void;
  sections: BalanceSection[];
  compactDesktop?: boolean;
  mobile?: boolean;
}) {
  const t = useTranslations("balance");
  const locale = useLocale();
  const navigationTarget = useMobilePageHeader()?.actionsTarget;
  const activeTab = navSections.some(s => s.id === mobileTab) ? mobileTab : navSections[0].id;
  const tabs = <SectionNav sections={navSections} mobileTab={activeTab} onMobileTabChange={onMobileTabChange} />;
  const actions = <BalanceHeaderActions
    autoRefresh={autoRefresh}
    onToggleAutoRefresh={onToggleAutoRefresh}
    isLoading={isLoading}
    onRefresh={onRefresh}
    extra={compactDesktop ? headerExtra : <>{headerExtra}{navigationInfo}</>}
  />;
  return (
    <div className={cn(styles.page, compactDesktop && styles.desktop)}>

      <ToastContainer toasts={toasts} onRemove={onRemoveToast} />
      {compactDesktop && !mobile && navigationInfo && navigationTarget && createPortal(navigationInfo, navigationTarget)}

      {compactDesktop ? (
        <header className={cn(PAGE_WIDTH.data, styles.portfolioBar)}>
          <h1 className="sr-only">{t("portfolio")}</h1>
          {tabs}
          <div className={styles.portfolioControls}>
            <BalanceScrollControls label={scrollLabel} className={styles.contextControls}>
              {countryToggle}
              {accountSelector}
            </BalanceScrollControls>
            <div className="hidden lg:contents">{actions}</div>
            <div className="lg:hidden">
              <NavigationPopover label={t("portfolioTools")} trigger={
                <button type="button" aria-label={t("portfolioMore")} className={styles.contextMenu}>
                  <Ellipsis size={19} aria-hidden="true" />
                </button>
              }>
                {navigationInfo}
                {actions}
              </NavigationPopover>
            </div>
          </div>
        </header>
      ) : (
        <PageHeader
          title={title}
          description={breadcrumb}
          meta={<>
            {lastUpdated && <span className="inline-flex items-center gap-1"><Clock size={10} />{t("asOf", { time: lastUpdated.toLocaleTimeString(locale === "ko" ? "ko-KR" : locale) })}</span>}
            {footerBadge}
          </>}
          tabs={tabs}
          actions={actions}
        />
      )}
      <div className={cn(PAGE_WIDTH.data, "service-content flex flex-col gap-6", compactDesktop && styles.content)} data-balance-tab={activeTab}>
        {!compactDesktop && (countryToggle || accountSelector) && <BalanceScrollControls label={scrollLabel}>
          {countryToggle}
          {accountSelector}
        </BalanceScrollControls>}

        {orderNotice}

        {sections.map(s => (
          <div key={s.id} data-balance-panel={s.id} className={cn(activeTab !== (s.tab ?? s.id) && "hidden")}>
            {s.node}
          </div>
        ))}

      </div>
    </div>
  );
}
