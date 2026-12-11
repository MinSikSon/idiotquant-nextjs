"use client";

import { useLocale, useTranslations } from "next-intl";
import { krStockDisplayName } from "@/lib/utils/krStockNames";
import { useState } from "react";
import Link from "next/link";
import {
  BarChart3, ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";

const QUICK_SEARCHES = [
  { label: "삼성전자",   ticker: "005930",  market: "KR" }, // i18n-ignore 원문 종목명·미표시 값, 표시는 krStockDisplayName·underZero
  { label: "SK하이닉스", ticker: "000660", market: "KR" }, // i18n-ignore 원문 종목명·미표시 값, 표시는 krStockDisplayName·underZero
  { label: "NAVER",      ticker: "035420",      market: "KR" },
  { label: "AAPL",       ticker: "AAPL",       market: "US" },
  { label: "NVDA",       ticker: "NVDA",       market: "US" },
  { label: "MSFT",       ticker: "MSFT",       market: "US" },
];

const GRADES = [
  { grade: "SSS", range: "NCAV +200%↑", desc: "extreme", bg: "bg-gradient-to-br from-pink-500 via-purple-500 to-cyan-500", text: "text-white" },
  { grade: "SS",  range: "NCAV +150%↑", desc: "strong",   bg: "bg-amber-500",  text: "text-white" },
  { grade: "S",   range: "NCAV +100%↑", desc: "undervalued",        bg: "bg-emerald-500", text: "text-white" },
  { grade: "A",   range: "NCAV +50%↑",  desc: "belowFair",     bg: "bg-slate-500",  text: "text-white" },
  { grade: "B",   range: "NCAV 0%↑",    desc: "fair",        bg: "bg-neutral-200 dark:bg-surface-dark-elevated", text: "text-neutral-700 dark:text-neutral-200" },
  { grade: "F",   range: "NCAV 0% 미만", desc: "overvalued",       bg: "bg-red-500",    text: "text-white" }, // i18n-ignore 원문 종목명·미표시 값, 표시는 krStockDisplayName·underZero
] as const;

const MODELS = [
  { name: "NCAV", category: "asset", color: "text-brand-ink", bg: "bg-brand-light dark:bg-brand-muted/30" },
  { name: "PBR", category: "asset", color: "text-cyan-600 dark:text-cyan-400", bg: "bg-cyan-50 dark:bg-cyan-950/30" },
  { name: "SRIM", label: "S-RIM", category: "earnings", color: "text-emerald-600 dark:text-emerald-400", bg: "bg-emerald-50 dark:bg-emerald-950/30" },
  { name: "DCF", category: "earnings", color: "text-purple-600 dark:text-purple-400", bg: "bg-purple-50 dark:bg-purple-950/30" },
  { name: "PER", category: "earnings", color: "text-indigo-600 dark:text-indigo-400", bg: "bg-indigo-50 dark:bg-indigo-950/30" },
  { name: "PEG", category: "earnings", color: "text-amber-600 dark:text-amber-400", bg: "bg-amber-50 dark:bg-amber-950/30" },
] as const;

const MOCK_VALUATION = [
  { model: "NCAV",  target: "82,400", ret: "+7.9%",  pct: 32, up: true },
  { model: "S-RIM", target: "96,200", ret: "+26.0%", pct: 72, up: true },
  { model: "DCF",   target: "88,500", ret: "+15.8%", pct: 52, up: true },
  { model: "PER",   target: "74,100", ret: "−3.1%",  pct: 18, up: false },
  { model: "PBR",   target: "79,800", ret: "+4.5%",  pct: 28, up: true },
];

export const SearchGuide = ({ onSelect, market, showAnalysis = true }: { showAnalysis?: boolean; onSelect?: (value: string) => void; market?: "KR" | "US" }) => {
  const locale = useLocale();
  const t = useTranslations("searchGuide");
  const valuation = useTranslations("valuation");
  const [selectedModel, setSelectedModel] = useState<string | null>(null);
  const [hoveredModel, setHoveredModel] = useState<string | null>(null);

  return (
    <div className="w-full bg-surface-canvas dark:bg-surface-dark-canvas">

      <section className="search-quick-options px-0 pb-6">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="guide-quick-label text-[11px] text-neutral-400 font-medium">{t("quick")}</span>
            {QUICK_SEARCHES.filter(q => !market || q.market === market).map(q => {
              const name = q.market === "KR" ? krStockDisplayName(q.ticker, q.label, locale) : q.label;
              const caption = q.market === "KR" && locale !== "ko" ? `${name} · ${q.ticker}` : name;
              const content = <><span className="text-[9px] font-semibold opacity-50 uppercase tracking-wider">{q.market}</span>{caption}<ChevronRight className="w-3 h-3 opacity-40" /></>;
              const className = cn("guide-quick-search inline-flex min-h-11 items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-colors", "bg-transparent text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-surface-dark-hover");
              return onSelect ? <button type="button" key={q.ticker} onClick={() => onSelect(q.ticker)} className={className}>{content}</button>
                : <Link key={q.ticker} href={`/analyze?ticker=${encodeURIComponent(q.ticker)}`} className={className}>{content}</Link>;
            })}
          </div>
        </div>
      </section>

      {showAnalysis && <details className="border-t border-neutral-200 dark:border-border-subtle-dark">
        <summary className="cursor-pointer py-4 text-sm font-medium text-neutral-600 dark:text-neutral-300">{t("exampleAndMethod")}</summary>
      {/* ── Output Preview ── */}
      <section className="px-4 pb-16 border-t border-neutral-200 dark:border-border-subtle-dark pt-12">
        <div className="max-w-[1600px] lg:max-w-none mx-auto">
          <div className="text-center mb-8">
            <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest mb-1.5 font-mono">Output Preview</p>
            <h2 className="text-xl font-semibold text-neutral-900 dark:text-white tracking-tight">{t("sampleHeading")}</h2>
            {/* i18n-ignore 원문 종목명, 표시는 krStockDisplayName */}
            <p className="text-xs text-neutral-400 mt-1.5">{t("sample", { stock: krStockDisplayName("005930", "삼성전자", locale) })}</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-3">
            {[
              { label: t("ncavRatio"), value: "1.47x", desc: t("ncavBasis"), color: "text-emerald-600 dark:text-emerald-400" },
              { label: "PBR",       value: "1.40x", desc: t("pbrBasis"),       color: "text-neutral-700 dark:text-neutral-200" },
              { label: "PER",       value: "12.5x", desc: t("perBasis"),       color: "text-neutral-700 dark:text-neutral-200" },
              { label: "EPS",       value: "₩6.3K", desc: t("epsBasis"),         color: "text-neutral-700 dark:text-neutral-200" },
            ].map(m => (
              <div key={m.label} className="bg-surface-card dark:bg-surface-dark-card rounded-2xl border border-neutral-200 dark:border-border-subtle-dark p-3.5">
                <p className="text-[9px] font-bold text-neutral-400 uppercase tracking-wider mb-1">{m.label}</p>
                <p className={cn("text-xl font-semibold font-mono tabular-nums leading-none", m.color)}>{m.value}</p>
                <p className="text-[9px] text-neutral-400 mt-1">{m.desc}</p>
              </div>
            ))}
          </div>

          <div className="bg-surface-card dark:bg-surface-dark-card rounded-2xl border border-neutral-200 dark:border-border-subtle-dark overflow-hidden">
            <div className="px-5 py-3.5 border-b border-neutral-100 dark:border-border-subtle-dark flex items-center gap-2">
              <BarChart3 className="w-3.5 h-3.5 text-neutral-400" />
              <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">{t("target")}</span>
              <span className="ml-auto text-[9px] font-mono font-semibold text-neutral-400 bg-surface-canvas dark:bg-surface-dark-canvas px-2 py-0.5 rounded uppercase tracking-wider">Sample</span>
            </div>
            <div className="p-4 space-y-1.5">
              {MOCK_VALUATION.map(r => (
                <div key={r.model} className="flex items-center gap-3 px-3 py-2 rounded-xl">
                  <span className="w-10 text-[11px] font-semibold font-mono text-neutral-500 dark:text-neutral-400 shrink-0">{r.model}</span>
                  <div className="flex-1 h-1.5 bg-surface-canvas dark:bg-surface-dark-canvas rounded-full overflow-hidden">
                    <div className={cn("h-full rounded-full", r.up ? "bg-emerald-500" : "bg-red-400")} style={{ width: `${r.pct}%` }} />
                  </div>
                  <span className="text-xs font-semibold font-mono text-neutral-700 dark:text-neutral-300 tabular-nums w-14 text-right">₩{r.target}</span>
                  <span className={cn(
                    "text-xs font-semibold font-mono tabular-nums w-12 text-right px-1.5 py-0.5 rounded",
                    r.up
                      ? "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30"
                      : "text-red-500 dark:text-red-400 bg-red-50 dark:bg-red-950/30"
                  )}>
                    {r.ret}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Grade + Models ── */}
      <section className="px-4 py-14 border-t border-neutral-200 dark:border-border-subtle-dark bg-surface-card dark:bg-surface-dark">
        <div className="max-w-[1600px] lg:max-w-none mx-auto space-y-12">

          {/* Grade scale */}
          <div>
            <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest mb-1.5 font-mono">NCAV Grade</p>
            <h2 className="text-xl font-semibold text-neutral-900 dark:text-white tracking-tight mb-1">{t("grades")}</h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-6">
              {t("gradesBasis")}
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 mb-4">
              {GRADES.map(g => (
                <div key={g.grade} className="flex flex-col items-center gap-2.5 p-3.5 bg-surface-canvas dark:bg-surface-dark-card rounded-xl border border-neutral-200 dark:border-border-subtle-dark text-center">
                  <span className={cn("w-9 h-9 rounded-lg flex items-center justify-center text-sm font-semibold font-mono", g.bg, g.text)}>
                    {g.grade}
                  </span>
                  <div>
                    <p className="text-[10px] font-semibold font-mono text-neutral-600 dark:text-neutral-400 leading-tight">{g.grade === "F" ? t("underZero") : g.range}</p>
                    <p className="text-[9px] text-neutral-400 dark:text-neutral-500 mt-0.5">{t(g.desc)}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 px-4 py-3 bg-surface-canvas dark:bg-surface-dark-card rounded-xl border border-neutral-200 dark:border-border-subtle-dark text-xs">
              <span className="text-neutral-500 dark:text-neutral-400 font-medium">{t("graham")}</span>
              <code className="font-mono font-semibold text-brand-ink bg-brand-light dark:bg-brand-muted/30 px-2.5 py-1 rounded-lg border border-brand-light-hover/50 dark:border-brand/40">
                {t("marketCap")} {'<'} NCAV × 0.67
              </code>
              <span className="text-neutral-400 dark:text-neutral-500">{t("gradeS")}</span>
            </div>
          </div>

          {/* Valuation models */}
          <div>
            <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest mb-1.5 font-mono">Valuation Models</p>
            <h2 className="text-xl font-semibold text-neutral-900 dark:text-white tracking-tight mb-1">{t("models")}</h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-6">
              {t("methods")}
            </p>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mb-3 sm:hidden">{t("tap")}</p>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mb-3 hidden sm:block">{t("hover")}</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {MODELS.map(m => {

                const isExplained = (hoveredModel ?? selectedModel) === m.name;
                return (
                  <div
                    key={m.name}
                    onPointerEnter={event => { if (event.pointerType === "mouse") setHoveredModel(m.name); }}
                    onPointerLeave={event => { if (event.pointerType === "mouse") setHoveredModel(null); }}
                    className="p-3.5 bg-surface-canvas dark:bg-surface-dark-card rounded-xl border border-neutral-200 dark:border-border-subtle-dark"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setHoveredModel(null);
                        setSelectedModel(current => current === m.name ? null : m.name);
                      }}
                      onFocus={event => { if (event.currentTarget.matches(":focus-visible")) setHoveredModel(m.name); }}
                      onBlur={() => setHoveredModel(null)}
                      aria-expanded={isExplained}
                      aria-controls={isExplained ? `guide-model-${m.name}` : undefined}
                      className="w-full flex items-center gap-3.5 text-left rounded-md focus-visible:outline-2 focus-visible:outline-brand-ink"
                    >
                      <span className={cn("px-2.5 py-1.5 rounded-lg font-semibold font-mono text-sm tracking-tight shrink-0 min-w-[3.5rem] text-center", m.bg, m.color)}>
                        {"label" in m ? m.label : m.name}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[9px] font-bold text-neutral-400 uppercase tracking-wider mb-0.5">{valuation(m.category)}</span>
                        <span className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 leading-snug break-keep">{valuation(`${m.name}Short`)}</span>
                      </span>
                      <ChevronRight className={cn("w-3.5 h-3.5 shrink-0 text-neutral-400 transition-transform", isExplained && "rotate-90")} />
                    </button>
                    {isExplained && (
                      <div id={`guide-model-${m.name}`} className="mt-3 pt-3 border-t border-neutral-200 dark:border-border-subtle-dark text-[11px] leading-relaxed text-neutral-600 dark:text-neutral-300 break-keep">
                        <p><strong className="text-neutral-900 dark:text-white">{valuation("how")}</strong> · {valuation(`${m.name}Detail`)}</p>
                        <p className="mt-1.5"><strong className="text-neutral-900 dark:text-white">{valuation("caution")}</strong> · {valuation(`${m.name}Caution`)}</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      </details>}
    </div>
  );
};
