"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { STRATEGY_HEX, STRATEGY_PRESETS_CLIENT } from "@/lib/constants/strategies";
import { scanRoePercent } from "@/lib/utils/scanFinancials";


// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Item = Record<string, any>;
const num = (v: unknown) => { const n = Number(v); return isNaN(n) ? 0 : n; };
const roeOf = scanRoePercent;
const p95 = (xs: number[]) => {
  const v = xs.filter(x => x > 0).sort((a, b) => a - b);
  return v.length ? v[Math.min(v.length - 1, Math.floor(v.length * 0.95))] : 0;
};

const CARD = "border-b border-neutral-200 dark:border-border-subtle-dark py-4";
const AXIS = "text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400";

export function ResultSummary({ list }: { list: Item[] }) {
  const t = useTranslations("screener.summary");
  if (list.length === 0) return null;

  const scatter = list.filter(i => num(i.pbr) > 0);
  const xMax = Math.max(p95(scatter.map(i => num(i.pbr))), 0.1);
  const yMax = Math.max(p95(scatter.map(i => roeOf(i))), 1);
  const dots = scatter.map(i => {
    const strategy = STRATEGY_PRESETS_CLIENT.find(p => p.clientFilter?.(i))?.id ?? i.strategies?.[0];
    return {
      ticker: i.ticker,
      name: i.name,
      pbr: num(i.pbr),
      roe: roeOf(i),
      x: Math.min(num(i.pbr) / xMax, 1) * 100,
      y: Math.min(Math.max(roeOf(i), 0) / yMax, 1) * 100,
      size: 9,
      color: (strategy && STRATEGY_HEX[strategy]) || "#a3a3a3",
    };
  });

  return (
    <div className="mb-4">

      <div className={CARD}>
        <div className="flex items-baseline justify-between gap-2 mb-2.5">
          <p className="text-base font-semibold text-neutral-800 dark:text-neutral-100">{t("title")}</p>
          <span className="text-xs text-neutral-500 dark:text-neutral-400 shrink-0">{t("colorLegend")}</span>
        </div>

        <div className="flex gap-1.5">
          {/* 세로축 눈금 — 위가 큰 값. 축 이름(ROE)을 값 옆에 붙여 두면 무엇을 재는 축인지
              범례를 찾지 않아도 안다. */}
          <div className="w-[64px] shrink-0 h-[180px] flex flex-col justify-between items-end">
            {/* 눈금 글자의 가운데가 그 값의 높이에 오도록 위아래 끝만 반 칸씩 당긴다 */}
            <span className={cn(AXIS, "-translate-y-1/2")}>ROE {yMax.toFixed(0)}%</span>
            <span className={AXIS}>{(yMax / 2).toFixed(0)}%</span>
            <span className={cn(AXIS, "translate-y-1/2")}>0%</span>
          </div>

          <div className="relative flex-1 h-[180px] border-l border-b border-neutral-200 dark:border-border-subtle-dark">
            {[25, 50, 75].map(v => (
              <div key={`h${v}`} className="absolute inset-x-0 border-t border-neutral-200/60 dark:border-border-subtle-dark" style={{ bottom: `${v}%` }} />
            ))}
            {/* 세로 격자 — 가로축 눈금(0 · 중간 · 최대)을 눈으로 따라가게 해 준다 */}
            {[25, 50, 75].map(v => (
              <div key={`v${v}`} className="absolute inset-y-0 border-l border-neutral-200/60 dark:border-border-subtle-dark" style={{ left: `${v}%` }} />
            ))}
            {/* 색 = 전략. 위 '결과 분포' 카드의 전략 띠가 같은 색을 쓰므로 그게 곧 범례다. */}
            {dots.map(d => (
              <span
                key={d.ticker}
                title={`${d.name} · PBR ${d.pbr.toFixed(2)} · ROE ${d.roe.toFixed(1)}%`}
                className="absolute rounded-full opacity-75 -translate-x-1/2 translate-y-1/2 ring-[1.5px] ring-white dark:ring-surface-dark-card"
                style={{ left: `${d.x}%`, bottom: `${d.y}%`, width: d.size, height: d.size, background: d.color }}
              />
            ))}
          </div>
        </div>

        {/* 가로축 눈금 — 왼쪽 여백은 세로축 눈금 칸과 같은 폭이라 0 이 축 시작점에 선다 */}
        <div className="flex gap-1.5 mt-1">
          <span className="w-[64px] shrink-0" />
          <div className="flex-1 flex justify-between">
            <span className={AXIS}>PBR 0</span>
            <span className={AXIS}>{(xMax / 2).toFixed(2)}</span>
            <span className={AXIS}>{xMax.toFixed(2)}</span>
          </div>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400 break-keep">
          {t.rich("axisNote", { b: chunks => <span className="font-bold text-brand-ink">{chunks}</span> })}
        </p>
      </div>

    </div>
  );
}

const TERMS = [
  { term: "ncavTerm", rule: "≥ 1.0", desc: "ncavDesc" },
  { term: "PBR", rule: "< 0.5", desc: "pbrDesc" },
  { term: "ROE", rule: "≥ 8%", desc: "roeDesc" },
] as const;

export function TermStrip() {
  const text = useTranslations("screener.summary");
  const [open, setOpen] = useState(() =>
    typeof window === "undefined" ? true : localStorage.getItem("screener:guide") !== "0"
  );
  const toggle = () => {
    setOpen(v => {
      localStorage.setItem("screener:guide", v ? "0" : "1");
      return !v;
    });
  };

  return (
    <div className="mb-4 border-b border-neutral-200 dark:border-border-subtle-dark">
      <button type="button" onClick={toggle} aria-expanded={open}
        className="flex min-h-11 w-full items-center justify-between gap-2 text-left text-base font-semibold text-neutral-800 dark:text-neutral-100">
        {text("termsTitle")}
        <ChevronDown size={16} aria-hidden="true" className={open ? "rotate-180" : undefined} />
      </button>
      {open && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-4 pt-2">
          {TERMS.map(t => (
            <div key={t.term} className="min-w-0">
              <div className="flex items-center gap-1.5 mb-1.5">
                <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">{t.term === "ncavTerm" ? text(t.term) : t.term}</span>
                <span className="px-1.5 py-0.5 rounded bg-brand-ink/10 text-brand-ink text-xs font-mono font-semibold">{t.rule}</span>
              </div>
              <p className="text-sm leading-relaxed text-neutral-500 dark:text-neutral-400 break-keep">{text(t.desc)}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
