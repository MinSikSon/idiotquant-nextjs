"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useStrategyText } from "@/i18n/strategy-labels";
import { cn } from "@/lib/utils";
import { ValueMedal } from "@/components/valueMedal";
import { computeValueScore } from "@/lib/utils/valueScore";
import { STRATEGY_BADGE, STRATEGY_PRESETS_CLIENT } from "@/lib/constants/strategies";

const safeNum = (v: any): number => { const n = Number(v); return isNaN(n) ? 0 : n; };

const TOP_N = 4;


function primaryStrategy(item: Record<string, any>): string | null {
    const fromServer: string[] = item.strategies ?? [];
    if (fromServer.length > 0) return fromServer[0];
    return STRATEGY_PRESETS_CLIENT.find(p => p.clientFilter?.(item))?.id ?? null;
}

const ROW_GRID =
  "grid gap-3.5 items-center grid-cols-[minmax(0,1fr)_auto] " +
  "sm:grid-cols-[minmax(0,2.4fr)_minmax(0,1.1fr)_74px_62px_62px_66px]";

export function TodayDiscovery({
  list,
  totalCount,
  isLoading,
}: {
  list: Record<string, any>[];
  totalCount: number;
  isLoading: boolean;
}) {
  const t = useTranslations("home");
  const strategyText = useStrategyText();
  const top = [...list]
    .sort((a, b) => computeValueScore(b).score - computeValueScore(a).score)
    .slice(0, TOP_N);

  const rest = Math.max(0, totalCount - top.length);

  return (
    <section className="border-b border-neutral-100 dark:border-[#1c2f26] bg-white dark:bg-[#0a1510]/85">
      <div className="max-w-[1600px] mx-auto px-5 py-10">

        <div className="flex items-end justify-between gap-3 mb-3.5">
          <div className="flex items-baseline gap-2 min-w-0">
            <h2 className="text-base font-bold text-neutral-900 dark:text-white shrink-0">{t("discoverTitle")}</h2>
            <span className="text-xs text-neutral-500 dark:text-white/70 shrink-0">{t("discoverCheapFirst")}</span>
          </div>
          <Link
            href="/screener"
            className="inline-flex items-center min-h-[44px] px-2 -mx-2 text-[13px] font-bold text-brand-ink dark:text-brand-ink hover:opacity-70 transition-opacity shrink-0"
          >
            {totalCount > 0 ? t("discoverViewAll", { count: String(totalCount) }) : t("discoverViewResults")}
          </Link>
        </div>

        <div className="rounded-[var(--radius-panel)] border border-neutral-200 dark:border-[#22402f] overflow-hidden bg-white dark:bg-[#101b15]">

          <div className="hidden sm:grid gap-3.5 items-center sm:grid-cols-[minmax(0,2.4fr)_minmax(0,1.1fr)_74px_62px_62px_66px] px-[18px] py-2.5 bg-surface-canvas dark:bg-[#0c1712] border-b border-neutral-200 dark:border-[#22402f]">
            {[t("discoverColStock"), t("discoverColStrategy")].map(h => (
              <span key={h} className="text-xs font-semibold text-neutral-600 dark:text-white/75 uppercase tracking-[0.04em]">{h}</span>
            ))}
            {["NCAV", "PBR", "PER", "ROE"].map(h => (
              <span key={h} className="text-xs font-semibold text-neutral-600 dark:text-white/75 uppercase tracking-[0.04em] text-right">{h}</span>
            ))}
          </div>

          {isLoading && top.length === 0 ? (
            <div>
              {Array.from({ length: TOP_N }).map((_, i) => (
                <div key={i} className="px-[18px] py-[13px] border-b border-neutral-100 dark:border-[#18271f] last:border-0">
                  <div className="h-[34px] rounded-lg bg-[#f5f4f1] dark:bg-[#16231c] animate-pulse" />
                </div>
              ))}
            </div>
          ) : top.length === 0 ? (
            <p className="px-[18px] py-8 text-center text-xs text-neutral-400 dark:text-white/40">
              {t("discoverEmpty")}
            </p>
          ) : (
            <div>
              {top.map(item => {
                const strategy = primaryStrategy(item);
                const ncav = safeNum(item.ncav_ratio);
                const pbr = safeNum(item.pbr);
                const per = safeNum(item.per);
                const roe = safeNum(item.bps) > 0 ? (safeNum(item.eps) / safeNum(item.bps)) * 100 : null;

                return (
                  <Link
                    key={item.ticker}
                    href={`/analyze?ticker=${encodeURIComponent(item.name)}`}
                    className={cn(
                      ROW_GRID,
                      "px-[18px] py-[13px] border-b border-neutral-100 dark:border-[#18271f] last:border-0",
                      "hover:bg-surface-canvas dark:hover:bg-[#13211a] transition-colors"
                    )}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <ValueMedal item={item} />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-neutral-900 dark:text-white truncate leading-tight">{item.name}</p>
                        <p className="text-xs font-mono tracking-[0.03em] text-neutral-600 dark:text-white/70 mt-0.5">{item.ticker}</p>
                      </div>
                    </div>

                    <div className="min-w-0">
                      {strategy && (
                        <span className={cn(
                          "inline-block px-1.5 py-0.5 rounded text-xs font-semibold",
                          STRATEGY_BADGE[strategy] ?? "bg-surface-canvas text-neutral-500 dark:bg-white/10 dark:text-white/70"
                        )}>
                          {strategyText(strategy, "label", strategy)}
                        </span>
                      )}
                    </div>

                    <span className="hidden sm:block text-[13px] font-mono font-extrabold tabular-nums text-brand-ink dark:text-[#4ade80] text-right">
                      {ncav > 0 ? `${ncav.toFixed(2)}x` : "—"}
                    </span>
                    <span className="hidden sm:block text-[13px] font-mono tabular-nums text-neutral-600 dark:text-white/70 text-right">
                      {pbr > 0 ? pbr.toFixed(2) : "—"}
                    </span>
                    <span className="hidden sm:block text-[13px] font-mono tabular-nums text-neutral-600 dark:text-white/70 text-right">
                      {per > 0 ? per.toFixed(1) : "—"}
                    </span>
                    <span className="hidden sm:block text-[13px] font-mono tabular-nums text-neutral-600 dark:text-white/70 text-right">
                      {roe !== null && roe > 0 ? `${roe.toFixed(1)}%` : "—"}
                    </span>
                  </Link>
                );
              })}

              {rest > 0 && (
                <Link
                  href="/screener"
                  className="block px-[18px] py-3 bg-surface-canvas dark:bg-[#0c1712] text-center text-[11.5px] font-bold text-brand-ink dark:text-brand-ink hover:opacity-70 transition-opacity"
                >
                  {t("discoverRest", { count: String(rest) })}
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
