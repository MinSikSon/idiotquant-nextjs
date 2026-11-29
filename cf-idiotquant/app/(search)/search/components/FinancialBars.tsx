"use client";

import { useTranslations } from "next-intl";
import { useFinancialLabels } from "@/i18n/financial-labels";
import { cn } from "@/lib/utils";
import { LockedAnalysisValue } from "@/components/locked-analysis-value";
import styles from "./FinancialBars.module.css";
import {
    barGeometry, periodDelta, fmtEok, fmtUsd, usdBlockFormatter,
    type BarModel, type BarItem, type StackRow, type Tone,
} from "./financialBarsData";

// 토큰 하나에서 막대·점·스택 색이 전부 나온다 — 항목마다 색 클래스를 따로 붙이면
// 다크 모드 대응이 두 배가 되고 색이 어긋나기 시작한다.
const TONE_BG: Record<Tone, string> = {
    green: "bg-brand-ink",
    rose: "bg-[#d4525c]",
    emerald: "bg-emerald-500",
    indigo: "bg-indigo-500",
    violet: "bg-violet-500",
    teal: "bg-teal-500",
    amber: "bg-amber-500",
};

type Unit = "eok" | "usd";
const blockFormatter = (unit: Unit, values: (number | null)[]) =>
    unit === "eok" ? fmtEok : usdBlockFormatter(values);

// ── 구성 스택 ────────────────────────────────────────────────────────────
function Stack({ row, unit }: { row: StackRow; unit: Unit }) {
    const t = useTranslations("finance");
    const label = useFinancialLabels();
    const format = (value: number | null) => unit === "usd" ? fmtUsd(value)
        : value === null ? "—" : t("krwAmount", { amount: fmtEok(value) });
    return (
        <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 break-keep">
                <p className="text-[13px] font-bold text-neutral-800 dark:text-neutral-100">{label(row.title)}</p>
                {row.note && <span className="text-[13px] font-semibold text-neutral-600 dark:text-neutral-300">{t(row.note.label, { value: format(row.note.value) })}</span>}
            </div>
            <div className={cn(styles.stackBar, "flex h-7 rounded-lg overflow-hidden bg-neutral-100 dark:bg-[#322f2a]")}>
                {row.segs.map(seg => (
                    <div
                        key={seg.label}
                        title={`${label(seg.label)} ${seg.pct.toFixed(1)}%`}
                        style={{ width: `${seg.pct}%` }}
                        className={cn(
                            "relative grid place-items-center min-w-0 overflow-hidden whitespace-nowrap font-mono text-[13px] sm:text-[15px] font-bold",
                            TONE_BG[seg.tone],
                            seg.pale ? "text-neutral-900 dark:text-white" : "text-white"
                        )}
                    >
                        {seg.pale && <span aria-hidden="true" className="absolute inset-0 bg-white/70 dark:bg-black/30" />}
                        <span className={cn(styles.stackText, "relative")}>{seg.pct >= 20 ? `${label(seg.label)} ${Math.round(seg.pct)}%` : seg.pct >= 6 ? `${Math.round(seg.pct)}%` : ""}</span>
                    </div>
                ))}
            </div>
            <div className={cn(styles.stackLabels, "flex-wrap gap-x-3 gap-y-1 text-[13px] text-neutral-600 dark:text-neutral-300")}>
                {row.segs.map(seg => (
                    <span key={seg.label} className="inline-flex items-center gap-1.5">
                        <i aria-hidden="true" className={cn("h-2 w-2 shrink-0 rounded-sm", TONE_BG[seg.tone])} />
                        {label(seg.label)} {Math.round(seg.pct)}%
                    </span>
                ))}
            </div>
            {row.legend && (
                <div className="flex flex-wrap gap-x-3.5 gap-y-1 text-[13px] text-neutral-500 dark:text-neutral-400">
                    {row.legend.map(l => (
                        <span key={l.label} className="inline-flex items-center gap-1.5">
                            <i className={cn("w-2 h-2 rounded-sm shrink-0", TONE_BG[l.tone])} />
                            {l.label === "operatingMargin" ? t(l.label, { value: format(l.value), margin: l.margin }) : t(l.label, { value: format(l.value) })}
                        </span>
                    ))}
                </div>
            )}
        </div>
    );
}

