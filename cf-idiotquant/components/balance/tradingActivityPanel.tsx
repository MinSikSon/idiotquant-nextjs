"use client";

import { Fragment, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { formatKrw } from "@/i18n/money";
import type { Locale } from "@/i18n/locales";
import styles from "./balanceTheme.module.css";
import { MobileOrderList } from "./mobileOrderList";
import { DetailHelp } from "./detailHelp";
import { RefreshCw, ListFilter } from "lucide-react";
import { currentLogGroup, executionAmount, executionTotals, numericValue } from "@/lib/features/capital/tradingSummary";
import { cn } from "@/lib/utils";
import { KrUsCapitalType, TradingActivityState, TradingLog, LIKES_GROUP_ID } from "@/lib/features/capital/capitalSlice";
import validCorpCode from "@/public/data/validCorpCode.json";

const KR_CODE_TO_NAME: Record<string, string> = Object.fromEntries(
  Object.entries(validCorpCode).map(([name, data]) => [data.stock_code, name])
);
const displayName = (symbol: string, name?: string | null) => {
  const n = (name ?? "").trim();
  if (n && n !== symbol) return n;
  return KR_CODE_TO_NAME[symbol] || symbol;
};

const LOCALE_TAG: Record<Locale, string> = { ko: "ko-KR", en: "en-US", ja: "ja-JP" };
const krwText = (n: number, locale: Locale) => locale === "ko" ? `₩${Math.round(Number(n) || 0).toLocaleString("ko-KR")}` : formatKrw(Number(n) || 0, locale);

const RESULT_TONE_CLS: Record<string, string> = {
  green: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/30 dark:text-emerald-400",
  red: "bg-rose-50 text-rose-600 dark:bg-rose-950/30 dark:text-rose-400",
  neutral: "bg-neutral-100 text-neutral-500 dark:bg-surface-dark-muted dark:text-neutral-400",
};

const dayFormatter = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" });
const timeFormatterFor = (locale: Locale) => new Intl.DateTimeFormat(LOCALE_TAG[locale], { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });

export default function TradingActivityPanel({ country, capital, activity, onRefresh, mobile }: {
  country: "KR" | "US";
  capital: KrUsCapitalType;
  activity: TradingActivityState;
  onRefresh: () => void;
  mobile: boolean;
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

  const stockList = capital?.stock_list ?? [];
  const gmap = new Map((capital?.groups ?? []).filter(g => g.id !== LIKES_GROUP_ID).map(g => [g.id, g]));
  const logs: TradingLog[] = activity?.logs ?? [];
  const loading = activity?.state === "pending";

  const priceUnit = country === "US" ? "$" : "₩";
  const fmtPrice = (v: string | number | undefined) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return "-";
    return `${priceUnit}${n.toLocaleString(tag)}`;
  };

  const query = search.trim().toLowerCase();
  const matchesStock = (name: string, code: string) => `${name} ${code}`.toLowerCase().includes(query);
  const logDay = (log: TradingLog) => Number.isFinite(log.ts)
    ? dayFormatter.format(log.ts) : "";
  const dates = Array.from(new Set(logs.map(logDay).filter(Boolean))).sort().reverse();
  const shownLogs = logs.map(log => {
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
  )).sort((a, b) => (b.log.ts || 0) - (a.log.ts || 0));
  const totals = executionTotals(shownLogs.map(({ log }) => log));
  const empty = !loading && shownLogs.length === 0;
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
  const bold = (chunks: React.ReactNode) => <b>{chunks}</b>;
  const receiptTotals = <><span>{t.rich("buyTotal", { amount: fmtPrice(totals.buy), b: bold })}</span> <span>{t.rich("sellTotal", { amount: fmtPrice(totals.sell), b: bold })}</span></>;
  const receiptHelp = t("receiptHelp");
  return (
    <section aria-label={t("sectionReceipts")}>
      <div data-activity-toolbar>
        <input type="search" aria-label={t("stockOrCode")} placeholder={t("stockOrCode")} value={search} onChange={event => setSearch(event.target.value)} />
        {!mobile && groupSelect}
        <select aria-label={t("sideAria")} value={sideFilter} onChange={event => setSideFilter(event.target.value)}>
          <option value="">{t("sideAll")}</option><option value="buy">{t("buy")}</option><option value="sell">{t("sell")}</option>
        </select>
        {!mobile && dateSelect}
        <div data-activity-actions>
          <span>{t.rich("shownCount", { count: shownLogs.length, b: bold })}</span>{!mobile && receiptTotals}
          {!mobile && <DetailHelp label={t("howToRead")}>{receiptHelp}</DetailHelp>}
          {mobile && <details className={styles.activityFilters}>
            <summary><ListFilter size={14} aria-hidden="true" />{t("filter")}{(groupFilter || dateFilter) && <span aria-label={t("filterOn")}>●</span>}</summary>
            <div>
              {groupSelect}
              {dateSelect}
              <p>{receiptTotals}</p><p>{receiptHelp}</p>
            </div>
          </details>}
          <button type="button" disabled={loading} onClick={onRefresh} className="service-button-quiet" aria-label={t("refreshRecords")} title={t("refreshRecords")}><RefreshCw size={13} className={loading ? "animate-spin" : ""} /></button>
        </div>
      </div>
      {activity.state === "rejected" && <p role="alert" className="px-2 py-1 text-xs text-rose-600 dark:text-rose-400">{t("fetchFailed")}</p>}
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
    </section>
  );
}
