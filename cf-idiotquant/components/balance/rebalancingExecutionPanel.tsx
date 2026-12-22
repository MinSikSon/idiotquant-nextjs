"use client";

import { useCallback, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePolling } from "@/lib/utils/usePolling";
import type { RebalancingActionHandler, RebalancingPolicy, RebalancingRun } from "@/lib/features/capital/rebalancing";

interface Props {
  policy: RebalancingPolicy;
  currency: "KRW" | "USD";
  canExecute: boolean;
  onAction: RebalancingActionHandler;
  onBusyChange?: (busy: boolean) => void;
}
const buttonClass = "service-button min-h-11 border border-neutral-200 px-3 py-2 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-40 dark:border-border-subtle-dark";
const labelKeys = new Set(["running", "waiting", "needs_review", "completed", "stopped", "failed", "accepted", "submitting", "unknown", "partial", "filled", "cancelled", "rejected"]);
const reasonKeys = new Set(["queued", "outside_session", "external_open_orders", "order_response_unknown", "execution_check_failed", "settings_changed", "stopped", "plan_completed", "completed_with_skips", "order_settled", "broker_capacity_insufficient", "broker_capacity_partial", "account_changed"]);
const isActive = (run?: RebalancingRun) => run && !["completed", "stopped", "failed"].includes(run.status);

