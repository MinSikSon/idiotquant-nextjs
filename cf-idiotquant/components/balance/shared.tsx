"use client";

import { useCallback, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { formatKrw } from "@/i18n/money";
import type { Locale } from "@/i18n/locales";
import { useClientQuery } from "@/lib/utils/clientQuery";
import { listTradingAccounts } from "@/lib/features/algorithmTrade/tradingAccountAPI";
import { defaultPortfolioKey, saveRepresentativePortfolio, useRepresentativePortfolio } from "@/lib/features/algorithmTrade/representativePortfolio";
import {
  Loader2, CheckCircle2, Clock, ArrowUpRight, ArrowDownRight,
  RefreshCw, Activity, AlertCircle, InboxIcon, Check, ChevronDown, Key, Star,
} from "lucide-react";
import { DetailHelp } from "./detailHelp";
import { cn } from "@/lib/utils";
import { CONTROL_FOCUS_CLS } from "@/lib/ui-controls";
import { PAGE_ACTION_CLS } from "@/components/pageHeader";
import balanceStyles from "./balanceTheme.module.css";

// =========================================================================
// 유틸
// =========================================================================
export function formatTime(timeStr: string | undefined, empty: string) {
  if (!timeStr) return empty;
  const s = timeStr.replace(/[^0-9]/g, "");
  return s.length === 6 ? `${s.slice(0, 2)}:${s.slice(2, 4)}:${s.slice(4, 6)}` : timeStr;
}

export function fmtUsd(v: number | string) {
  const n = Number(v);
  if (isNaN(n)) return "$0.00";
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  return `${sign}$${abs.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function fmtKrw(v: number | string, locale: Locale = "ko") {
  const n = Number(v);
  if (isNaN(n)) return "₩0";
  if (locale !== "ko") return formatKrw(n, locale);
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (abs >= 1_000_000_000_000) {
    return `${sign}₩${(abs / 1_000_000_000_000).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}조`; // i18n-ignore 한국어 표기만 여기로 온다
  }
  return `${sign}₩${Math.round(abs).toLocaleString()}`;
}

// =========================================================================
// Toast 시스템 — components/ui/toast.tsx 로 옮겼다.
// analyze 가 같은 것을 따로 갖고 있어 화면마다 알림이 다르게 나타났다.
// 잔고 뷰와 매매창에서도 쓸 수 있도록 다시 내보낸다.
// =========================================================================
export { useToast, ToastNotification, ToastContainer } from "@/components/ui/toast";
export type { ToastType, ToastItem } from "@/components/ui/toast";

// =========================================================================
// 공용 서브 컴포넌트
// =========================================================================
export function LoadingState({ message }: { message?: string }) {
  const t = useTranslations("balance");
  return (
    <div className="h-screen w-full flex flex-col items-center justify-center bg-[#fcfaf7] dark:bg-surface-dark-canvas gap-3">
      <div className="p-4 rounded-2xl bg-surface-card dark:bg-surface-dark-card border border-neutral-200 dark:border-border-subtle-dark shadow-none">
        <Loader2 className="w-7 h-7 text-neutral-900 dark:text-neutral-100 animate-spin" />
      </div>
      <p className="text-sm font-bold text-neutral-600 dark:text-neutral-400">{message ?? t("loadingAccount")}</p>
    </div>
  );
}

export function SectionHeader({
  icon, title, subtitle, badge, action,
}: {
  icon: React.ReactNode; title: string; subtitle?: string;
  badge?: React.ReactNode; action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 mb-2 pb-1.5 md:gap-3 md:mb-5 md:pb-4 border-b border-neutral-100 dark:border-border-subtle-dark/80">
      <div className="flex min-w-0 items-center gap-1.5 md:gap-3">
        <div className="p-1.5 md:p-2 text-neutral-600 dark:text-neutral-400 shrink-0">
          {icon}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 md:gap-2 flex-wrap [&>button]:min-h-11 [&>button]:justify-center [&>button]:px-2 md:gap-2 md:[&>button]:px-3">
            <h3 className="font-semibold text-base text-neutral-900 dark:text-neutral-100 tracking-tight">{title}</h3>
            {badge}
            {subtitle && <DetailHelp label={title}>{subtitle}</DetailHelp>}
          </div>
        </div>
      </div>
      {action && <div className="max-w-full shrink-0 self-start sm:self-center">{action}</div>}
    </div>
  );
}

// 계좌 선택기 (MASTER 전용). 탭 위 최상단에 배치해 종목관리·자동매매를 계좌 단위로 전환한다.
export function AccountSelector({ country, balanceKey, setBalanceKey, kakaoMemberList, isMaster, userId, compactDesktop, mobile }: {
  country: "KR" | "US";
  balanceKey: string;
  setBalanceKey: (v: string) => void;
  kakaoMemberList?: any;
  isMaster: boolean;
  userId?: string;
  compactDesktop?: boolean;
  mobile?: boolean;
}) {
  const t = useTranslations("balance");
  const accountDialog = useRef<HTMLDialogElement>(null);
  const load = useCallback(() => listTradingAccounts(country), [country]);
  const { result } = useClientQuery(isMaster ? load : null);

  if (!isMaster) return null;
  const loading = !result;
  // 잔고 조회는 자동매매 활성 여부와 무관하게 해당 시장의 등록 계정을 제공한다.
  const list = result?.data ?? [];
  const members = Array.isArray(kakaoMemberList?.list) ? kakaoMemberList.list : [];
  const selected = list.find(account => String(account.user_id) === balanceKey);
  const suffixCounts = new Map<string, number>();
  if (mobile) {
    for (const { account_number } of list) {
      if (!account_number) continue;
      const suffix = account_number.slice(-4);
      suffixCounts.set(suffix, (suffixCounts.get(suffix) ?? 0) + 1);
    }
  }
  const selectedSuffix = selected?.account_number?.slice(-4);
  const showSelectedId = !!selectedSuffix && (suffixCounts.get(selectedSuffix) ?? 0) > 1;
  const label = compactDesktop ? t("lookupAccount") : t("selectAccount");
  const placeholder = loading ? t("loadingAccounts") : list.length === 0 ? t("noAccounts") : t("chooseAccount");
  const getNickname = (id: string) => members.find((item: any) => String(item.key) === id)?.value?.nickname;
  const selectedNickname = mobile && selected ? getNickname(balanceKey) : undefined;
  const selectedName = typeof selectedNickname === "string" ? selectedNickname.trim() : "";
  const mobileLabel = selectedName || (selectedSuffix ? t("lastFour", { suffix: selectedSuffix }) : selected ? t("manageId", { id: balanceKey }) : placeholder);
  const mobileText = selectedName || (selectedSuffix ? `•••• ${selectedSuffix}` : selected ? `ID ${balanceKey}` : list.length ? t("selectAccount") : loading ? t("loadingShort") : t("noAccountShort"));
  return (
    <div data-account-selector className="flex items-center gap-2 md:gap-3 bg-surface-card dark:bg-surface-dark-card rounded-2xl border border-neutral-200 dark:border-border-subtle-dark px-2.5 py-2 md:px-4 md:py-3 shadow-none">
      <div className="flex shrink-0 items-center gap-1.5 whitespace-nowrap px-2 py-1 md:px-2.5 bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 rounded-lg text-xs font-semibold uppercase">
        <Key size={12} aria-hidden="true" /> <span className="hidden min-[360px]:inline">MASTER MODE</span>
      </div>
      <span className="hidden shrink-0 text-xs font-semibold text-neutral-600 dark:text-neutral-400 sm:inline">{label}</span>
      {selected && userId && <RepresentativePortfolioButton key={balanceKey} userId={userId} balanceKey={balanceKey} members={members} mobile={mobile} />}
      <div data-account-picker className="relative min-w-0 flex-1 sm:w-80 sm:max-w-[50%] sm:flex-none">
        {mobile ? <>
          <button
            type="button"
            aria-haspopup="dialog"
            aria-label={`${label}: ${mobileLabel}${showSelectedId ? `, ${t("manageId", { id: balanceKey })}` : ""}`}
            disabled={loading || list.length === 0}
            className={cn("service-button", balanceStyles.accountPickerTrigger, CONTROL_FOCUS_CLS)}
            onClick={() => accountDialog.current?.showModal()}
          >
            <span>{mobileText}</span>
            <ChevronDown size={14} className="shrink-0" aria-hidden="true" />
          </button>
          <dialog
            ref={accountDialog}
            aria-label={t("pickerTitle")}
            className={balanceStyles.accountPickerDialog}
            onClick={event => {
              if (event.target === event.currentTarget) event.currentTarget.close();
            }}
          >
            <header>
              <h2>{t("pickerTitle")}</h2>
              <button type="button" className={cn("service-button", CONTROL_FOCUS_CLS)} onClick={() => accountDialog.current?.close()}>{t("close")}</button>
            </header>
            <ul>
              {list.map(account => {
                const id = String(account.user_id);
                const nickname = getNickname(id);
                const suffix = account.account_number?.slice(-4);
                const active = id === balanceKey;
                const showId = nickname && (!suffix || (suffixCounts.get(suffix) ?? 0) > 1);
                return (
                  <li key={id}>
                    <button
                      type="button"
                      className={cn("service-button", CONTROL_FOCUS_CLS)}
                      aria-pressed={active}
                      onClick={() => {
                        accountDialog.current?.close();
                        if (!active) setBalanceKey(id);
                      }}
                    >
                      <span>
                        <strong>{nickname || t("manageId", { id })}</strong>
                        {suffix && <span>•••• {suffix}</span>}
                        {showId && <span>{t("manageId", { id })}</span>}
                      </span>
                      {active && <Check size={16} aria-hidden="true" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </dialog>
        </> : <div className="relative">
          <select
            value={selected ? balanceKey : ""}
            disabled={loading || list.length === 0}
            aria-label={label}
            onChange={(e) => setBalanceKey(e.target.value)}
            className="w-full min-h-[44px] min-w-0 truncate appearance-none bg-transparent pl-3 pr-8 py-1.5 font-bold text-sm focus:outline-none dark:text-white cursor-pointer border border-neutral-500 dark:border-neutral-500 rounded-lg"
          >
            {!selected && (
              <option value="" disabled>
                {placeholder}
              </option>
            )}
            {list.map(account => {
              const nickname = getNickname(String(account.user_id));
              const identity = nickname ? `${nickname} (${account.user_id})` : account.user_id;
              return (
                <option key={account.user_id} value={String(account.user_id)} className="dark:bg-surface-dark-card">
                  {identity}
                </option>
              );
            })}
          </select>
          <ChevronDown size={14} className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-neutral-600 dark:text-neutral-400" />
        </div>}
        {showSelectedId && <p className="break-all px-1 text-xs text-[var(--service-muted)]">{t("manageId", { id: balanceKey })}</p>}
      </div>
    </div>
  );
}

function RepresentativePortfolioButton({ userId, balanceKey, members, mobile }: {
  userId: string;
  balanceKey: string;
  members: unknown[];
  mobile?: boolean;
}) {
  const t = useTranslations("balance");
  const savedKey = useRepresentativePortfolio(userId);
  const representative = (savedKey ?? defaultPortfolioKey(members)) === balanceKey;
  const [saveFailed, setSaveFailed] = useState(false);
  const actionLabel = saveFailed ? t("saveFailedRetry") : representative ? t("representative") : t("makeRepresentative");
  return (
    <button
      type="button"
      disabled={representative && !saveFailed}
      aria-label={actionLabel}
      title={mobile ? actionLabel : t("representativeHint")}
      onClick={() => setSaveFailed(!saveRepresentativePortfolio(userId, balanceKey))}
      className={cn("service-button-quiet min-h-11 shrink-0 rounded px-2 text-xs font-semibold", CONTROL_FOCUS_CLS,
        representative && "text-brand-ink")}
    >
      {mobile && !saveFailed ? <Star size={16} fill={representative ? "currentColor" : "none"} aria-hidden="true" /> : actionLabel}
    </button>
  );
}

export function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "min-h-11 min-w-11 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap",
        CONTROL_FOCUS_CLS,
        active
          ? "bg-white dark:bg-surface-dark-canvas text-neutral-950 dark:text-white shadow-none underline decoration-2 underline-offset-4"
          : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-300"
      )}
    >
      {children}
    </button>
  );
}

// 표가 아닌 곳(모바일 카드 등)에서 쓰는 빈 상태
export function EmptyState({ message, icon }: { message: string; icon?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center py-6 md:py-14 gap-2 md:gap-3">
      <div className="p-3 rounded-2xl bg-surface-canvas dark:bg-surface-dark-muted">
        {icon ?? <InboxIcon size={20} className="text-neutral-600 dark:text-neutral-400" />}
      </div>
      <p className="text-sm text-neutral-600 dark:text-neutral-400 font-medium">{message}</p>
    </div>
  );
}

export function EmptyRow({ colSpan, message }: { colSpan: number; message: string }) {
  return (
    <tr>
      <td colSpan={colSpan}>
        <EmptyState message={message} />
      </td>
    </tr>
  );
}

// =========================================================================
// 상세 지표 칩 (스크롤 스트립용 — KR/US 공용)
// =========================================================================
export function MetricChip({ icon, label, value, valueClass = "text-neutral-900 dark:text-neutral-100" }: {
  icon: React.ReactNode; label: string; value: string; valueClass?: string;
}) {
  return (
    <div className="min-w-0 bg-surface-card dark:bg-surface-dark-card border border-neutral-200 dark:border-border-subtle-dark rounded-xl px-2.5 py-1.5 md:px-4 md:py-2.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 md:flex-col md:items-stretch">
      <span className="flex items-center gap-1.5 text-xs font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wide"><span aria-hidden="true" className="shrink-0">{icon}</span>{label}</span>
      <span className={cn("text-sm tabular-nums font-semibold break-words", valueClass)}>{value}</span>
    </div>
  );
}

// =========================================================================
// KPI 카드 (단일값 — KR)
// =========================================================================
export function KpiCard({ label, value, sub, icon, valueColor = "text-neutral-900 dark:text-white" }: {
  label: string; value: string | null; sub: string;
  icon: React.ReactNode; valueColor?: string;
}) {
  if (value === null) return <KpiCardSkeleton />;

  return (
    <div className="relative bg-surface-card dark:bg-surface-dark-card rounded-2xl border border-neutral-200 dark:border-border-subtle-dark overflow-hidden flex min-w-0 flex-col justify-between gap-1.5 p-2.5 md:gap-3 md:p-5">

      <div data-kpi-label className="flex items-center justify-between gap-1">
        <span className="text-xs md:text-xs font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wide leading-tight">{label}<DetailHelp label={label}>{sub}</DetailHelp></span>
        <div data-kpi-icon aria-hidden="true" className="hidden md:block shrink-0 text-neutral-600 dark:text-neutral-400">{icon}</div>
      </div>
      <div data-kpi-value className="min-w-0 text-left">
        <div className={cn("text-[clamp(0.8rem,3.6vw,1.125rem)] md:text-2xl font-semibold tracking-tight tabular-nums break-words", valueColor)}>{value}</div>
      </div>
    </div>
  );
}

// =========================================================================
// KPI 카드 (USD + KRW 이중 표시 — US)
// =========================================================================
export function UsdKpiCard({
  label, mainValue, mainColor = "text-neutral-900 dark:text-white",
  subLabel, subValue, subColor = "text-neutral-800 dark:text-neutral-200",
  icon, loading,
}: {
  label: string; mainValue: string | null; mainColor?: string;
  subLabel: string; subValue: string | null; subColor?: string;
  icon: React.ReactNode; loading: boolean;
}) {
  if (loading || mainValue === null) return <UsdKpiCardSkeleton />;

  return (
    <div className="relative bg-surface-card dark:bg-surface-dark-card border border-neutral-200 dark:border-border-subtle-dark rounded-2xl p-2.5 md:p-5 shadow-none overflow-hidden flex min-w-0 flex-col justify-between gap-1.5 md:gap-3">

      <div data-kpi-label className="flex items-center justify-between gap-1">
        <span className="text-xs md:text-xs font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wide leading-tight">{label}<DetailHelp label={label}>{subLabel}: <b className={subColor}>{subValue}</b></DetailHelp></span>
        <div data-kpi-icon aria-hidden="true" className="hidden md:block shrink-0 text-neutral-600 dark:text-neutral-400">{icon}</div>
      </div>
      <div data-kpi-value className="min-w-0 text-left">
        <div className={cn("text-[clamp(0.8rem,3.6vw,1.125rem)] md:text-2xl font-semibold tracking-tight tabular-nums break-words", mainColor)}>{mainValue}</div>

      </div>
    </div>
  );
}

// =========================================================================
// 주문 내역 탭 액션 바 (체결 / 미체결 공용)
// =========================================================================
export function OrderTabAction({
  viewerTab, setViewerTab,
  ccnlCount, nccsCount,
  isPending,
  onRefresh,
}: {
  viewerTab: "ccnl" | "nccs";
  setViewerTab: (tab: "ccnl" | "nccs") => void;
  ccnlCount: number; nccsCount: number;
  isPending: boolean;
  onRefresh: () => void;
}) {
  const t = useTranslations("balance");
  return (
    <div className="flex items-center gap-1 bg-surface-canvas dark:bg-surface-dark-muted p-1 rounded-xl">
      <TabButton active={viewerTab === "ccnl"} onClick={() => setViewerTab("ccnl")}>
        {t("filledCount", { count: ccnlCount })}
      </TabButton>
      <TabButton active={viewerTab === "nccs"} onClick={() => setViewerTab("nccs")}>
        {t("pendingCount", { count: nccsCount })}
      </TabButton>
      <button
        onClick={onRefresh}
        disabled={isPending}
        className="p-2 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 transition-colors disabled:opacity-40 rounded-lg hover:bg-white dark:hover:bg-surface-dark-elevated"
        title={t("refresh")}
      >
        <RefreshCw size={13} className={cn(isPending && "animate-spin")} />
      </button>
    </div>
  );
}

// =========================================================================
// 주문 섹션 SectionHeader 아이콘
// =========================================================================
export function OrderSectionIcon({ viewerTab }: { viewerTab: "ccnl" | "nccs" }) {
  return viewerTab === "ccnl"
    ? <CheckCircle2 size={16} className="text-emerald-500" />
    : <Clock size={16} className="text-amber-500" />;
}

// =========================================================================
// 자동갱신 / 새로고침 헤더 버튼 그룹
// =========================================================================
export function BalanceHeaderActions({
  autoRefresh, onToggleAutoRefresh,
  isLoading, onRefresh,
  extra,
}: {
  autoRefresh: boolean;
  onToggleAutoRefresh: () => void;
  isLoading: boolean;
  onRefresh: () => void;
  extra?: React.ReactNode;
}) {
  const t = useTranslations("balance");
  return (
    <div data-balance-header-actions className="flex min-w-0 flex-wrap items-center gap-1 md:gap-2 [&>button]:min-h-11 [&>button]:justify-center [&>button]:px-2 md:[&>button]:px-3">
      {extra}
      <button
        type="button"
        aria-label={t("autoRefresh")}
        aria-pressed={autoRefresh}
        onClick={onToggleAutoRefresh}
        className={cn(
          "flex min-h-11 min-w-11 shrink-0 items-center gap-1 px-2 py-2 md:gap-1.5 md:px-3 rounded-lg text-xs md:text-xs font-semibold border transition-colors",
          CONTROL_FOCUS_CLS,
          autoRefresh
            ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800"
            : "bg-surface-card dark:bg-surface-dark-card text-neutral-500 border-neutral-200 dark:border-border-subtle-dark hover:border-neutral-400"
        )}
      >
        <Activity size={13} className={autoRefresh ? "animate-pulse text-emerald-500" : ""} />
        {autoRefresh ? t("autoRefreshOn") : t("autoRefresh")}
      </button>
      <button
        type="button"
        onClick={onRefresh}
        disabled={isLoading}
        aria-label={t("refreshBalance")}
        className={PAGE_ACTION_CLS}
      >
        <RefreshCw size={13} className={isLoading ? "animate-spin" : ""} />
        <span className="hidden md:inline">{t("refresh")}</span>
      </button>
    </div>
  );
}

// =========================================================================
// 손익 방향 헬퍼
// =========================================================================
export function PnlIcon({ positive, size = 15 }: { positive: boolean; size?: number }) {
  return positive ? <ArrowUpRight size={size} /> : <ArrowDownRight size={size} />;
}

export function pnlValueColor(positive: boolean) {
  return positive ? "text-red-500" : "text-emerald-600 dark:text-emerald-400";
}

// =========================================================================
// 스켈레톤 로딩 컴포넌트
// =========================================================================
export function KpiCardSkeleton() {
  return (
    <div data-kpi-skeleton className="relative bg-surface-card dark:bg-surface-dark-card rounded-2xl border border-neutral-200 dark:border-border-subtle-dark overflow-hidden flex min-w-0 flex-col justify-between gap-1.5 p-2.5 md:gap-3 md:p-5">
      <div className="absolute top-0 left-0 right-0 h-0.5 bg-neutral-200 dark:bg-surface-dark-elevated animate-pulse" />
      <div data-kpi-label className="flex items-center justify-between">
        <div className="h-3 w-20 bg-neutral-200 dark:bg-surface-dark-elevated rounded animate-pulse" />
        <div data-kpi-icon className="hidden md:block h-8 w-8 bg-neutral-200 dark:bg-surface-dark-elevated rounded-xl animate-pulse" />
      </div>
      <div data-kpi-value>
        <div className="h-5 w-3/4 md:h-7 md:w-32 bg-neutral-200 dark:bg-surface-dark-elevated rounded-lg animate-pulse mb-2" />
        <div className="h-3 w-24 bg-neutral-200 dark:bg-surface-dark-elevated rounded animate-pulse" />
      </div>
    </div>
  );
}

export function UsdKpiCardSkeleton() {
  return (
    <div data-kpi-skeleton className="relative bg-surface-card dark:bg-surface-dark-card border border-neutral-200 dark:border-border-subtle-dark rounded-2xl p-4 sm:p-5 shadow-none overflow-hidden flex flex-col justify-between gap-3">
      <div className="absolute top-0 left-0 right-0 h-0.5 bg-neutral-200 dark:bg-surface-dark-elevated animate-pulse" />
      <div data-kpi-label className="flex items-center justify-between">
        <div className="h-3 w-20 bg-neutral-200 dark:bg-surface-dark-elevated rounded animate-pulse" />
        <div data-kpi-icon className="hidden md:block h-8 w-8 bg-neutral-200 dark:bg-surface-dark-elevated rounded-xl animate-pulse" />
      </div>
      <div data-kpi-value>
        <div className="h-5 w-3/4 md:h-7 md:w-32 bg-neutral-200 dark:bg-surface-dark-elevated rounded-lg animate-pulse mb-2" />
        <div className="mt-2 pt-2 border-t border-neutral-100 dark:border-border-subtle-dark">
          <div className="h-3 w-24 bg-neutral-200 dark:bg-surface-dark-elevated rounded animate-pulse" />
        </div>
      </div>
    </div>
  );
}

export function ChartSectionSkeleton() {
  return (
    <div className="flex gap-3 md:gap-6 items-center py-3 md:py-8">
      <div className="w-28 h-28 md:w-48 md:h-48 rounded-full bg-surface-canvas dark:bg-surface-dark-muted animate-pulse shrink-0" />
      <div className="flex-1 space-y-3 w-full">
        {[1, 2, 3, 4, 5].map(i => (
          <div key={i} className="flex items-center gap-3">
            <div className="h-3 w-3 rounded-full bg-neutral-200 dark:bg-surface-dark-elevated animate-pulse shrink-0" />
            <div className="h-3 flex-1 bg-neutral-200 dark:bg-surface-dark-elevated rounded animate-pulse" />
            <div className="h-3 w-16 bg-neutral-200 dark:bg-surface-dark-elevated rounded animate-pulse shrink-0" />
          </div>
        ))}
      </div>
    </div>
  );
}

// =========================================================================
// 섹션 패널 래퍼
// =========================================================================
export function SectionPanel({ id, children, className, summary, hasError }: { id?: string; children: React.ReactNode; className?: string; summary?: string; hasError?: boolean }) {
  return (
    <section
      id={id}
      className={cn(
        "bg-surface-card dark:bg-surface-dark-card rounded-2xl border border-neutral-200 dark:border-border-subtle-dark p-2 sm:p-3 md:p-6",
        "animate-in fade-in duration-500",
        className
      )}
    >
      {summary ? <details className="group/section" open={hasError || undefined}><summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-neutral-900 dark:text-neutral-100 [&::-webkit-details-marker]:hidden">{summary}<ChevronDown size={16} className="shrink-0 text-neutral-400 transition-transform group-open/section:rotate-180" /></summary><div className="pt-3">{children}</div></details> : children}
    </section>
  );
}

export function TradingLoadError({ onRetry }: { onRetry: () => void }) {
  const t = useTranslations("balanceView");
  return (
    <SectionPanel id="section-stocks">
      <div className="flex flex-wrap items-center gap-3 p-3">
        <p role="status" className="flex flex-1 items-start gap-2 text-sm font-semibold">
          <AlertCircle size={16} className="mt-0.5 shrink-0 text-red-500" aria-hidden="true" />
          {t("tradingLoadFailed")}
        </p>
        <button type="button" onClick={onRetry} className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-xs font-semibold">
          {t("retry")}
        </button>
      </div>
    </SectionPanel>
  );
}

// =========================================================================
// 테이블 헤더 셀
// =========================================================================
export function TableHeader({ headers }: { headers: { label: string; align?: string }[] }) {
  return (
    <thead>
      <tr className="bg-[#fcfaf7] dark:bg-surface-dark-muted/60 border-b border-neutral-100 dark:border-border-subtle-dark">
        {headers.map(h => (
          <th
            key={h.label}
            className={cn(
              "py-3 px-4 text-xs font-semibold text-neutral-400 uppercase tracking-widest",
              h.align
            )}
          >
            {h.label}
          </th>
        ))}
      </tr>
    </thead>
  );
}
