"use client";

import RebalancingExecutionPanel from "./rebalancingExecutionPanel";
import { useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { parseScaled, type RebalancingPolicy, type RebalancingPreview, type RebalancingActionHandler } from "@/lib/features/capital/rebalancing";

interface Props {
  policy?: RebalancingPolicy | null;
  stocks: { symbol: string; name?: string }[];
  currency: "KRW" | "USD";
  stale: boolean;
  onApply: (policy: RebalancingPolicy) => Promise<unknown>;
  onPreview?: (policy: RebalancingPolicy) => Promise<RebalancingPreview>;
  onAction?: RebalancingActionHandler;
  onClose: () => void;
  onBusyChange?: (busy: boolean) => void;
}
const inputClass = "min-h-11 w-full rounded-lg border border-neutral-200 bg-white px-3 text-base dark:border-border-subtle-dark dark:bg-surface-dark-canvas";
const buttonClass = "service-button min-h-11 border border-neutral-200 px-3 py-2 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-40 dark:border-border-subtle-dark";
const reasonKeys = ["planned", "within_tolerance", "buy_only", "below_one_share", "insufficient_cash", "not_sellable", "below_minimum"];

export default function WeightStrategyEditor({ policy, stocks, currency, stale, onApply, onPreview, onAction, onClose, onBusyChange }: Props) {
  const t = useTranslations("balanceWeight");
  const locale = useLocale();
  const dateLocale = locale === "ko" ? "ko-KR" : locale;
  const scale = currency === "USD" ? 100 : 1;
  const [weights, setWeights] = useState(() => Object.fromEntries(stocks.map(s => [s.symbol, String((policy?.targets.find(t => t.symbol === s.symbol)?.weight_bp ?? 0) / 100)])));
  const [cashWeight, setCashWeight] = useState(String((policy?.cash_bp ?? 10000) / 100));
  const [cash, setCash] = useState(String((policy?.cash_minor ?? 0) / scale));
  const [minimum, setMinimum] = useState(String((policy?.min_order_minor ?? 0) / scale));
  const [tolerance, setTolerance] = useState(String((policy?.tolerance_bp ?? 0) / 100));
  const [execution, setExecution] = useState<RebalancingPolicy["execution"]>(policy?.execution ?? "buy_only");
  const [frequency, setFrequency] = useState<"manual" | "once" | "weekly" | "monthly">(policy?.schedule?.frequency ?? "manual");
  const [startAt, setStartAt] = useState(policy?.schedule?.start_at ? new Date(Date.parse(policy.schedule.start_at) + 9 * 3600000).toISOString().slice(0,16) : "");
  const scheduleTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(startAt) ? Date.parse(`${startAt}:00+09:00`) : NaN;
  const scheduleValid = frequency === "manual" || (Number.isFinite(scheduleTime) && (frequency !== "monthly" || Number(startAt.slice(8,10)) <= 28));
  const [busy, setBusy] = useState<"save" | "preview" | null>(null);
  const [failure, setFailure] = useState<{ key: string; message: string } | null>(null);
  const [preview, setPreview] = useState<{ key: string; value: RebalancingPreview } | null>(null);
  const inFlight = useRef(false);
  const targets = stocks.map(s => ({ symbol: s.symbol, weight_bp: parseScaled(weights[s.symbol] ?? "") }));
  const cashBp = parseScaled(cashWeight), toleranceBp = parseScaled(tolerance);
  const money = (text: string) => currency === "USD" ? parseScaled(text) : /^\d+$/.test(text) && Number.isSafeInteger(Number(text)) ? Number(text) : null;
  const cashMinor = money(cash), minimumMinor = money(minimum);
  const sum = targets.reduce((total, t) => total + (t.weight_bp ?? 0), cashBp ?? 0);
  const valid = scheduleValid && stocks.length > 0 && stocks.length <= 200 && sum === 10000 && targets.every(t => t.weight_bp !== null && t.weight_bp <= 10000) && cashBp !== null && cashBp <= 10000 && toleranceBp !== null && toleranceBp <= 10000 && cashMinor !== null && cashMinor <= 1e12 && minimumMinor !== null && minimumMinor <= 1e12;
  const draft: RebalancingPolicy = { ...(frequency !== "manual" && Number.isFinite(scheduleTime) ? { schedule: { frequency, start_at: new Date(scheduleTime).toISOString() } } : {}), execution, cash_bp: cashBp ?? 0, tolerance_bp: toleranceBp ?? 0, cash_minor: cashMinor ?? 0, min_order_minor: minimumMinor ?? 0, targets: targets.map(t => ({ symbol: t.symbol, weight_bp: t.weight_bp ?? 0 })) };
  const key = JSON.stringify(draft);
  // Include current props in the identity: a changed account/group snapshot invalidates prior results.
  const identity = JSON.stringify({ key, currency, stocks, policy, stale });
  const error = failure?.key === identity ? failure.message : "";
  const shownPreview = preview?.key === identity && !stale ? preview.value : null;
  const changed = !policy || JSON.stringify(draft.schedule ?? null) !== JSON.stringify(policy.schedule ?? null) || draft.execution !== policy.execution || draft.cash_bp !== policy.cash_bp || draft.tolerance_bp !== policy.tolerance_bp || draft.cash_minor !== policy.cash_minor || draft.min_order_minor !== policy.min_order_minor || draft.targets.length !== policy.targets.length || draft.targets.some(target => policy.targets.find(t => t.symbol === target.symbol)?.weight_bp !== target.weight_bp);
  const format = (amount: number) => (amount / scale).toLocaleString(dateLocale, { style: "currency", currency, maximumFractionDigits: currency === "USD" ? 2 : 0 });

  async function run(action: "save" | "preview") {
    if (inFlight.current || stale || !valid || (action === "preview" && !onPreview)) return;
    inFlight.current = true;
    setBusy(action); onBusyChange?.(true); setFailure(null); setPreview(null);
    const requested = identity;
    try {
      if (action === "save") await onApply(draft);
      else {
        const value = await onPreview!(draft);
        setPreview({ key: requested, value });
      }
    } catch {
      setFailure({ key: requested, message: action === "save" ? t("saveFailed") : t("previewFailed") });
    } finally { inFlight.current = false; setBusy(null); onBusyChange?.(false); }
  }

  return <fieldset disabled={busy !== null} className="min-w-0 space-y-3">
    <legend className="text-sm font-bold">{t("legend")}</legend>
    <p className="text-xs text-neutral-500">{t("intro", { valuation: currency === "USD" ? t("valuationUsd") : t("valuationKrw") })}</p>
    <div className="grid gap-3 sm:grid-cols-2">
      {stocks.map(stock => <label key={stock.symbol} className="min-w-0 space-y-1 text-xs"><span className="block break-all">{t("stockWeight", { name: stock.name || stock.symbol })}</span><input aria-label={t("stockWeightAria", { symbol: stock.symbol })} className={inputClass} type="number" min={0} max={100} step="0.01" value={weights[stock.symbol] ?? ""} onChange={e => setWeights(previous => ({ ...previous, [stock.symbol]: e.target.value }))} /></label>)}
      <label className="space-y-1 text-xs">{t("cashWeight")}<input className={inputClass} type="number" min={0} max={100} step="0.01" value={cashWeight} onChange={e => setCashWeight(e.target.value)} /></label>
      <label className="space-y-1 text-xs">{t("groupCash", { currency })}<input className={inputClass} type="number" min={0} step={1 / scale} value={cash} onChange={e => setCash(e.target.value)} /></label>
      <label className="space-y-1 text-xs">{t("tolerance")}<input className={inputClass} type="number" min={0} max={100} step="0.01" value={tolerance} onChange={e => setTolerance(e.target.value)} /></label>
      <label className="space-y-1 text-xs">{t("minOrder", { currency })}<input className={inputClass} type="number" min={0} step={1 / scale} value={minimum} onChange={e => setMinimum(e.target.value)} /></label>
      <label className="space-y-1 text-xs">{t("execution")}<select className={inputClass} value={execution} onChange={e => setExecution(e.target.value as RebalancingPolicy["execution"])}><option value="buy_only">{t("buyOnly")}</option><option value="buy_sell">{t("buySell")}</option></select></label>
    </div>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="space-y-1 text-xs">{t("schedule")}<select className={inputClass} value={frequency} onChange={e => setFrequency(e.target.value as typeof frequency)}><option value="manual">{t("manual")}</option><option value="once">{t("once")}</option><option value="weekly">{t("weekly")}</option><option value="monthly">{t("monthly")}</option></select></label>
      {frequency !== "manual" && <label className="space-y-1 text-xs">{t("startAt")}<input className={inputClass} type="datetime-local" value={startAt} onChange={e => setStartAt(e.target.value)} /></label>}
    </div>
    {frequency !== "manual" && <p className="text-xs text-neutral-500">{t("scheduleNote")}</p>}
    {!scheduleValid && <p role="alert" className="text-xs text-rose-600">{t("scheduleInvalid")}</p>}
    {changed && <p className="text-xs text-brand-ink">{t("unapplied")}</p>}
    <p aria-live="polite" className="text-xs font-bold">{t("sum", { value: (sum / 100).toFixed(2) })}</p>
    {!valid && <p role="alert" className="text-xs text-rose-600">{t("invalid", { unit: currency === "USD" ? t("unitCent") : t("unitWon") })}</p>}
    <p className="text-xs text-neutral-500">{t("cashNote")}</p>
    <p className="text-xs text-neutral-500">{t("buyOnlyNote")}</p>
    {error && <p role="alert" className="text-xs text-rose-600">{error}</p>}
    <div className="flex flex-wrap justify-end gap-2">
      <button type="button" className={buttonClass} onClick={onClose}>{t("close")}</button>
      <button type="button" className={buttonClass} disabled={!valid || stale || busy !== null || !onPreview} onClick={() => run("preview")}>{busy === "preview" ? t("previewing") : t("preview")}</button>
      <button type="button" className={`${buttonClass} bg-brand text-brand-on`} disabled={!valid || stale || !changed || busy !== null} onClick={() => run("save")}>{busy === "save" ? t("saving") : t("apply")}</button>
    </div>
    {policy && onAction && <RebalancingExecutionPanel policy={policy} currency={currency} canExecute={!!shownPreview && !changed && !stale && busy === null} onAction={onAction} onBusyChange={onBusyChange} />}
    {shownPreview && <section aria-label={t("previewAria")} className="space-y-2 rounded-lg border border-neutral-200 p-3 dark:border-border-subtle-dark">
      <p className="text-xs font-bold">{t("totals", { total: format(shownPreview.total_minor), cash: format(shownPreview.target_cash_minor) })}</p>
      <p className="text-xs text-neutral-500">{t("observed", { time: new Date(shownPreview.observed_at).toLocaleString(dateLocale) })}</p>
      <p className="text-xs text-neutral-500">{t("previewNote")}</p>
      <div className="overflow-x-auto"><table className="w-full whitespace-nowrap text-left text-xs"><thead><tr>{["symbol", "weight", "diff", "order", "reason"].map(label => <th key={label} className="p-2">{t(`col.${label}` as never)}</th>)}</tr></thead><tbody>{shownPreview.rows.map(row => <tr key={row.symbol}>
        <td className="p-2">{stocks.find(s => s.symbol === row.symbol)?.name || row.symbol}</td><td className="p-2">{(row.current_bp / 100).toFixed(2)}% / {(row.target_bp / 100).toFixed(2)}%<span className="block text-neutral-500">{format(row.current_minor)} / {format(row.target_minor)}</span></td><td className="p-2">{(row.difference_bp / 100).toFixed(2)}%p</td><td className="p-2">{row.quantity ? t("orderQty", { side: row.side === "buy" ? t("buy") : t("sell"), qty: row.quantity }) : "—"}<span className="block text-neutral-500">{format(row.amount_minor)}</span></td><td className="p-2">{reasonKeys.includes(row.reason) ? t(`reason.${row.reason}` as never) : row.reason}</td>
      </tr>)}</tbody></table></div>
    </section>}
  </fieldset>;
}
