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
  budget?: BudgetState;          // KR 전용 (US 는 예산 단계 없음)
  onToggleTrading?: () => void;
  togglePending?: boolean;
  className?: string;
}

// 자동매매가 실제로 일어나는 조건(자동매매 ON → 활성 대상 → 운용 종목 → 예산)을
// 파이프라인으로 시각화하고, 막혀 있으면 무엇이 필요한지 알려준다.
export default function TradingFlowSummary({
  country, tradingActive, groups, stockList, budget,
  onToggleTrading, togglePending, className,
}: Props) {
  const t = useTranslations("balanceTrading.flow");
  const won = useWon();
  const realGroups = groups.filter(g => g.id !== LIKES_GROUP_ID);
  const activeGroups = realGroups.filter(g => g.is_trading_active !== false);
  // 좋아요(__likes__) 풀은 관심목록이라 매매 대상이 아니므로 제외
  const operating = stockList.filter(s => s.group_id !== LIKES_GROUP_ID);
  const unassigned = operating.filter(s => !s.group_id || !realGroups.some(g => g.id === s.group_id));

  const isOn = tradingActive === true;
  // 매매 대상은 '활성 그룹' 소속 종목만 (미지정 종목은 워커에서 제외). 프론트 stockListTable 집계와 일치.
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

  // 그룹별 운용 모드를 요약한다. 계좌 기본 퀀트 조건을 DCA 조건처럼 표시하지 않는다.
  const quantGroups = activeGroups.filter(group => !group.dca).length;
  const dcaGroups = activeGroups.filter(group => group.dca).length;
  const condBits: string[] = [];
  if (quantGroups) condBits.push(t("quantGroups", { count: quantGroups }));
  if (dcaGroups) condBits.push(t("dcaGroups", { count: dcaGroups }));

  return (
    <div className={cn(
      "rounded-2xl border p-2 md:p-5",
      ready
        ? "border-neutral-300 dark:border-neutral-600/60 bg-neutral-100 dark:bg-neutral-800/20"
        : "border-amber-200 dark:border-amber-900/50 bg-amber-50/60 dark:bg-amber-950/20",
      className
    )}>
      {/* 헤더: 상태 + 토글 */}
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

      {/* 파이프라인 단계 */}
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
