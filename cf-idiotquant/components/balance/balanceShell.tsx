"use client";

import { BalanceScrollControls } from "./balanceScrollControls";
import styles from "./balanceTheme.module.css";

import { PageHeader, PAGE_WIDTH } from "@/components/pageHeader";
import { Clock, Ellipsis } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { NavigationPopover } from "@/components/navigation-popover";
import { cn } from "@/lib/utils";
import { SectionNav, type NavSection } from "@/components/balance/sectionNav";
import {
  ToastContainer, BalanceHeaderActions, type ToastItem,
} from "@/components/balance/shared";

// =========================================================================
// 통합 잔고 페이지 공용 스캐폴드
// =========================================================================
// KR / US 두 뷰가 공유하는 레이아웃·헤더·섹션 네비게이션 골격.
// 국가별로 다른 부분(브레드크럼/타이틀/KPI/주문 등)은 노드로 주입한다.

export interface BalanceSection {
  id: string;
  // 이 패널이 속한 탭(navSections 의 id). 탭 하나가 패널 여러 개를 묶으므로 id 와 다를 수 있다.
  // 생략하면 자기 id 를 탭으로 쓴다(패널 하나가 곧 탭인 경우).
  tab?: string;
  node: React.ReactNode;
}

export function BalanceShell({
  toasts, onRemoveToast,
  breadcrumb, title, lastUpdated,
  countryToggle, autoRefresh, onToggleAutoRefresh, isLoading, onRefresh, headerExtra, footerBadge,
  accountSelector, scrollLabel, orderNotice,
  navSections, mobileTab, onMobileTabChange,
  sections, compactDesktop = false,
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
  footerBadge?: React.ReactNode;
  accountSelector?: React.ReactNode;
  orderNotice?: React.ReactNode;
  scrollLabel: string;
  navSections: NavSection[];
  mobileTab: string;
  onMobileTabChange: (id: string) => void;
  sections: BalanceSection[];
  compactDesktop?: boolean;
}) {
  // 고른 탭이 이 화면에 없으면(예: 자동매매가 없는 국가) 첫 탭을 보여준다. 고른 값은 그대로 둬서
  // 자동매매가 있는 국가로 돌아오면 다시 그 탭이 열린다.
  const t = useTranslations("balance");
  const locale = useLocale();
  const activeTab = navSections.some(s => s.id === mobileTab) ? mobileTab : navSections[0].id;
  const tabs = <SectionNav sections={navSections} mobileTab={activeTab} onMobileTabChange={onMobileTabChange} />;
  const actions = <BalanceHeaderActions
    autoRefresh={autoRefresh}
    onToggleAutoRefresh={onToggleAutoRefresh}
    isLoading={isLoading}
    onRefresh={onRefresh}
    extra={headerExtra}
  />;
  return (
    <div className={cn(styles.page, compactDesktop && styles.desktop)}>

      <ToastContainer toasts={toasts} onRemove={onRemoveToast} />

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

        {/* 섹션 본문 — 활성 탭에 속한 패널을 모두 표시한다.
            탭 id 와 패널 id 를 1:1 로 보면, 탭을 묶는 순간 짝 없는 패널이 조용히 사라진다. */}
        {sections.map(s => (
          <div key={s.id} data-balance-panel={s.id} className={cn(activeTab !== (s.tab ?? s.id) && "hidden")}>
            {s.node}
          </div>
        ))}

      </div>
    </div>
  );
}
