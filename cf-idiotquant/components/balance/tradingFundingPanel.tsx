"use client";

import { useId, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useWon } from "./money";
import { Clock3, Wallet, Zap } from "lucide-react";
import type { KrUsCapitalType } from "@/lib/features/capital/capitalSlice";
import { fundingMetrics, refillBuckets, refillWindowOpen, type TradingCash } from "@/lib/features/capital/fundingInsights";
import { DetailHelp } from "./detailHelp";
import { useClientClock } from "@/lib/utils/clientClock";
import { cn } from "@/lib/utils";


export default function TradingFundingPanel({ country, capital, cash, tradingActive, live }: {
    country: "KR" | "US";
    capital: KrUsCapitalType;
    cash: TradingCash;
    tradingActive: boolean | null;
    live: boolean;
}) {
    const t = useTranslations("balanceFunding");
    const locale = useLocale();
    const dateLocale = locale === "ko" ? "ko-KR" : locale;
    const won = useWon();
    const pct = (value: number | null) => value === null ? "—" : value > 0 && value < 0.01 ? "<0.01%" : `${value.toLocaleString(dateLocale, { maximumFractionDigits: 2 })}%`;
    const time = (at: number) => new Date(at).toLocaleTimeString(dateLocale, { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hour12: false });
    const chartId = useId();
    const now = useClientClock(30000);
    const [range, setRange] = useState<60 | 1440>(60);
    const observedAt = now || capital.refill_plan?.at || 0;
    const history = (capital.refill_history ?? []).filter(tick => Number.isFinite(tick.at) && tick.at <= observedAt && tick.buy_krw >= 0 && tick.sell_krw >= 0);
    const latest = [...history].sort((a, b) => b.at - a.at)[0];
    const metrics = fundingMetrics(capital, cash.krw);
    const buckets = refillBuckets(history, observedAt, range);
    const buyTotal = buckets.reduce((sum, bucket) => sum + bucket.buy, 0);
    const sellTotal = buckets.reduce((sum, bucket) => sum + bucket.sell, 0);
    const tickCount = buckets.reduce((sum, bucket) => sum + bucket.count, 0);
    const max = Math.max(1, ...buckets.map(bucket => bucket.buy + bucket.sell));
    const maxLabel = Math.max(...buckets.map(bucket => bucket.buy + bucket.sell));
    const inWindow = refillWindowOpen(country, observedAt);
    const ageMinutes = latest ? Math.max(0, Math.floor((observedAt - latest.at) / 60000)) : null;
    const enabled = tradingActive === true && inWindow;
    const status = tradingActive === null ? t("st.checking") : !tradingActive ? t("st.off") : !inWindow ? t("st.outside") : metrics.hasPlan && !capital.refill_plan?.groups.length ? t("st.noTargets") : metrics.hasPlan && metrics.buyPerTick + metrics.sellPerTick === 0 ? t("st.zero") : latest && ageMinutes !== null && ageMinutes <= 10 ? t("st.recent") : t("st.waiting");
    const cashValue = cash.amount === null ? cash.state === "rejected" ? t("cashFailed") : t("cashChecking") : cash.currency === "USD" ? `$${cash.amount.toLocaleString(dateLocale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : won(cash.amount);
    const ratioWidth = Math.max(0, Math.min(100, metrics.budgetRatio ?? 0));
    const budgetKnown = capital.state === "fulfilled" || (capital.state === "pending" && capital.stock_list.length > 0);
    const budgetLabel = capital.state === "rejected" ? t("lookupFailed") : t("checking");
    const unit = range === 60 ? t("unit5") : t("unit1h");

    return (
        <section className="mb-1.5 space-y-1.5 sm:mb-5 sm:space-y-4 rounded-2xl border border-neutral-200 bg-surface-card p-2 dark:border-border-subtle-dark dark:bg-surface-dark-card sm:p-5" aria-label={t("aria")}>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-1 text-xs sm:gap-2 sm:text-sm font-bold text-neutral-900 dark:text-neutral-100"><Zap size={16} className="text-neutral-900 dark:text-neutral-100" /><span className="sm:hidden">{t("titleShort")}</span><span className="hidden sm:inline">{t("titleLong")}</span><DetailHelp label={t("helpLabel")}>{t("help", { period: metrics.period })}</DetailHelp></h3>
            </div>

            <div className="grid gap-1.5 sm:gap-4 lg:grid-cols-2">
                <div className="min-w-0 rounded-xl bg-surface-canvas p-2 sm:p-4 dark:bg-surface-dark">
                    <p className="flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400"><Wallet size={13} /> {country === "KR" ? t("cashKr") : t("cashUs")}{cash.state === "pending" && t("refreshing")}</p>
                    <p className="mt-1 sm:mt-2 break-words text-lg sm:text-2xl font-semibold tabular-nums text-neutral-900 dark:text-neutral-50">{cashValue}</p>
                    <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">{country === "US" ? cash.krw === null ? t("usdWait") : t("krwEquiv", { krw: won(cash.krw), rate: won(cash.rate!) }) : t("krBasis")}</p>
                    <div className="mt-2.5 border-t border-neutral-200 pt-2.5 sm:mt-4 sm:pt-4 dark:border-border-subtle-dark">
                        <div className="flex flex-wrap items-center justify-between gap-1">
                            <h4 className="flex items-center text-xs font-bold text-neutral-800 dark:text-neutral-100">{t("remaining")}<DetailHelp label={t("remainingLabel")}>{t("remainingHelp")}</DetailHelp></h4>
                            <span className="text-xs text-neutral-500 dark:text-neutral-400">{budgetKnown ? t("poolsStocks", { pools: metrics.budgetPools, stocks: metrics.budgetStocks }) : budgetLabel}</span>
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                            <p className="min-w-0 break-all text-xl sm:text-2xl font-semibold tracking-tight tabular-nums text-neutral-900 dark:text-neutral-50">{budgetKnown ? won(metrics.budgetTotal) : budgetLabel}</p>
                            <p className="text-xl font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">{budgetKnown ? pct(metrics.budgetRatio) : "—"}<span className="ml-1 text-xs font-normal text-neutral-500 dark:text-neutral-400">{t("perCash")}</span></p>
                        </div>
                        <div role="img" aria-label={t("ratioAria", { value: budgetKnown ? pct(metrics.budgetRatio) : t("checking") })} className="mt-2 flex h-2 overflow-hidden rounded-full bg-neutral-200 dark:bg-surface-dark-muted sm:mt-3">
                            {budgetKnown && <><div className="h-full bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900" style={{ width: `${metrics.budgetTotal > 0 ? ratioWidth * metrics.budgetBuy / metrics.budgetTotal : 0}%` }} /><div className="h-full bg-rose-400" style={{ width: `${metrics.budgetTotal > 0 ? ratioWidth * metrics.budgetSell / metrics.budgetTotal : 0}%` }} /></>}
                        </div>
                        <details className="mt-1 text-xs text-neutral-500 dark:text-neutral-400"><summary className="min-h-11 cursor-pointer py-3 font-medium">{t("composition")}</summary><dl className="grid grid-cols-2 gap-2 text-xs">
                            <div className="min-w-0 rounded-lg bg-surface-card/70 p-2 dark:bg-surface-dark-card"><dt className="text-xs text-neutral-900 dark:text-neutral-100">{t("buyBudget")}</dt><dd className="mt-1 break-all font-bold tabular-nums dark:text-neutral-100">{budgetKnown ? won(metrics.budgetBuy) : "—"}</dd><dd className="mt-1 text-xs tabular-nums text-neutral-500 dark:text-neutral-400">{t("ofCash", { value: budgetKnown ? pct(metrics.budgetBuyRatio) : "—" })}</dd></div>
                            <div className="min-w-0 rounded-lg bg-surface-card/70 p-2 dark:bg-surface-dark-card"><dt className="text-xs text-rose-500 dark:text-rose-400">{t("sellBudget")}</dt><dd className="mt-1 break-all font-bold tabular-nums dark:text-neutral-100">{budgetKnown ? won(metrics.budgetSell) : "—"}</dd><dd className="mt-1 text-xs tabular-nums text-neutral-500 dark:text-neutral-400">{t("ofCash", { value: budgetKnown ? pct(metrics.budgetSellRatio) : "—" })}</dd></div>
                        </dl></details>
                        {budgetKnown && metrics.budgetRatio !== null && metrics.budgetRatio > 100 && <p className="mt-1 text-xs font-bold text-neutral-900 dark:text-neutral-100">{t("over", { amount: won(metrics.budgetTotal - cash.krw!) })}</p>}
                    </div>
                    <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-neutral-200 pt-3 text-xs dark:border-border-subtle-dark">
                        <p className="text-neutral-500 dark:text-neutral-400">{t("monthlyPlan")}</p>
                        <p className="flex flex-wrap gap-x-1 font-bold tabular-nums dark:text-neutral-100"><span>{metrics.hasPlan ? won(metrics.buyMonthly) : t("waitingConfirm")}</span><span className="text-neutral-900 dark:text-neutral-100">· {pct(metrics.monthlyRatio)}</span></p>
                    </div>
                    {cash.krw !== null && cash.krw <= 0 && <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">{t("noRatio")}</p>}
                </div>

                <div className="min-w-0 space-y-2 sm:space-y-3">
                    <p className={cn("flex items-center gap-1.5 text-xs font-bold", enabled ? "text-neutral-900 dark:text-neutral-100" : "text-neutral-500 dark:text-neutral-400")}><Clock3 size={13} />{status}</p>
                    <details><summary className="min-h-11 cursor-pointer py-3 text-xs font-bold text-neutral-500 dark:text-neutral-400">{t("speedSummary")}</summary><div className="space-y-3">
                    <div className="rounded-xl border border-neutral-200 p-4 dark:border-border-subtle-dark">
                        <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">{t("cycleLine", { hours: country === "KR" ? "08:00–18:00" : "21:00–06:00", period: metrics.period, live: live ? t("live") : t("notLive") })}</p>
                        <dl className="mt-4 grid grid-cols-2 gap-3">
                            <div className="min-w-0"><dt className="text-xs text-neutral-500 dark:text-neutral-400">{t("buyPerTick", { period: metrics.period })}</dt><dd className="mt-1 break-all text-lg font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">{metrics.hasPlan ? `+${won(metrics.buyPerTick)}` : "—"}</dd></div>
                            <div className="min-w-0"><dt className="text-xs text-neutral-500 dark:text-neutral-400">{t("buyPerHour")}</dt><dd className="mt-1 break-all text-lg font-semibold tabular-nums dark:text-neutral-100">{metrics.hasPlan ? `+${won(metrics.buyPerHour)}` : "—"}</dd></div>
                        </dl>
                        <p className="mt-3 text-xs font-bold text-neutral-900 dark:text-neutral-100">{t("tickRatio", { tick: pct(metrics.tickRatio), period: metrics.period, hour: pct(metrics.hourlyRatio) })}</p>
                        <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">{t("lastRate")}</p>
                        <p className="mt-2 text-xs text-rose-500 dark:text-rose-400">{t("sellRefill", { value: metrics.hasPlan ? t("perPeriod", { amount: `+${won(metrics.sellPerTick)}`, period: metrics.period }) : t("recordWait") })}</p>
                    </div>
                    <div className="rounded-xl border border-neutral-300/20 dark:border-neutral-600/20 bg-neutral-900/5 dark:bg-neutral-100/5 p-4">
                        <p className="text-xs font-bold text-neutral-800 dark:text-neutral-100">{t("lastActual")}</p>
                        {latest ? <><p className="mt-2 break-all text-xl font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">+{won(latest.buy_krw + latest.sell_krw)}</p><p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">{t("lastDetail", { date: new Date(latest.at).toLocaleDateString(dateLocale, { timeZone: "Asia/Seoul" }), time: time(latest.at), ago: ageMinutes === 0 ? t("justNow") : t("minAgo", { minutes: ageMinutes! }), buy: won(latest.buy_krw), sell: won(latest.sell_krw) })}</p></> : <p className="mt-2 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">{t("noObserved")}</p>}
                    </div>
                    </div></details>
                </div>
            </div>

            <details className="border-t border-neutral-100 dark:border-border-subtle-dark"><summary className="min-h-11 cursor-pointer py-3 text-xs font-bold text-neutral-600 dark:text-neutral-300">{t("graph")}</summary><div className="pt-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div><h4 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">{t("hourly")}</h4><p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">{t("unitLine", { unit, count: tickCount })}</p></div>
                    <div className="flex rounded-lg bg-surface-canvas p-1 dark:bg-surface-dark">{([60, 1440] as const).map(minutes => <button key={minutes} type="button" onClick={() => setRange(minutes)} aria-pressed={range === minutes} className={cn("min-h-11 rounded-md px-3 text-xs font-bold", range === minutes ? "bg-surface-card text-neutral-900 dark:text-neutral-100 shadow-none dark:bg-surface-dark-card" : "text-neutral-500 dark:text-neutral-400")}>{minutes === 60 ? t("last1h") : t("last24h")}</button>)}</div>
                </div>
                <div className="mt-3 flex flex-wrap justify-between gap-2 text-xs"><span className="text-neutral-900 dark:text-neutral-100">{t("buyTotal", { amount: won(buyTotal) })}</span><span className="text-rose-500 dark:text-rose-400">{t("sellTotal", { amount: won(sellTotal) })}</span><span className="text-neutral-500 dark:text-neutral-400">{t("maxLine", { amount: won(maxLabel), unit })}</span></div>
                <svg viewBox="0 0 320 144" className="mt-3 h-36 w-full" preserveAspectRatio="none" role="img" aria-labelledby={chartId}>
                    <title id={chartId}>{t("chartTitle", { range: range === 60 ? t("last1h") : t("last24h"), count: tickCount, buy: won(buyTotal), sell: won(sellTotal) })}</title>
                    {[12, 72, 132].map(y => <line key={y} x1="0" x2="320" y1={y} y2={y} stroke="currentColor" className="text-neutral-100 dark:text-border-subtle-dark" />)}
                    {buckets.map((bucket, i) => {
                        const width = 320 / buckets.length;
                        const buyHeight = bucket.buy / max * 112, sellHeight = bucket.sell / max * 112;
                        return <g key={bucket.at}><title>{t("bucketTitle", { time: time(bucket.at), count: bucket.count, buy: won(bucket.buy), sell: won(bucket.sell) })}</title><rect x={i * width + 2} y={132 - buyHeight} width={width - 4} height={buyHeight} rx="1" fill="currentColor" className="text-neutral-900 dark:text-neutral-100" /><rect x={i * width + 2} y={132 - buyHeight - sellHeight} width={width - 4} height={sellHeight} rx="1" fill="currentColor" className="text-rose-400" /></g>;
                    })}
                </svg>
                <div className="flex justify-between text-xs tabular-nums text-neutral-500 dark:text-neutral-400"><span>{observedAt ? time(buckets[0].at) : "—"}</span><span>{observedAt ? time(buckets[Math.floor(buckets.length / 2)].at) : "—"}</span><span>{observedAt ? time(observedAt) : "—"}</span></div>
                {!tickCount && <p className="mt-2 text-center text-xs text-neutral-500 dark:text-neutral-400">{t("noTicks")}</p>}
                {history.length > 0 && <details className="mt-2 text-xs text-neutral-600 dark:text-neutral-300">
                    <summary className="min-h-11 cursor-pointer py-3 font-medium">{t("recentList")}</summary>
                    <ul className="divide-y divide-neutral-100 dark:divide-border-subtle-dark">
                        {[...history].sort((a, b) => b.at - a.at).slice(0, 12).map((tick, i) => (
                            <li key={`${tick.at}-${i}`} className="space-y-1.5 py-2">
                                <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
                                    <span>{new Date(tick.at).toLocaleDateString(dateLocale, { timeZone: "Asia/Seoul", month: "2-digit", day: "2-digit" })} {time(tick.at)}</span>
                                    <span className="font-bold tabular-nums">{t("tickLine", { buy: won(tick.buy_krw), sell: won(tick.sell_krw) })}</span>
                                </div>
                                {!!tick.groups?.length && <ul className="space-y-1 pl-2">
                                    {tick.groups.map(group => (
                                        <li key={group.group_id ?? "unassigned"} className="flex flex-wrap justify-between gap-x-3 gap-y-1">
                                            <span className="break-words [overflow-wrap:anywhere]">{group.side === "sell" ? t("sellWord") : t("buyWord")} · {group.name || group.group_id || t("unassigned")}</span>
                                            <span className="tabular-nums">{t("groupLine", { total: won(group.stock_count * group.per_stock_krw), count: group.stock_count, each: won(group.per_stock_krw) })}</span>
                                        </li>
                                    ))}
                                </ul>}
                            </li>
                        ))}
                    </ul>
                </details>}
            </div></details>
        </section>
    );
}