export default function RebalancingExecutionPanel({ policy, currency, canExecute, onAction, onBusyChange }: Props) {
  const t = useTranslations("balanceRebalance");
  const locale = useLocale();
  const dateLocale = locale === "ko" ? "ko-KR" : locale;
  const labels = { get: (k: string) => labelKeys.has(k) ? t(`status.${k}` as never) : undefined };
  const reasons = { get: (k: string) => reasonKeys.has(k) ? t(`reason.${k}` as never) : undefined };
  const [runs, setRuns] = useState<RebalancingRun[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [brokerId, setBrokerId] = useState("");
  const [brokerDate, setBrokerDate] = useState("");
  const inFlight = useRef(false), requestKey = useRef<string | null>(null), pollScope = useRef<AbortSignal>();
  const current = runs.find(run => isActive(run)) ?? runs[0];
  const unknown = current?.orders.find(order => ["unknown", "submitting"].includes(order.status) && !order.broker_id);
  const loadRuns = useCallback(async (signal: AbortSignal) => {
    pollScope.current = signal;
    if (document.hidden || inFlight.current) return;
    inFlight.current = true;
    try {
      const result = await onAction("runs");
      if (!signal.aborted) { setRuns(result.runs ?? []); setError(""); }
    } catch {
      if (!signal.aborted) setError(t("loadFailed"));
    } finally {
      inFlight.current = false;
    }
  }, [onAction, t]);
  usePolling(loadRuns, 5000, "visibilitychange");

  async function act(action: "execute" | "resume" | "stop" | "attach") {
    if (inFlight.current || (action === "execute" && (!canExecute || isActive(current)))) return;
    inFlight.current = true; setBusy(true); onBusyChange?.(true); setError("");
    if (action === "execute") requestKey.current ??= crypto.randomUUID();
    const body = action === "execute" ? { expected_policy: policy, request_key: requestKey.current }
      : { run_id: current?.id, ...(action === "attach" ? { broker_id: brokerId, broker_date: brokerDate } : {}) };
    try {
      const result = await onAction(action, body);
      if (pollScope.current && !pollScope.current.aborted && result.run) {
        setRuns(previous => [result.run!, ...previous.filter(run => run.id !== result.run!.id)]);
        if (action === "execute") requestKey.current = null;
      }
    } catch { if (pollScope.current && !pollScope.current.aborted) setError(t("requestFailed")); }
    finally { inFlight.current = false; if (pollScope.current && !pollScope.current.aborted) setBusy(false); onBusyChange?.(false); }
  }
  const format = (minor: number) => (minor / (currency === "USD" ? 100 : 1)).toLocaleString(dateLocale, { style: "currency", currency });
  return <section aria-label={t("aria")} className="space-y-3 rounded-lg border border-neutral-200 p-3 dark:border-border-subtle-dark">
    <p className="text-sm font-bold">{t("title")}</p>
    <p className="text-xs text-neutral-500">{t("intro1")}</p>
    <p className="text-xs text-neutral-500">{t("intro2")}</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" className={`${buttonClass} bg-brand text-brand-on`} disabled={busy || !canExecute || !!isActive(current)} onClick={() => act("execute")}>{t("execute")}</button>
      {current && <button type="button" className={buttonClass} disabled={busy} onClick={() => act("resume")}>{t("resume")}</button>}
      {isActive(current) && <button type="button" className={buttonClass} disabled={busy || current?.stop_requested} onClick={() => act("stop")}>{t("stop")}</button>}
    </div>
    {!canExecute && <p className="text-xs text-neutral-500">{t("needPreview")}</p>}
    {error && <p role="alert" className="text-xs text-rose-600">{error}</p>}
    {current && <div className="space-y-2 text-xs" aria-live="polite">
      <p className="font-bold">{labels.get(current.status)} · {reasons.get(current.reason) ?? labels.get(current.reason) ?? current.reason}</p>
      <p>{t("cashLedger", { cash: format(current.cash_minor), phase: current.stop_requested ? t("stopRequested") : current.phase === "sell" ? t("sellPhase") : t("buyPhase") })}</p>
      <p className="break-all text-neutral-500">{t("runMeta", { id: current.id, time: new Date(current.updated_at).toLocaleString(dateLocale) })}</p>
      {current.skipped?.map((item,index) => <p key={`skip-${index}`}>{item.symbol} · {reasons.get(item.reason) ?? item.reason}</p>)}
      {current.orders.map((order,index) => <div key={index} className="rounded border border-neutral-200 p-2 dark:border-border-subtle-dark"><p>{t("orderLine", { symbol: order.symbol, side: order.side === "buy" ? t("buy") : t("sell"), qty: order.quantity, status: labels.get(order.status) ?? order.status })}</p><p>{t("fillLine", { filled: order.filled_quantity, amount: format(order.filled_minor) })}{order.broker_id ? t("brokerNo", { id: order.broker_id }) : ""}</p></div>)}
      {current.preview && <details><summary className="cursor-pointer">{t("recentWeights")}</summary>{current.preview.rows.map(row => <p key={row.symbol} className="mt-1">{t("weightLine", { symbol: row.symbol, current: (row.current_bp/100).toFixed(2), target: (row.target_bp/100).toFixed(2) })}</p>)}</details>}
      {unknown && <div className="space-y-2">
        <p>{t("unknownHelp")}</p>
        <label className="block">{t("brokerOrderNo")}<input className="mt-1 min-h-11 w-full rounded border bg-transparent px-2 text-base" inputMode="numeric" value={brokerId} onChange={e => setBrokerId(e.target.value)} /></label>
        <label className="block">{t("brokerOrderDate")}<input className="mt-1 min-h-11 w-full rounded border bg-transparent px-2 text-base" inputMode="numeric" value={brokerDate} onChange={e => setBrokerDate(e.target.value)} /></label>
        <button type="button" className={buttonClass} disabled={busy || !/^\d{1,20}$/.test(brokerId) || !/^\d{8}$/.test(brokerDate)} onClick={() => act("attach")}>{t("attach")}</button>
      </div>}
    </div>}
    {runs.length > 1 && <details><summary className="cursor-pointer text-xs">{t("previousRuns", { count: runs.length - 1 })}</summary>{runs.filter(run => run.id !== current?.id).map(run => <p key={run.id} className="mt-2 text-xs">{t("runLine", { time: new Date(run.created_at).toLocaleString(dateLocale), status: labels.get(run.status) ?? "", count: run.orders.length })}</p>)}</details>}
  </section>;
}
