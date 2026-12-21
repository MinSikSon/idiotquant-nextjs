"use client";

import { Power, Check, ChevronRight, AlertTriangle, Zap } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { useWon } from "./money";
import { StockGroup, QuantRule, BudgetState, LIKES_GROUP_ID } from "@/lib/features/capital/capitalSlice";

interface FlowStep {
  key: string;
  label: string;
  ok: boolean;
  detail: string;
}

interface Props {
  country: "KR" | "US";
  tradingActive: boolean | null;
  groups: StockGroup[];
  stockList: { group_id?: string | null }[];
  quantRule?: QuantRule;
  budget?: BudgetState;
  onToggleTrading?: () => void;
  togglePending?: boolean;
  className?: string;
  compact?: boolean;
}

export default function TradingFlowSummary({
  country, tradingActive, groups, stockList, budget,
  onToggleTrading, togglePending, className, compact,
}: Props) {
  const t = useTranslations("balanceTrading.flow");
  const won = useWon();
  const realGroups = groups.filter(g => g.id !== LIKES_GROUP_ID);
  const activeGroups = realGroups.filter(g => g.is_trading_active !== false);
  const operating = stockList.filter(s => s.group_id !== LIKES_GROUP_ID);
  const unassigned = operating.filter(s => !s.group_id || !realGroups.some(g => g.id === s.group_id));

  const isOn = tradingActive === true;
  const hasActiveTarget = activeGroups.length > 0;
  const hasStocks = operating.length > 0;
  const budgetOk = !budget || budget.monthly_budget_krw > 0;

  const steps: FlowStep[] = [
    { key: "trading", label: t("trading"), ok: isOn, detail: tradingActive === null ? "—" : isOn ? "ON" : "OFF" },
    { key: "target", label: t("target"), ok: hasActiveTarget, detail: `${t("groupRatio", { active: activeGroups.length, total: realGroups.length })}${unassigned.length ? t("unassigned", { count: unassigned.length }) : ""}` },
    { key: "stocks", label: t("stocks"), ok: hasStocks, detail: t("stockCount", { count: operating.length }) },
    ...(budget ? [{ key: "budget", label: t("budget"), ok: budget.monthly_budget_krw > 0, detail: budget.monthly_budget_krw > 0 ? won(budget.monthly_budget_krw) : t("unset") }] : []),
  ];

  const ready = isOn && hasActiveTarget && hasStocks && budgetOk;

  const missing: string[] = [];
  if (!isOn) missing.push(t("needTrading"));
  if (!hasStocks) missing.push(t("needStocks"));
  if (!hasActiveTarget) missing.push(t("needGroup"));
  if (budget && budget.monthly_budget_krw <= 0) missing.push(t("needBudget"));

  const quantGroups = activeGroups.filter(group => !group.dca).length;
  const dcaGroups = activeGroups.filter(group => group.dca).length;
  const condBits: string[] = [];
  if (quantGroups) condBits.push(t("quantGroups", { count: quantGroups }));
  if (dcaGroups) condBits.push(t("dcaGroups", { count: dcaGroups }));

  if (compact) {
    return <details className={cn("rounded-lg border border-neutral-200 px-2 dark:border-border-subtle-dark", className)}>
      <summary className="min-h-11 cursor-pointer py-3 text-xs font-semibold">{t("steps")}{!ready && <span className="ml-2 text-amber-700 dark:text-amber-400">{t("idle")}</span>}</summary>
      {!ready && <p className="pb-2 text-xs text-amber-700 dark:text-amber-400">{t("needs", { items: missing.join(", ") })}</p>}
      <dl className="space-y-1 pb-3 text-xs">{steps.map(step => <div key={step.key} className="flex items-center justify-between gap-2"><dt>{step.label}</dt><dd className="text-right tabular-nums">{step.detail}</dd></div>)}</dl>
    </details>;
  }
  return (
    <div className={cn(
      "rounded-2xl border p-2 md:p-5",
      ready
        ? "border-neutral-300 dark:border-neutral-600/60 bg-neutral-100 dark:bg-neutral-800/20"
        : "border-amber-200 dark:border-amber-900/50 bg-amber-50/60 dark:bg-amber-950/20",
      className
    )}>
      <div className="flex items-center justify-between gap-1.5 mb-1.5 md:gap-3 md:mb-4">
        <div className="flex items-center gap-2 min-w-0">
          <span className={cn("p-1.5 rounded-lg shrink-0", ready ? "bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 text-white" : "bg-amber-400 text-white")}>
            {ready ? <Zap size={14} /> : <AlertTriangle size={14} />}
          </span>
          <div className="min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 sm:block">
            <p className={cn("text-sm font-semibold leading-normal", ready ? "text-neutral-900 dark:text-neutral-100" : "text-amber-700 dark:text-amber-400")}>
              {ready ? t("running") : t("idle")}
            </p>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
              {ready
                ? (condBits.length ? t("everyFiveWith", { conditions: condBits.join(" · ") }) : t("everyFive"))
                : t("needs", { items: missing.join(", ") })}
            </p>
          </div>
        </div>
        {onToggleTrading && tradingActive !== null && (
          <button
            onClick={onToggleTrading}
            disabled={togglePending}
            className={cn(
              "min-h-11 sm:min-h-0 flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-all shrink-0 disabled:opacity-60",
              isOn
                ? "bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 text-white border-neutral-300 dark:border-neutral-600 hover:bg-neutral-900 dark:hover:bg-neutral-100"
                : "bg-surface-card dark:bg-surface-dark-card text-neutral-500 border-neutral-200 dark:border-border-subtle-dark hover:border-neutral-400"
            )}
          >
            <Power size={13} />
            {isOn ? "ON" : "OFF"}
          </button>
        )}
      </div>

      <details><summary className="min-h-11 cursor-pointer py-3 text-xs font-bold text-neutral-500 dark:text-neutral-400">{t("steps")}</summary><div className="flex items-center gap-1.5 flex-wrap">
        {steps.map((s, i) => (
          <div key={s.key} className="flex items-center gap-1.5">
            <div className={cn(
              "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border bg-surface-card dark:bg-surface-dark-card",
              s.ok ? "border-neutral-300 dark:border-neutral-600/60" : "border-neutral-200 dark:border-border-subtle-dark"
            )}>
              <span className={cn(
                "w-4 h-4 rounded-full flex items-center justify-center shrink-0",
                s.ok ? "bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 text-white" : "bg-neutral-200 dark:bg-surface-dark-elevated text-neutral-400"
              )}>
                {s.ok ? <Check size={10} strokeWidth={3} /> : <span className="text-xs font-semibold">{i + 1}</span>}
              </span>
              <span className="text-xs font-bold text-neutral-700 dark:text-neutral-200 whitespace-nowrap">{s.label}</span>
              <span className={cn("text-xs tabular-nums font-bold whitespace-nowrap", s.ok ? "text-neutral-900 dark:text-neutral-100" : "text-neutral-400")}>{s.detail}</span>
            </div>
            {i < steps.length - 1 && <ChevronRight size={13} className="text-neutral-300 dark:text-neutral-600 shrink-0" />}
          </div>
        ))}
      </div></details>
    </div>
  );
}
