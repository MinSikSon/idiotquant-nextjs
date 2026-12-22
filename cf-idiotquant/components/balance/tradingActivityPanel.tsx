"use client";

import { Fragment, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { formatKrw } from "@/i18n/money";
import type { Locale } from "@/i18n/locales";
import styles from "./balanceTheme.module.css";
import { MobileOrderList } from "./mobileOrderList";
import { DetailHelp } from "./detailHelp";
import { Activity, Clock, RefreshCw, Gauge, Layers, ArrowDownCircle, ArrowUpCircle, ChevronDown, ListFilter, SlidersHorizontal } from "lucide-react";
import { currentLogGroup, executionAmount, executionTotals, numericValue, stockBudgetProgress } from "@/lib/features/capital/tradingSummary";
import { cn } from "@/lib/utils";
import { formatTradingTime } from "@/lib/features/capital/tradingTime";
import { KrUsCapitalType, TradingActivityState, TradingLog, UsCapitalStockItem, LIKES_GROUP_ID } from "@/lib/features/capital/capitalSlice";
import { comparison, failedRules, type LastResult, type RuleFailure, type RuleKey } from "@/lib/features/capital/tradingResult";
import validCorpCode from "@/public/data/validCorpCode.json";

const KR_CODE_TO_NAME: Record<string, string> = Object.fromEntries(
  Object.entries(validCorpCode).map(([name, data]) => [data.stock_code, name])
);
const displayName = (symbol: string, name?: string | null) => {
  const n = (name ?? "").trim();
  if (n && n !== symbol) return n;
  return KR_CODE_TO_NAME[symbol] || symbol;
};

function isWindowOpen(country: "KR" | "US"): boolean {
  const kst = new Date(Date.now() + 9 * 3600_000);
  const h = kst.getUTCHours();
  return country === "KR" ? (h >= 8 && h < 18) : (h >= 21 || h < 6);
}

type T = ReturnType<typeof useTranslations<"balanceActivity">>;
const LOCALE_TAG: Record<Locale, string> = { ko: "ko-KR", en: "en-US", ja: "ja-JP" };
const krwText = (n: number, locale: Locale) => locale === "ko" ? `₩${Math.round(Number(n) || 0).toLocaleString("ko-KR")}` : formatKrw(Number(n) || 0, locale);
const fmtTime = (t: T, value?: string, legacyKst = false) => !value ? t("noRecord") : Number.isFinite(new Date(value).getTime()) ? formatTradingTime(value, legacyKst) : t("timeUnknown");

const RESULT_META: Record<string, { tone: "green" | "amber" | "red" | "neutral" }> = {
  bought: { tone: "green" },
  sold: { tone: "green" },
  insufficient_token: { tone: "amber" },
  condition_fail: { tone: "amber" },
  no_financials: { tone: "amber" },
  sell_no_holding: { tone: "neutral" },
  pdno_unresolved: { tone: "red" },
  no_price: { tone: "red" },
  order_error: { tone: "red" },
};
const RESULT_TONE_CLS: Record<string, string> = {
  green: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/30 dark:text-emerald-400",
  amber: "bg-amber-50 text-amber-600 dark:bg-amber-950/30 dark:text-amber-400",
  red: "bg-rose-50 text-rose-600 dark:bg-rose-950/30 dark:text-rose-400",
  neutral: "bg-neutral-100 text-neutral-500 dark:bg-surface-dark-muted dark:text-neutral-400",
};

function StatusBadge({ lr, compact = false }: { lr?: LastResult; compact?: boolean }) {
  const t = useTranslations("balanceActivity");
  if (!lr?.code) return compact ? <span className="inline-block h-1.5 w-1.5 rounded-full bg-neutral-400" role="img" aria-label={t("waiting")} /> : <span className="text-xs text-neutral-400">{t("waiting")}</span>;
  const meta = RESULT_META[lr.code] ?? { tone: "neutral" as const };
  const label = lr.code in RESULT_META ? t(`result.${lr.code as "bought"}`) : lr.code;
  const detail = [lr.msg, fmtTime(t, lr.at)].filter(Boolean).join(" · ");
  if (compact) return <span title={detail} role="img" aria-label={label} className={cn("inline-block h-1.5 w-1.5 rounded-full", meta.tone === "green" ? "bg-emerald-500" : meta.tone === "amber" ? "bg-amber-400" : meta.tone === "red" ? "bg-rose-500" : "bg-neutral-400")} />;
  return (
    <span title={detail}
      className={cn("inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold whitespace-nowrap", RESULT_TONE_CLS[meta.tone])}>
      {label}
    </span>
  );
}

function StatusDetail({ lr }: { lr?: LastResult }) {
  const t = useTranslations("balanceActivity");
  if (!lr?.code) return null;
  return <div className="mt-1 space-y-1 text-xs text-neutral-500 dark:text-neutral-400">
    <p className="break-words tabular-nums">{t("resultAt", { time: fmtTime(t, lr.at) })}</p>
    {lr.msg && <p className="break-words">{lr.msg}</p>}
  </div>;
}

function Stat({ icon, label, value, hint }: { icon: React.ReactNode; label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-neutral-200 dark:border-border-subtle-dark bg-surface-canvas dark:bg-surface-dark-card px-2.5 py-2 sm:px-3 sm:py-2.5">
      <div className="flex items-center justify-between gap-2 flex-wrap sm:block">
        <div className="flex items-center gap-1.5 text-neutral-500 dark:text-neutral-400 sm:mb-1">
          {icon}
          <span className="text-xs font-bold uppercase tracking-wide">{label}</span>{hint && <DetailHelp label={label}>{hint}</DetailHelp>}
        </div>
        <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-50 tabular-nums leading-snug break-words text-left sm:text-left">{value}</p>
      </div>
    </div>
  );
}

const dayFormatter = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" });
const timeFormatterFor = (locale: Locale) => new Intl.DateTimeFormat(LOCALE_TAG[locale], { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });

export default function TradingActivityPanel({
  country, capital, activity, onRefresh, view, onViewOrders, mobile, onSettings,
}: {
  country: "KR" | "US";
  capital: KrUsCapitalType;
  activity: TradingActivityState;
  onRefresh?: () => void;
  view?: "receipts" | "targets";
  onViewOrders?: () => void;
  mobile?: boolean;
  onSettings?: (id: string, field?: RuleKey) => void;
}) {
  const t = useTranslations("balanceActivity");
  const locale = useLocale() as Locale;
  const tag = LOCALE_TAG[locale];
  const timeFormatter = timeFormatterFor(locale);
  const won = (n: number) => krwText(n, locale);
  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState("");
  const [sideFilter, setSideFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [resultFilter, setResultFilter] = useState("");
  const open = isWindowOpen(country);
  const windowLabel = country === "KR" ? "08:00~18:00 KST" : "21:00~06:00 KST";

  const stockList = capital?.stock_list ?? [];
  const gmap = new Map((capital?.groups ?? []).filter(g => g.id !== LIKES_GROUP_ID).map(g => [g.id, g]));
  const isActiveGroupStock = (s: UsCapitalStockItem) => {
    const g = s.group_id ? gmap.get(s.group_id) : undefined;
    return !!g && g.is_trading_active !== false && s.action === "active";
  };
  const activeStocks = stockList.filter(isActiveGroupStock);
  const activeTokenSum = activeStocks.reduce((acc, s) => acc + Number(s.token ?? 0), 0);
  const activeCount = activeStocks.length;
  const chargeRate = Number(capital?.charge_info?.capital_charge_rate ?? 0);
  const refillIdx = capital?.token_info?.refill_stock_index ?? 0;

  const logs: TradingLog[] = activity?.logs ?? [];
  const loading = activity?.state === "pending";

  const priceUnit = country === "US" ? "$" : "₩";
  const fmtPrice = (v: string | number | undefined) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return "-";
    return `${priceUnit}${n.toLocaleString(tag)}`;
  };

  if (view) {
    const receipts = view === "receipts";
    const query = search.trim().toLowerCase();
    const matchesStock = (name: string, code: string) => `${name} ${code}`.toLowerCase().includes(query);
    const logDay = (log: TradingLog) => Number.isFinite(log.ts)
      ? dayFormatter.format(log.ts) : "";
    const dates = Array.from(new Set(logs.map(logDay).filter(Boolean))).sort().reverse();
    const shownStocks = activeStocks.filter(stock => (
      matchesStock(displayName(stock.symbol, stock.name), stock.symbol) &&
      (!groupFilter || stock.group_id === groupFilter) &&
      (!resultFilter || (stock.last_result?.code || "waiting") === resultFilter)
    ));
    const shownLogs = receipts ? logs.map(log => {
      const code = (country === "KR" ? log.stock_code || log.symbol : log.symbol) || "";
      return {
        log, code, day: logDay(log), name: displayName(code, log.stock_name),
        group: currentLogGroup(log, stockList, country),
      };
    }).filter(({ log, code, day, name, group }) => (
      matchesStock(name, code) &&
      (!groupFilter || group === groupFilter) &&
      (!sideFilter || log.buyOrSell === sideFilter) &&
      (!dateFilter || day === dateFilter)
    )).sort((a, b) => (b.log.ts || 0) - (a.log.ts || 0)) : [];
    const totals = executionTotals(shownLogs.map(({ log }) => log));
    const errors = shownStocks.filter(stock => RESULT_META[stock.last_result?.code ?? ""]?.tone === "red").length;
    const empty = !loading && (receipts ? shownLogs.length === 0 : shownStocks.length === 0);
    const groupSelect = (
      <select aria-label={t("currentGroup")} value={groupFilter} onChange={event => setGroupFilter(event.target.value)}>
        <option value="">{t("currentGroupAll")}</option>
        {Array.from(gmap.values()).map(group => <option key={group.id} value={group.id}>{group.name}</option>)}
      </select>
    );
    const dateSelect = (
      <select aria-label={t("receiptDate")} value={dateFilter} onChange={event => setDateFilter(event.target.value)}>
        <option value="">{t("dateAll")}</option>
        {dates.map(date => <option key={date}>{date}</option>)}
      </select>
    );
    const resultSelect = (
      <select aria-label={t("latestResult")} value={resultFilter} onChange={event => setResultFilter(event.target.value)}>
        <option value="">{t("latestResultAll")}</option><option value="waiting">{t("waiting")}</option>
        {Object.keys(RESULT_META).map(code => <option key={code} value={code}>{t(`result.${code as "bought"}`)}</option>)}
      </select>
    );
    const bold = (chunks: React.ReactNode) => <b>{chunks}</b>;
    const receiptTotals = <><span>{t.rich("buyTotal", { amount: fmtPrice(totals.buy), b: bold })}</span> <span>{t.rich("sellTotal", { amount: fmtPrice(totals.sell), b: bold })}</span></>;
    const receiptHelp = t("receiptHelp");
    return (
      <section aria-label={receipts ? t("sectionReceipts") : t("sectionTargets")}>
        <div data-activity-toolbar>
          <input type="search" aria-label={t("stockOrCode")} placeholder={t("stockOrCode")} value={search} onChange={event => setSearch(event.target.value)} />
          {!mobile && groupSelect}
          {receipts ? <>
            <select aria-label={t("sideAria")} value={sideFilter} onChange={event => setSideFilter(event.target.value)}>
              <option value="">{t("sideAll")}</option><option value="buy">{t("buy")}</option><option value="sell">{t("sell")}</option>
            </select>
            {!mobile && dateSelect}
          </> : resultSelect}
          <div data-activity-actions>
            {receipts ? <>
              <span>{t.rich("shownCount", { count: shownLogs.length, b: bold })}</span>{!mobile && receiptTotals}
              {onViewOrders && <button type="button" onClick={onViewOrders}>{t("viewOrders")}</button>}
              {!mobile && <DetailHelp label={t("howToRead")}>{receiptHelp}</DetailHelp>}
            </> : <>
              <span>{t.rich("lastRunB", { time: fmtTime(t, capital.time_stamp?.current, true), b: bold })}</span>
              {!mobile && <><span>{t.rich("targetsB", { count: shownStocks.length, b: bold })}</span><span>{t.rich("errorsB", { count: errors, b: bold })}</span></>}
            </>}
            {mobile && <details className={styles.activityFilters}>
              <summary><ListFilter size={14} aria-hidden="true" />{t("filter")}{(groupFilter || (receipts && dateFilter)) && <span aria-label={t("filterOn")}>●</span>}</summary>
              <div>
                {groupSelect}
                {receipts ? dateSelect : <span>{t("targetsLine", { count: shownStocks.length, errors })}</span>}
                {receipts && <><p>{receiptTotals}</p><p>{receiptHelp}</p></>}
              </div>
            </details>}
            {onRefresh && <button type="button" disabled={loading} onClick={onRefresh} className="service-button-quiet" aria-label={t("refreshRecords")} title={t("refreshRecords")}><RefreshCw size={13} className={loading ? "animate-spin" : ""} /></button>}
          </div>
        </div>
        {receipts && activity.state === "rejected" && <p role="alert" className="px-2 py-1 text-xs text-rose-600 dark:text-rose-400">{t("fetchFailed")}</p>}
        {!receipts ? (
          <div className={styles.results} data-editable={!!onSettings}>
            <div className={cn(styles.resultRow, styles.mobileColumns)}>
              <span>{t("colStock")}</span>
              <span className="hidden lg:block">{t("colGroup")}</span>
              <span>{t("status")}</span>
              <span>{t("comparison")}</span>
              <span>{t("gap")}</span>
              <span className="hidden lg:block">{t("resultTimeKst")}</span>
              <span className="hidden lg:block">{t("colPointsWon")}</span>
              {onSettings && <span>{t("settings")}</span>}
            </div>
            {empty && <p className="p-3 text-sm">{t("noTargetsShown")}</p>}
            {shownStocks.map(stock => {
              const lr = stock.last_result;
              const name = displayName(stock.symbol, stock.name);
              const group = gmap.get(stock.group_id ?? "");
              const failures = failedRules(lr);
              const first = failures[0];
              const ncav = numericValue(stock.ncavRatio);
              const describe = (failure: RuleFailure, compact = false) => {
                const item = comparison(failure, compact);
                return { ...item, metric: failure.key === "portfolio_weight" ? t("weight") : item.metric,
                  gap: item.gap === "=" ? t("equal") : item.gap };
              };
              const main = first && describe(first, true);
              const summary = first?.key === "exclude_call_warrants" ? t("warrantFailure")
                : main ? <>{main.metric} <b>{main.actual}</b> / {main.operator}{main.threshold}</>
                : lr?.code === "condition_fail" ? lr.msg || t("missingValues")
                : ncav === null ? "—" : `NCAV ${ncav.toFixed(2)}×`;
              return <div key={stock.symbol} className="relative">
                <details>
                  <summary className={styles.resultRow}>
                    <b title={name}>{name}</b>
                    <span className="hidden lg:block">{group?.name}</span>
                    <span>{mobile && (lr?.code === "condition_fail" || lr?.code === "bought" || lr?.code === "sold")
                      ? <b className={lr.code === "condition_fail" ? styles.miss : styles.order}>{t(lr.code === "condition_fail" ? "miss" : lr.code === "bought" ? "buy" : "sell")}</b>
                      : <StatusBadge lr={lr} />}</span>
                    <span>{summary}</span>
                    <strong className={main ? "text-brand-ink" : undefined}>{main?.gap ?? "—"}{failures.length > 1 && <sup> +{failures.length - 1}</sup>}</strong>
                    <span className="hidden lg:block">{lr?.at ? fmtTime(t, lr.at).replace(/ KST$/, "") : "—"}</span>
                    <span className="hidden lg:block">{won(stock.token ?? 0)}</span>
                  </summary>
                  <div className="space-y-1 break-words bg-[var(--service-panel-alt)] px-2 py-2 text-xs">
                    <p><b>{name}</b> · {stock.symbol} · {group?.name} · {fmtTime(t, lr?.at)}</p>
                    {failures.map(failure => {
                      const item = describe(failure);
                      if (failure.key === "exclude_call_warrants") return <p key={failure.key}>{t("warrantFailure")}</p>;
                      return <p key={failure.key}>{item.metric} <b>{item.actual}</b> / {item.operator} {item.threshold} · {t("gap")} {item.gap}</p>;
                    })}
                    {lr?.code && <StatusBadge lr={lr} />}
                    {lr?.msg && (!main || failures.some(failure => failure.actual == null && failure.key !== "exclude_call_warrants")) && <p>{lr.msg}</p>}
                    {lr?.code === "condition_fail" && !main && <p>{t("missingValues")}</p>}
                    <p>{lr?.code === "condition_fail"
                      ? `${t("currentPoints")} ${won(stock.token ?? 0)}`
                      : t("pointsLine", { ncav: ncav === null ? "—" : `${ncav.toFixed(2)}×`, amount: won(stock.token ?? 0) })}</p>
                  </div>
                </details>
                {group && onSettings && <button type="button" className={cn(styles.resultSettings, "service-button-quiet")}
                  aria-label={`${name} · ${group.name} · ${t("groupSettings")}`}
                  onClick={() => onSettings(group.id, first?.key ?? (lr?.code === "condition_fail" && country === "KR" ? "ncav_ratio" : undefined))}>
                  <span><SlidersHorizontal size={15} /><b className="hidden lg:inline">{t("groupSettings")}</b></span>
                </button>}
              </div>;
            })}
          </div>
        ) : <>
          <MobileOrderList className="lg:hidden"
            emptyMessage={loading ? t("loadingRecords") : t("noRecords")}
            columns={[t("mobileColReceipt1"), t("mobileColReceipt2")]}
            orders={shownLogs.map(({ log, code, day, name, group }, index) => {
              const points = numericValue(log.remaining_token);
              const amount = executionAmount(log);
              return {
                id: `${log.ts}-${code}-${index}`,
                name,
                code: name !== code ? code : undefined,
                buy: log.buyOrSell === "buy" ? true : log.buyOrSell === "sell" ? false : undefined,
                side: log.buyOrSell === "buy" ? t("buy") : log.buyOrSell === "sell" ? t("sell") : t("unconfirmed"),
                time: Number.isFinite(log.ts) ? `${day ?? ""} ${timeFormatter.format(log.ts)}`.trim() : "—",
                price: fmtPrice(log.stck_prpr),
                quantity: log.ORD_QTY == null ? "—" : t("shares", { count: Number(log.ORD_QTY) }),
                details: [
                  { label: t("currentGroup"), value: gmap.get(group ?? "")?.name ?? t("unconfirmed") },
                  { label: t("orderAmount"), value: amount === null ? t("unconfirmed") : fmtPrice(amount) },
                  { label: t("pointsBefore"), value: points === null ? t("noRecord") : won(points) },
                ],
              };
            })}
          />
        <div className="hidden overflow-x-auto lg:block" role="region" aria-label={t("tableReceipts")} tabIndex={0}>
          <table className="w-full min-w-[680px] text-left">
            <thead><tr>{[t("colTimeKst"), t("colStock"), t("colGroupCurrent"), t("colSide"), t("colQty"), t("basePrice"), t("orderAmount"), t("pointsBeforeWon")].map((label, index) => <th key={label} scope="col" className={index >= 4 ? "text-right" : undefined}>{label}</th>)}</tr></thead>
            <tbody className="divide-y divide-[var(--service-line)]">
              {empty && <tr><td colSpan={8} className="p-3 text-center text-sm">{t("noRecords")}</td></tr>}
              {loading && shownLogs.length === 0 && <tr><td colSpan={8} className="p-3 text-center text-sm">{t("loading")}</td></tr>}
              {shownLogs.map(({ log, code, day, name, group }, index) => {
                const timestamp = Number.isFinite(log.ts) ? timeFormatter.format(log.ts) : "—";
                const amount = executionAmount(log);
                const points = numericValue(log.remaining_token);
                const side = log.buyOrSell === "sell" ? t("sellReceipt") : log.buyOrSell === "buy" ? t("buyReceipt") : t("unconfirmed");
                return <Fragment key={`${code}-${log.ts}-${index}`}>
                  {day && (index === 0 || day !== shownLogs[index - 1].day) && <tr><th colSpan={8} className="bg-[var(--service-canvas)]">{day}</th></tr>}
                  <tr>
                    <td className="whitespace-nowrap">{timestamp}</td>
                    <td><b>{name || "—"}</b> {code && code !== name && <span className="text-xs text-neutral-400">{code}</span>}</td>
                    <td>{gmap.get(group ?? "")?.name ?? t("unconfirmed")}</td>
                    <td><span className={cn("rounded px-1 py-0.5 text-xs font-semibold", RESULT_TONE_CLS[log.buyOrSell === "sell" ? "red" : log.buyOrSell === "buy" ? "green" : "neutral"])}>{side}</span></td>
                    <td className="text-right">{log.ORD_QTY ?? "—"}</td>
                    <td className="text-right">{fmtPrice(log.stck_prpr)}</td>
                    <td className="text-right font-semibold">{amount === null ? t("unconfirmed") : fmtPrice(amount)}</td>
                    <td className="text-right">{points === null ? t("noRecord") : won(points)}</td>
                  </tr>
                </Fragment>;
              })}
            </tbody>
          </table>
        </div>
        </>}
      </section>
    );
  }

  return (
    <div>
      <div className={cn(
        "flex items-center gap-2 rounded-xl border px-2.5 py-2 mb-2 md:gap-3 md:px-4 md:py-3 md:mb-4",
        open
          ? "border-neutral-300 dark:border-neutral-600/40 bg-neutral-100 dark:bg-neutral-800/20"
          : "border-neutral-200 dark:border-border-subtle-dark bg-surface-canvas dark:bg-surface-dark-card"
      )}>
        <span className="relative flex h-2.5 w-2.5 shrink-0">
          {open && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 opacity-60" />}
          <span className={cn("relative inline-flex rounded-full h-2.5 w-2.5", open ? "bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900" : "bg-neutral-400")} />
        </span>
        <div className="flex-1 min-w-0">
          <p className={cn("text-sm font-semibold", open ? "text-neutral-900 dark:text-neutral-100" : "text-neutral-500 dark:text-neutral-400")}>
            {open ? t("windowOpen") : t("windowClosed")}
          </p>
          <p className="text-xs text-neutral-400 mt-0.5">{t("schedule", { country, window: windowLabel })}</p>
        </div>
        {onRefresh && (
          <button
            onClick={onRefresh}
            className="min-h-11 sm:min-h-0 shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-neutral-500 dark:text-neutral-400 bg-surface-card dark:bg-surface-dark border border-neutral-200 dark:border-border-subtle-dark hover:border-neutral-300/50 dark:hover:border-neutral-600/50 transition-colors"
          >
            <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
            {t("refresh")}
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2.5 mb-2 md:mb-4">
        <Stat icon={<Clock size={12} />} label={t("lastRun")} value={fmtTime(t, capital?.time_stamp?.current, true)} />
        <Stat icon={<Gauge size={12} />} label={t("chargeRate")} value={`${won(chargeRate)}`} hint={t("chargeHint")} />
        <Stat icon={<Layers size={12} />} label={t("activePointsTotal")} value={won(activeTokenSum)} hint={t("activeHint", { count: activeCount })} />
        <Stat icon={<Activity size={12} />} label={t("refillIndex")} value={`${refillIdx} / ${stockList.length}`} hint={t("refillHint")} />
      </div>

      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 mb-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-neutral-900 dark:text-neutral-100">{t("targetsTitle")}</p>
        <p className="text-xs font-bold text-neutral-400">{t("activeGroupCount", { count: activeCount })}</p>
      </div>
      <div className="mb-2 space-y-1 sm:hidden">
        {activeStocks.length === 0 && <p className="rounded-xl border border-neutral-200 p-4 text-xs text-neutral-500 dark:border-border-subtle-dark">{t("noTargets")}</p>}
        {activeStocks.map((stock, index) => {
          const group = stock.group_id ? gmap.get(stock.group_id) : undefined;
          const point = stockBudgetProgress(stock, country, capital.frst_bltn_exrt);
          const unitKrw = point?.unitKrw ?? null;
          const points = point?.points ?? 0;
          const progress = point?.percent ?? 0;
          return <details key={`${stock.symbol}-${index}`} className="group/stock min-w-0 rounded-xl border border-neutral-200 px-3 dark:border-border-subtle-dark">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-neutral-500 dark:focus-visible:ring-neutral-400 [&::-webkit-details-marker]:hidden">
              <span className="min-w-0 flex-1 truncate text-sm font-bold">{displayName(stock.symbol, stock.name)}</span>
              <span className="shrink-0"><StatusBadge lr={stock.last_result} compact /></span>
              <span className="shrink-0 whitespace-nowrap text-xs font-bold tabular-nums text-neutral-900 dark:text-neutral-100">{won(stock.token ?? 0)}</span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-neutral-400 transition-transform group-open/stock:rotate-180" aria-hidden="true" />
            </summary>
            <div className="pb-3 pt-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0"><p className="break-words text-sm font-bold">{displayName(stock.symbol, stock.name)}</p><p className="mt-0.5 break-words text-xs text-neutral-500 dark:text-neutral-400">{group?.name ?? "—"} · {t(group?.dca ? (group?.side === "sell" ? "kind.fixedSell" : "kind.fixedBuy") : (group?.side === "sell" ? "kind.normalSell" : "kind.normalBuy"))}</p></div>
              <StatusBadge lr={stock.last_result} />
            </div>
            <StatusDetail lr={stock.last_result} />
            <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2 text-xs"><span className="text-neutral-500 dark:text-neutral-400">{t("currentPoints")}</span><strong className="break-all text-base tabular-nums text-neutral-900 dark:text-neutral-100">{won(stock.token ?? 0)}</strong></div>
            {group?.dca && unitKrw !== null && <div className="mt-2">
              <div className="flex flex-wrap justify-between gap-1 text-xs text-neutral-500 dark:text-neutral-400"><span>{t("oneShare")}</span><span>{points >= unitKrw ? t("shareBudget", { count: Math.floor(points / unitKrw) }) : t("moreNeeded", { amount: won(unitKrw - points) })}</span></div>
              <div role="progressbar" aria-label={t("oneShareAria", { name: displayName(stock.symbol, stock.name) })} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)} className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-neutral-100 dark:bg-surface-dark-muted"><div className="h-full rounded-full bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900" style={{ width: `${progress}%` }} /></div>
              <p className="mt-1 text-xs text-neutral-400">{t("savedQuote")}{group.side === "sell" ? t("sellLimit") : t("qtyMayDiffer")}</p>
            </div>}
            <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">NCAV {Number.isFinite(Number(stock.ncavRatio)) ? `${Number(stock.ncavRatio).toFixed(2)}x` : "—"}</p>
            </div>
          </details>;
        })}
      </div>
      <div className="hidden sm:block overflow-x-auto rounded-xl border border-neutral-200 dark:border-border-subtle-dark mb-4">
        <table className="w-full text-sm text-left min-w-[500px]">
          <thead>
            <tr className="bg-[#fcfaf7] dark:bg-surface-dark border-b border-neutral-100 dark:border-border-subtle-dark">
              {[t("colStock"), t("colGroup"), t("colStatus"), "NCAV", t("colBudget")].map((h, i) => (
                <th key={h} className={cn("px-3 py-2 text-xs font-bold text-neutral-400 uppercase tracking-wider", i >= 3 && "text-right")}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-50 dark:divide-border-subtle-dark/40">
            {activeStocks.length === 0 ? (
              <tr><td colSpan={5} className="px-3 py-8 text-center text-xs text-neutral-400">{t("noTargetsHint")}</td></tr>
            ) : (
              activeStocks.map((s, i) => {
                const nm = displayName(s.symbol, s.name);
                const grp = s.group_id ? gmap.get(s.group_id) : undefined;
                const ncav = Number(s.ncavRatio);
                return (
                  <tr key={`${s.symbol}-${i}`} className="hover:bg-surface-canvas dark:hover:bg-surface-dark-card/50">
                    <td className="px-3 py-2">
                      <p className="text-xs font-bold text-neutral-800 dark:text-neutral-100 truncate max-w-[120px]">{nm}</p>
                      {nm !== s.symbol && <p className="text-xs text-neutral-400 tabular-nums">{s.symbol}</p>}
                    </td>
                    <td className="px-3 py-2">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-600 dark:bg-emerald-950/30 dark:text-emerald-400 truncate max-w-[90px]">
                        {grp?.name ?? "-"}
                      </span>
                    </td>
                    <td className="px-3 py-2"><StatusBadge lr={s.last_result} /><StatusDetail lr={s.last_result} /></td>
                    <td className="px-3 py-2 text-right text-xs text-neutral-600 dark:text-neutral-300 tabular-nums">{Number.isFinite(ncav) ? `${ncav.toFixed(2)}x` : "-"}</td>
                    <td className="px-3 py-2 text-right text-xs font-bold text-neutral-800 dark:text-neutral-100 tabular-nums">{won(s.token ?? 0)}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <p className="text-xs font-semibold uppercase tracking-wider text-neutral-900 dark:text-neutral-100 mb-2">{t("receiptsTitle")}</p>
      <details className="mb-3 text-xs text-neutral-500 dark:text-neutral-400">
        <summary className="min-h-11 cursor-pointer py-3 font-medium">{t("receiptDiffSummary")}</summary>
        <p className="pb-3 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">{t("receiptDiffBody")}</p>
      </details>
      {activity.state === "rejected" && <p role="alert" className="mb-2 text-xs text-rose-500">{t("rejectedFetch")}</p>}
      <div className="space-y-1 sm:hidden">
        {logs.length === 0 && <p className="rounded-xl border border-neutral-200 p-4 text-xs text-neutral-500 dark:border-border-subtle-dark">{loading ? t("loading") : t("noOrders")}</p>}
        {logs.map((log, index) => {
          const amount = executionAmount(log);
          const remaining = numericValue(log.remaining_token);
          const sell = log.buyOrSell === "sell";
          const name = country === "US" ? log.symbol : log.stock_name || log.stock_code || log.symbol;
          return <details key={`${log.ts}-${index}`} className="group/order min-w-0 rounded-xl border border-neutral-200 px-3 dark:border-border-subtle-dark">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-neutral-500 dark:focus-visible:ring-neutral-400 [&::-webkit-details-marker]:hidden">
              <span className="min-w-0 flex-1 truncate text-sm font-bold">{name || "—"}</span>
              <span className={cn("shrink-0 text-xs font-bold", sell ? "text-rose-500" : "text-neutral-900 dark:text-neutral-100")}>{sell ? t("sell") : t("buy")}</span>
              <span className="shrink-0 whitespace-nowrap text-xs font-bold tabular-nums">{amount === null ? t("unconfirmed") : fmtPrice(amount)}</span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-neutral-400 transition-transform group-open/order:rotate-180" aria-hidden="true" />
            </summary>
            <div className="pb-3 pt-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0"><p className="break-words text-sm font-bold">{name || "—"}</p><p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">{Number.isFinite(log.ts) ? new Date(log.ts).toLocaleString(tag, { timeZone: "Asia/Seoul", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—"}</p></div>
              <span className={cn("shrink-0 rounded-md px-2 py-1 text-xs font-bold", sell ? "bg-rose-50 text-rose-600 dark:bg-rose-950/30" : "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/30")}>{sell ? t("sellReceipt") : t("buyReceipt")}</span>
            </div>
            <dl className="mt-2 space-y-1 text-xs">
              <div className="flex flex-wrap justify-between gap-2"><dt className="text-neutral-500 dark:text-neutral-400">{t("orderAmount")}</dt><dd className="break-all text-sm font-bold tabular-nums">{amount === null ? t("unconfirmed") : fmtPrice(amount)}</dd></div>
              <div className="flex flex-wrap justify-between gap-2"><dt className="text-neutral-500 dark:text-neutral-400">{t("qtyTimesPrice")}</dt><dd className="break-all tabular-nums">{t("sharesTimesPrice", { count: Number(log.ORD_QTY ?? 0), price: fmtPrice(log.stck_prpr) })}</dd></div>
              <div className="flex flex-wrap justify-between gap-2 border-t border-neutral-100 pt-2 dark:border-border-subtle-dark"><dt className="text-neutral-500 dark:text-neutral-400">{t("pointsBeforeKrw")}</dt><dd className="break-all font-bold tabular-nums">{remaining === null ? t("noBalance") : won(remaining)}</dd></div>
            </dl>
            </div>
          </details>;
        })}
      </div>
      <div className="hidden sm:block overflow-x-auto rounded-xl border border-neutral-200 dark:border-border-subtle-dark">
        <table className="w-full text-sm text-left min-w-[460px]">
          <thead>
            <tr className="bg-[#fcfaf7] dark:bg-surface-dark border-b border-neutral-100 dark:border-border-subtle-dark">
              {[t("colTime"), t("colStock"), t("colSide"), t("colQty"), t("basePrice"), t("orderAmount"), t("pointsBeforeWon")].map((h, i) => (
                <th key={h} className={cn("px-3 py-2 text-xs font-bold text-neutral-400 uppercase tracking-wider", i >= 3 && "text-right")}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-50 dark:divide-border-subtle-dark/40">
            {loading && logs.length === 0 ? (
              <tr><td colSpan={7} className="px-3 py-8 text-center text-xs text-neutral-400">{t("loading")}</td></tr>
            ) : logs.length === 0 ? (
              <tr><td colSpan={7} className="px-3 py-8 text-center text-xs text-neutral-400">{t("noOrders")}</td></tr>
            ) : (
              logs.map((l, i) => {
                const amount = executionAmount(l);
                const remaining = numericValue(l.remaining_token);
                const sell = (l.buyOrSell ?? "") === "sell";
                const name = country === "US" ? (l.symbol ?? "-") : (l.stock_name ?? l.symbol ?? "-");
                const code = country === "US" ? (l.symbol ?? "") : (l.stock_code ?? "");
                const ts = Number.isFinite(l.ts) ? new Date(l.ts).toLocaleString(tag, { timeZone: "Asia/Seoul", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }) : "-";
                return (
                  <tr key={`${code}-${l.ts}-${i}`} className="hover:bg-surface-canvas dark:hover:bg-surface-dark-card/50">
                    <td className="px-3 py-2 text-xs text-neutral-400 tabular-nums whitespace-nowrap">{ts}</td>
                    <td className="px-3 py-2">
                      <p className="text-xs font-bold text-neutral-800 dark:text-neutral-100 truncate max-w-[120px]">{name}</p>
                      {code && <p className="text-xs text-neutral-400 tabular-nums">{code}</p>}
                    </td>
                    <td className="px-3 py-2">
                      <span className={cn(
                        "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold",
                        sell
                          ? "bg-rose-50 text-rose-600 dark:bg-rose-950/30 dark:text-rose-400"
                          : "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/30 dark:text-emerald-400"
                      )}>
                        {sell ? <ArrowDownCircle size={11} /> : <ArrowUpCircle size={11} />}
                        {sell ? t("sell") : t("buy")}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right text-xs font-bold text-neutral-800 dark:text-neutral-100 tabular-nums">{t("shares", { count: Number(l.ORD_QTY ?? 0) })}</td>
                    <td className="px-3 py-2 text-right text-xs text-neutral-600 dark:text-neutral-300 tabular-nums">{fmtPrice(l.stck_prpr)}</td>
                    <td className="px-3 py-2 text-right text-xs font-bold tabular-nums whitespace-nowrap">{amount === null ? t("unconfirmed") : fmtPrice(amount)}</td>
                    <td className="px-3 py-2 text-right text-xs tabular-nums whitespace-nowrap">{remaining === null ? <span className="text-neutral-400">{t("noBalance")}</span> : <span className="font-bold text-neutral-900 dark:text-neutral-100">{won(remaining)}</span>}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