// ── 증감 배지 ────────────────────────────────────────────────────────────
function DeltaBadge({ item, showHistory }: { item: BarItem; showHistory: boolean }) {
    const t = useTranslations("finance");
    if (item.hideDelta) return null;
    const d = periodDelta(item.values);
    if (!showHistory) return d.pct !== null || d.turnedLoss ? <LockedAnalysisValue /> : null;
    if (d.turnedLoss) return <span className="font-mono text-[15px] font-bold text-rose-700 dark:text-rose-300">{t("turnedLoss")}</span>;

    // 현금흐름처럼 음수가 정상인 항목은 변화율이 오해를 부른다 — 유출이 −4,200 → −5,900 으로
    // 커진 것을 "−40.5%" 로 적으면 줄어든 것처럼 읽힌다. 규모의 방향으로 바꿔 말한다.
    if (item.neutral) {
        const latest = item.values.find(v => v !== null) ?? null;
        const oldest = [...item.values].reverse().find(v => v !== null) ?? null;
        if (latest !== null && oldest !== null && latest < 0 && oldest < 0) {
            return (
                <span className="font-mono text-[15px] font-bold text-neutral-600 dark:text-neutral-300">
                    {t(Math.abs(latest) >= Math.abs(oldest) ? "outflowUp" : "outflowDown")}
                </span>
            );
        }
    }

    if (d.pct === null) return null;
    // 방향이 아니라 좋고/나쁨으로 칠한다 — 부채·비용은 늘면 나쁘다.
    const good = item.costLike ? d.pct < 0 : d.pct > 0;
    const flat = Math.abs(d.pct) < 0.05;
    return (
        <span className={cn(
            "font-mono text-[15px] font-bold tabular-nums",
            item.neutral || flat ? "text-neutral-600 dark:text-neutral-300"
                : good ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"
        )}>
            {t("periodDelta", { count: d.spanCount, change: flat ? "±0.0%" : `${d.pct > 0 ? "+" : "−"}${Math.abs(d.pct).toFixed(1)}%` })}
        </span>
    );
}

// ── 항목 하나(최근 → 과거) ───────────────────────────────────────────────
function compactPeriod(period: string) {
    const dates = period.match(/\d{4}-\d{2}-\d{2}/g);
    const date = dates?.at(-1)?.slice(2).replaceAll("-", ".")
        ?? period.replace(/^(\d{2})(\d{2})\./, "$2.").replace(/^FY(\d{4})$/, "$1");
    const basis = period.includes(" · ") ? period.split(" · ").at(-1)?.replace("분기 공시", "분기") : undefined;
    return { date, basis };
}

