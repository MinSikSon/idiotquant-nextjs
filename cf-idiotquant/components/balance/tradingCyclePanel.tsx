"use client";

import { useId, useState } from "react";
import { ChevronDown, ChevronRight, Coins, RefreshCw } from "lucide-react";
import type { BudgetState, KrUsCapitalType, TradingActivityState } from "@/lib/features/capital/capitalSlice";
import { LIKES_GROUP_ID } from "@/lib/features/capital/capitalSlice";
import { currentLogGroup, executionTotals, numericValue, stockBudgetProgress } from "@/lib/features/capital/tradingSummary";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { useWon } from "./money";

export default function TradingCyclePanel({ country, capital, activity, budget, tradingActive, groupId, summaryOnly }: {
    country: "KR" | "US";
    capital: KrUsCapitalType;
    activity: TradingActivityState;
    budget?: BudgetState;
    tradingActive: boolean | null;
    groupId?: string;
    summaryOnly?: boolean;
}) {
    const t = useTranslations("balanceTrading.cycle");
    const locale = useLocale();
    const numberLocale = locale === "ko" ? "ko-KR" : locale;
    const won = useWon();
    const panelId = useId();
    const [planExpanded, setPlanExpanded] = useState(false);
    const [expandedPools, setExpandedPools] = useState<Set<string>>(new Set());
    const groups = (capital.groups ?? []).filter(group => group.id !== LIKES_GROUP_ID);
    const stocks = capital.stock_list ?? [];
    const tokens = (items: typeof stocks) => items.reduce((sum, stock) => sum + (numericValue(stock.token) ?? 0), 0);
    const ready = activity.state === "fulfilled";
    const money = (value: number) => country === "KR" ? won(value) : `$${value.toLocaleString(numberLocale, { maximumFractionDigits: 2 })}`;
    const monthly = budget?.state === "fulfilled" ? budget.monthly_budget_krw : capital.refill_plan?.account_monthly_krw ?? numericValue(capital.charge_info?.capital_charge_per_month);
    const assigned = new Map(activity.logs.map(log => [log, currentLogGroup(log, stocks, country)]));
    const unmatched = activity.logs.filter(log => !groups.some(group => group.id === assigned.get(log)));
    const rows = groups.filter(group => !groupId || group.id === groupId).map(group => ({ group, stocks: stocks.filter(stock => stock.group_id === group.id), logs: activity.logs.filter(log => assigned.get(log) === group.id) }));
    const timestamps = activity.logs.map(log => log.ts).filter(ts => Number.isFinite(ts) && ts > 0);
    const date = (ts: number) => new Date(ts).toLocaleDateString(numberLocale, { timeZone: "Asia/Seoul" });
    const logValue = (value: number) => ready ? money(value) : activity.state === "rejected" ? t("loadFailed") : t("loading");

    return (
        <section className="mb-1.5 space-y-1 sm:mb-5 sm:space-y-4" aria-label={t("plan")}>
            {!groupId && <div className="rounded-2xl border border-transparent bg-neutral-50 px-2.5 pb-1.5 dark:bg-neutral-800/40 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-neutral-800 dark:text-neutral-100"><button type="button" onClick={() => setPlanExpanded(value => !value)} aria-expanded={planExpanded} aria-controls={`${panelId}-plan`} className="flex min-h-11 items-center gap-1.5"><Coins size={16} className="text-neutral-900 dark:text-neutral-100" />{t("plan")}<ChevronDown size={13} className={cn("transition-transform", planExpanded && "rotate-180")} /></button></h3>
                </div>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 sm:mt-4 sm:block">
                    <div className="flex items-baseline gap-1.5 sm:block"><p className="text-xs text-neutral-500 dark:text-neutral-400 sm:text-xs"><span className="sm:hidden">{t("totalShort")}</span><span className="hidden sm:inline">{t("totalLong")}</span></p><p className="break-all text-lg font-semibold tracking-tight tabular-nums text-neutral-900 dark:text-neutral-50 sm:mt-1 sm:text-3xl">{won(tokens(stocks.filter(stock => stock.group_id !== LIKES_GROUP_ID)))}</p></div>
                    <div className="flex flex-wrap gap-x-2 gap-y-1 text-xs text-neutral-600 dark:text-neutral-300 sm:mt-3 sm:justify-between sm:text-xs">
                        <span>{t.rich("monthlyBase", { amount: monthly === null ? t("checking") : won(monthly), wide: chunks => <span className="hidden sm:inline">{chunks}</span>, b: chunks => <b className="tabular-nums">{chunks}</b> })}</span>
                        <span>{t.rich("poolCount", { count: groups.length, wide: chunks => <span className="hidden sm:inline">{chunks}</span> })}</span>
                    </div>
                </div>
                <ol id={`${panelId}-plan`} className={cn("mt-2 grid-cols-4 gap-1 border-t border-neutral-300/15 dark:border-neutral-600/15 pt-2 text-center text-xs font-bold text-neutral-900 dark:text-neutral-100 sm:mt-4 sm:pt-3 sm:text-xs", planExpanded ? "grid" : "hidden")}>
                    {[t("step1"), t("step2"), t("step3"), t("step4")].map((step, index) => <li key={step} className="min-w-0"><span className="mb-1 block text-xs opacity-60">0{index + 1}</span>{step}</li>)}
                </ol>
            </div>}

            {!groupId && !summaryOnly && <div className="flex flex-wrap items-baseline justify-between gap-1 pt-0.5 sm:pt-0">
                <h4 className="text-sm font-bold text-neutral-800 dark:text-neutral-100">{t("myPools")}</h4>
                <span className="text-xs text-neutral-500 dark:text-neutral-400"><span className="sm:hidden">{t("tapForDetail")}</span><span className="hidden sm:inline">{t("perStockPoints")}</span></span>
            </div>}
            {!summaryOnly && <div className="grid gap-1.5 sm:gap-3 lg:grid-cols-2">
                {rows.map(row => {
                    const { group } = row;
                    const groupRefill = capital.refill_plan?.groups.find(item => item.group_id === group.id);
                    const sell = group.side === "sell";
                    const fullSell = sell && !group.dca;
                    const active = row.stocks.filter(stock => stock.action === "active");
                    const progress = active.map(stock => ({ stock, budget: stockBudgetProgress(stock, country, capital.frst_bltn_exrt) }));
                    const known = progress.filter(item => item.budget !== null);
                    const closest = [...known].sort((a, b) => b.budget!.percent - a.budget!.percent)[0];
                    const funded = known.filter(item => item.budget!.shares >= 1).length;
                    const paused = tradingActive !== true || group.is_trading_active === false;
                    const status = tradingActive === null ? t("status.checking") : !tradingActive ? t("status.off") : group.is_trading_active === false ? t("status.poolOff") : !active.length ? t("status.waitingStocks") : fullSell ? t("status.fullSell") : funded ? t("status.funded", { count: funded }) : !known.length ? t("status.needQuote") : t("status.saving");
                    const totals = executionTotals(row.logs);
                    const expanded = !!groupId || expandedPools.has(group.id);
                    const detailId = `${panelId}-pool-${encodeURIComponent(group.id)}`;
                    const compactStatus = tradingActive === null ? t("short.checking") : !tradingActive ? t("short.off") : group.is_trading_active === false ? t("status.poolOff") : !active.length ? t("short.waitingStocks") : fullSell ? t("short.fullSell") : funded ? t("short.funded") : !known.length ? t("short.needQuote") : t("short.saving");
                    return (
                        <article key={group.id} className="min-w-0 overflow-hidden rounded-xl border border-neutral-100 bg-surface-card dark:border-neutral-800 dark:bg-surface-dark-card sm:rounded-2xl sm:p-4">
                            {!groupId && <button type="button" aria-expanded={expanded} aria-controls={detailId} aria-label={t(expanded ? "collapseDetail" : "expandDetail", { name: group.name })} onClick={() => setExpandedPools(previous => { const next = new Set(previous); if (next.has(group.id)) next.delete(group.id); else next.add(group.id); return next; })} className="grid min-h-11 w-full grid-cols-[minmax(0,1fr)_auto_auto_auto_14px] items-center gap-x-1.5 px-2.5 py-1 text-left sm:grid-cols-[minmax(0,1fr)_auto_14px] sm:gap-x-2 sm:gap-y-1.5 sm:px-3 sm:py-3">
                                <span className="min-w-0 truncate text-[13px] font-semibold text-neutral-900 dark:text-neutral-100 sm:text-sm" title={group.name}>{group.name}</span>
                                <span className={cn("whitespace-nowrap text-xs font-bold sm:text-xs", sell ? "text-rose-500 dark:text-rose-400" : "text-neutral-900 dark:text-neutral-100")}>{group.dca ? t("dcaPrefix") : t("quantPrefix")}{sell ? (group.dca ? t("sell") : t("short.fullSell")) : t("buy")}</span>
                                <span className="whitespace-nowrap text-xs text-neutral-500 dark:text-neutral-400 sm:col-start-1 sm:row-start-2 sm:text-xs"><span className="sr-only sm:not-sr-only">{t("activeLabel")}</span>{active.length}/{row.stocks.length} · {compactStatus}</span>
                                <span className="whitespace-nowrap text-xs font-bold tabular-nums text-neutral-900 dark:text-neutral-100 sm:col-span-2 sm:col-start-2 sm:row-start-2 sm:justify-self-end sm:text-sm">{won(tokens(row.stocks))}</span>
                                <ChevronDown size={14} className={cn("text-neutral-400 transition-transform sm:col-start-3 sm:row-start-1", expanded && "rotate-180")} />
                            </button>}
                            <div id={detailId} className={cn("border-t border-neutral-100 px-2.5 pb-1.5 dark:border-border-subtle-dark sm:border-0 sm:p-0", !expanded && "hidden")}>
                            {!groupId && <p className="mt-2 break-words text-sm font-bold text-neutral-900 dark:text-neutral-100 sm:mt-3">{group.name}</p>}
                            <div className="mt-2.5 flex flex-wrap items-end justify-between gap-2 sm:mt-4">
                                <div><p className="text-xs text-neutral-500 dark:text-neutral-400">{t("points")}</p><p className="mt-1 break-all text-2xl font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">{won(tokens(row.stocks))}</p></div>
                                <p className="text-xs text-neutral-500 dark:text-neutral-400">{t("groupMonthly", { amount: Number(group.budget_krw) > 0 ? won(group.budget_krw!) : t("accountSplit") })}</p>
                            </div>
                            {groupRefill && <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">{t.rich("lastRefill", { minutes: capital.refill_plan?.period_minutes ?? "", tick: won(groupRefill.per_tick_krw), perStock: won(groupRefill.per_stock_krw), b: chunks => <b className="tabular-nums text-neutral-900 dark:text-neutral-100">{chunks}</b> })}</p>}
                            <div className="mt-3 rounded-xl bg-surface-canvas p-2.5 dark:bg-surface-dark sm:mt-4 sm:p-3">
                                <p className={cn("flex items-center gap-1.5 text-xs font-bold", paused ? "text-neutral-500 dark:text-neutral-400" : "text-neutral-900 dark:text-neutral-100")}><span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", paused ? "bg-neutral-400" : "bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900")} />{status}</p>
                                {fullSell ? <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">{t("fullSellNote")}</p> : closest?.budget ? <>
                                    <div className="mt-3 flex flex-wrap justify-between gap-1 text-xs text-neutral-500 dark:text-neutral-400"><span className="break-words">{t("oneShareBudget", { name: closest.stock.name || closest.stock.symbol })}</span><span>{closest.budget.missing > 0 ? t("needMore", { amount: won(closest.budget.missing) }) : t("budgetShares", { shares: closest.budget.shares.toLocaleString(numberLocale) })}</span></div>
                                    <div role="progressbar" aria-label={t("progressAria", { name: group.name, symbol: closest.stock.symbol })} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(closest.budget.percent)} className="mt-2 h-2 overflow-hidden rounded-full bg-neutral-200 dark:bg-surface-dark-muted"><div className={cn("h-full rounded-full", paused ? "bg-neutral-400" : sell ? "bg-rose-400" : "bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900")} style={{ width: `${closest.budget.percent}%` }} /></div>
                                    <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">{t("orderNote")}{sell ? t("holdLimit") : ""}</p>
                                </> : <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">{active.length ? t("needQuoteNote") : t("waitingNote")}</p>}
                            </div>
                            <dl className="mt-3 grid grid-cols-2 gap-2 sm:mt-4 sm:gap-3">
                                <div className="min-w-0"><dt className="text-xs text-neutral-500 dark:text-neutral-400">{t("buyTotal")}</dt><dd className="mt-1 break-all text-sm font-bold tabular-nums dark:text-neutral-100">{logValue(totals.buy)}</dd></div>
                                <div className="min-w-0"><dt className="text-xs text-neutral-500 dark:text-neutral-400">{t("sellTotal")}</dt><dd className="mt-1 break-all text-sm font-bold tabular-nums dark:text-neutral-100">{logValue(totals.sell)}</dd></div>
                            </dl>
                            {ready && totals.missing > 0 && <p className="mt-2 text-xs text-amber-600 dark:text-amber-400">{t("missingExcluded", { count: totals.missing })}</p>}
                            {(!groupId || (!fullSell && progress.length > 0)) && <div className="mt-3 border-t border-neutral-100 pt-1 dark:border-border-subtle-dark">
                                {!fullSell && progress.length > 0 && <details className="text-xs text-neutral-600 dark:text-neutral-300"><summary className="min-h-11 cursor-pointer py-3 font-medium">{t("perStockSummary", { count: progress.length })}</summary><ul className="space-y-3 pb-3">{progress.map(({ stock, budget: point }) => <li key={stock.symbol} className="flex flex-wrap justify-between gap-1"><span className="break-words">{stock.name || stock.symbol}</span><span className="tabular-nums">{won(numericValue(stock.token) ?? 0)} · {point ? `${Math.round(point.percent)}%` : t("noQuote")}</span></li>)}</ul></details>}
                                {!groupId && <a href={`#trading-pool-${encodeURIComponent(group.id)}`} className="flex min-h-11 items-center justify-between gap-2 text-xs font-bold text-neutral-900 dark:text-neutral-100" aria-label={t("viewSettingsAria", { name: group.name })}>{t("viewSettings")}<ChevronRight size={14} /></a>}
                            </div>}
                            </div>
                        </article>
                    );
                })}
            </div>}
            {!groupId && !summaryOnly && groups.length === 0 && <p className="rounded-xl border border-dashed border-neutral-200 p-5 text-center text-xs text-neutral-500 dark:border-border-subtle-dark dark:text-neutral-400">{t("noPools")}</p>}
            {!groupId && <><div className="text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
                <p>{ready && timestamps.length ? t("range", { from: date(Math.min(...timestamps)), to: date(Math.max(...timestamps)), count: activity.logs.length }) : t("recent")}{t("receiptNote")}</p>
                {unmatched.length > 0 && <p className="mt-1">{t("unmatched", { count: unmatched.length, buy: logValue(executionTotals(unmatched).buy), sell: logValue(executionTotals(unmatched).sell) })}</p>}
                {activity.state === "rejected" && <p role="alert" className="mt-1 text-rose-500">{t("logsFailed")}</p>}
            </div>
            <details className="text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
                <summary className="flex min-h-11 cursor-pointer items-center gap-1.5 py-2 font-medium"><RefreshCw size={12} /> {t("guideSummary")}</summary>
                <p>{t("guide", { currency: country === "US" ? t("usd") : t("krw") })}</p>
            </details></>}
        </section>
    );
}
