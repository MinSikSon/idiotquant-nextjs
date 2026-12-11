import { Database } from "lucide-react";
import { useTranslations } from "next-intl";
import { LIKES_GROUP_ID, type KrUsCapitalType } from "@/lib/features/capital/capitalSlice";
import { stockBudgetProgress } from "@/lib/features/capital/tradingSummary";
import { SectionHeader } from "./shared";

export default function TradingProgressHeader({ country, capital, tradingActive, compact }: {
  country: "KR" | "US";
  capital: KrUsCapitalType;
  tradingActive: boolean | null;
  compact?: boolean;
}) {
  const t = useTranslations("balanceTrading.progress");
  const loaded = capital.state === "fulfilled";
  const groups = new Map((capital.groups ?? [])
    .filter(group => group.id !== LIKES_GROUP_ID && group.is_trading_active !== false)
    .map(group => [group.id, group]));
  let active = 0;
  let funded = 0;
  let priced = 0;
  let unknown = 0;

  if (loaded) {
    for (const stock of capital.stock_list ?? []) {
      const group = groups.get(stock.group_id ?? "");
      if (!group || stock.action !== "active") continue;
      active++;
      if (group.side === "sell" && !group.dca) continue;

      const budget = stockBudgetProgress(stock, country, capital.frst_bltn_exrt);
      if (!budget) {
        unknown++;
        continue;
      }
      priced++;
      if (budget.shares >= 1) funded++;
    }
  }

  const status = !loaded ? t("loading")
    : tradingActive === null ? t("unknownState")
    : !tradingActive ? t("off")
    : active > 0 ? t("active", { count: active }) : t("waiting");

  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-x-3 text-xs text-neutral-600 dark:text-neutral-300">
        <span>{status}</span>
        {loaded && <span>{t.rich("groups", { count: groups.size, strong: chunks => <strong>{chunks}</strong> })}</span>}
        {priced > 0 && <span>{t.rich("fundedCompact", { funded, priced, strong: chunks => <strong>{chunks}</strong> })}</span>}
        {unknown > 0 && <span>{t.rich("unknownCompact", { count: unknown, strong: chunks => <strong>{chunks}</strong> })}</span>}
      </div>
    );
  }

  return (
    <SectionHeader
      icon={<Database size={16} />}
      title={t("title")}
      subtitle={t("subtitle")}
      badge={<span className="text-xs font-medium tabular-nums text-neutral-600 dark:text-neutral-300">{status}</span>}
      action={(priced > 0 || unknown > 0) && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 px-1.5 text-xs text-neutral-600 dark:text-neutral-300 md:px-0">
          {priced > 0 ? (
            <span className="tabular-nums">
              {t.rich("funded", { funded, priced, strong: chunks => <strong className="font-semibold text-neutral-900 dark:text-neutral-100">{chunks}</strong> })}
            </span>
          ) : <span>{t("fundedWaiting")}</span>}
          {unknown > 0 && <span className="tabular-nums">{t("unknown", { count: unknown })}</span>}
          {priced > 0 && (
            <span aria-hidden="true" className="hidden h-1 w-12 rounded-full bg-neutral-200 dark:bg-neutral-700 md:block">
              <span className="block h-full rounded-full bg-neutral-800 dark:bg-neutral-200" style={{ width: `${funded / priced * 100}%` }} />
            </span>
          )}
        </div>
      )}
    />
  );
}