function TrendBlock({ item, periods, unit, showHistory }: { item: BarItem; periods: string[]; unit: Unit; showHistory: boolean }) {
    const t = useTranslations("finance");
    const label = useFinancialLabels();
    const visibleValues = showHistory ? item.values : item.values.slice(0, 1);
    const geo = barGeometry(visibleValues);
    const f = blockFormatter(unit, visibleValues);
    const latest = visibleValues.find(v => v !== null) ?? null;

    if (item.values.every(v => v === null)) {
        return (
            <div className="flex min-h-11 items-center justify-between gap-3 border-b border-neutral-100 py-2 text-[13px] dark:border-neutral-800">
                <span className="font-semibold text-neutral-700 dark:text-neutral-300 break-keep">{label(item.label)}</span>
                <span className="shrink-0 whitespace-nowrap text-neutral-500 dark:text-neutral-400">{t("noData")}</span>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-baseline gap-1.5">
                <span className={cn(
                    "text-[13px] font-bold flex items-center gap-1.5",
                    item.isTotal ? "text-neutral-900 dark:text-white" : "text-neutral-700 dark:text-neutral-300"
                )}>
                    {item.isTotal && <i className={cn("w-[3px] h-3 rounded-full shrink-0", TONE_BG[item.tone])} />}
                    {label(item.label)}
                </span>
                <DeltaBadge item={item} showHistory={showHistory} />
                <span className={cn(
                    "ml-auto hidden sm:block shrink-0 whitespace-nowrap font-mono text-[13px] font-semibold tabular-nums",
                    latest !== null && latest < 0 ? "text-rose-700 dark:text-rose-300" : "text-neutral-900 dark:text-white"
                )}>
                    {f(latest)}
                </span>
            </div>

            {item.values.map((v, i) => {
                const bar = geo.bars[i];
                const isLatest = i === 0;
                const locked = !showHistory && !isLatest && v !== null;
                const period = periods[i] ?? "";
                const { date, basis } = compactPeriod(period);
                const basisLabel = basis === "분기" ? t("quarter") : basis === "연간" ? t("annual") : basis;
                const periodLabel = basisLabel ? `${date} · ${basisLabel}` : date;
                return (
                    <div key={periods[i] ?? i} className={cn(styles.periodRow, "grid min-h-7 sm:min-h-8 grid-cols-[4rem_minmax(0,1fr)_4.25rem] sm:grid-cols-[4.5rem_minmax(0,1fr)_4rem] items-center gap-1.5")}>
                        <span className={cn(
                            "flex flex-col whitespace-nowrap font-mono text-[13px] leading-4 tabular-nums",
                            isLatest ? "font-bold text-neutral-700 dark:text-neutral-200" : "text-neutral-500 dark:text-neutral-400"
                        )} title={periodLabel} aria-label={periodLabel}>
                            <span aria-hidden="true">{date}</span>
                            {basis && <span aria-hidden="true" className="text-[13px] font-normal leading-3 text-neutral-500 dark:text-neutral-400">{basisLabel}</span>}
                        </span>

                        <div className={cn(
                            "relative rounded bg-neutral-100 dark:bg-[#322f2a]",
                            isLatest ? "h-3" : "h-2"
                        )}>
                            {bar && geo.zeroPct > 0 && (
                                <span className="absolute -inset-y-0.5 w-px bg-neutral-400/50 dark:bg-neutral-500/50" style={{ left: `${geo.zeroPct}%` }} />
                            )}
                            {locked && <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1/2 rounded bg-neutral-400 blur-[3px] dark:bg-neutral-500" />}
                            {bar && !bar.empty && bar.pct > 0 && (
                                <span
                                    className={cn(
                                        "absolute inset-y-0 rounded",
                                        bar.negative ? "bg-[#d4525c]" : TONE_BG[item.tone],
                                        isLatest ? "opacity-100" : "opacity-40"
                                    )}
                                    style={bar.negative
                                        ? { right: `${100 - geo.zeroPct}%`, width: `${bar.pct}%` }
                                        : { left: `${geo.zeroPct}%`, width: `${bar.pct}%` }}
                                />
                            )}
                        </div>

                        <span className={cn(
                            "whitespace-nowrap text-right font-mono tabular-nums",
                            isLatest ? "text-[13px] font-bold text-neutral-800 dark:text-neutral-100" : "text-[13px] text-neutral-500 dark:text-neutral-400",
                            !locked && v !== null && v < 0 && "text-rose-700 dark:text-rose-300"
                        )}>
                            {locked ? <LockedAnalysisValue /> : f(v)}
                        </span>
                    </div>
                );
            })}
        </div>
    );
}

// ── 명세서 한 장 ─────────────────────────────────────────────────────────
function StatementCard({ model, unit, showHistory }: { model: BarModel; unit: Unit; showHistory: boolean }) {
    const t = useTranslations("finance");
    const label = useFinancialLabels();
    return (
        <div className="bg-transparent sm:bg-white dark:sm:bg-surface-dark-card rounded-none border-0 sm:rounded-xl sm:border border-neutral-200 dark:border-border-subtle-dark overflow-hidden">
            <div className={cn(styles.statementHeader, "px-0 sm:px-5 py-2 sm:py-3.5 border-b border-neutral-100 dark:border-border-subtle-dark flex flex-wrap items-baseline gap-x-3 gap-y-1")}>
                <h4 className="text-[15px] font-semibold text-neutral-800 dark:text-neutral-100">{label(model.title)}</h4>
                <span className="font-mono text-[13px] text-neutral-600 dark:text-neutral-300">
                    {compactPeriod(model.periods[0] ?? "").date} → {compactPeriod(model.periods[model.periods.length - 1] ?? "").date}
                     · {unit === "eok" ? t("krwUnit") : "USD"}
                </span>
            </div>

            {model.stacks.length > 0 && (
                <div className={cn(styles.statementStacks, "px-3 sm:px-5 py-3 sm:py-4 bg-surface-canvas dark:bg-surface-dark border-b border-neutral-100 dark:border-border-subtle-dark flex flex-col gap-2 sm:gap-3.5")}>
                    <span className="text-sm font-semibold text-neutral-600 dark:text-neutral-300">
                        {t("composition", { date: compactPeriod(model.periods[0] ?? "").date })}
                    </span>
                    {model.stacks.map(s => <Stack key={s.title} row={s} unit={unit} />)}
                </div>
            )}

            <div className={cn(styles.statementBody, "px-0 sm:px-5 pb-3 sm:pb-5")}>
                {model.groups.map(g => (
                    <div key={label(g.labelEn)}>
                        <div className={cn(styles.groupTitle, "flex items-center gap-1.5 mt-3 sm:mt-5 mb-1.5 sm:mb-2 text-sm font-semibold text-neutral-600 dark:text-neutral-300")}>
                            <i className={cn("w-[7px] h-[7px] rounded-full shrink-0", TONE_BG[g.tone])} />
                            {label(g.labelEn)}
                        </div>
                        <div className={cn(styles.groupItems, "grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 sm:gap-y-4")}>
                            {g.items.map(item => (
                                <TrendBlock key={label(item.label)} item={item} periods={model.periods} unit={unit} showHistory={showHistory} />
                            ))}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

export function FinancialBars({ bs, is, unit, showHistory = true }: { bs: BarModel | null; is: BarModel | null; unit: Unit; showHistory?: boolean }) {
    const t = useTranslations("finance");
    if (!bs && !is) return null;
    return (
        <div className={cn(styles.statements, "flex min-w-0 flex-col gap-3 sm:gap-4")}>
            {bs && <StatementCard model={bs} unit={unit} showHistory={showHistory} />}
            {is && <StatementCard model={is} unit={unit} showHistory={showHistory} />}
            <details className="text-[13px] leading-relaxed text-neutral-600 dark:text-neutral-400">
                <summary className="flex min-h-11 cursor-pointer items-center font-medium">{t("readChart")}</summary>
                <p>{t("latest")} {showHistory ? t("comparePeriods") : t("loginHistory")}</p>
                <p className="mt-2">{showHistory && t("scales")} {t("stackTotal")}</p>
                {unit === "eok" && <p className="mt-2">{t("krTax")}</p>}
                {unit === "usd" && <p className="mt-2">{t("usTax")}</p>}
                {unit === "usd" && <p className="mt-2">{t("usdUnits")}</p>}
            </details>
        </div>
    );
}
