"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { CONTROL_FOCUS_CLS, CONTROL_INPUT_CLS } from "@/lib/ui-controls";
import { assetGoalProgress } from "@/lib/assetGoal";

export default function AssetGoal({ target, current, onChange, format, unit, max, note, children }: {
    target: number;
    current: number | null;
    onChange: (value: number) => void;
    format: (value: number) => string;
    unit: string;
    max: number;
    note: string;
    children?: React.ReactNode;
}) {
    const t = useTranslations("common.assetGoal");
    const locale = useLocale();
    const [draft, setDraft] = useState<string | null>(null);
    const progress = current === null ? null : assetGoalProgress(current, target);
    return (
        <section aria-label={t("title")} className="rounded-2xl border border-neutral-200 dark:border-border-subtle-dark bg-surface-card dark:bg-surface-dark-card p-4 text-neutral-800 dark:text-neutral-100">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="text-[13px] font-bold flex flex-wrap items-center gap-2">
                    {t("title")}
                    <input type="text" inputMode="decimal" aria-label={t("inputLabel", { unit })}
                        value={draft ?? String(target)}
                        onFocus={e => e.currentTarget.select()}
                        onChange={e => {
                            const raw = e.target.value;
                            if (!/^\d*\.?\d*$/.test(raw)) return;
                            setDraft(raw);
                            if (raw !== "" && Number.isFinite(Number(raw))) {
                                onChange(Math.min(max, Number(raw)));
                            }
                        }}
                        onBlur={() => setDraft(null)}
                        className={cn(CONTROL_INPUT_CLS, "w-40 max-w-full bg-surface-canvas dark:bg-surface-dark-canvas px-3 py-2 text-base sm:text-sm text-right tabular-nums")} />
                    <span className="text-xs text-neutral-600 dark:text-neutral-400">{unit}</span>
                </label>
                {target > 0 && <button type="button" onClick={() => { setDraft(null); onChange(0); }} className={cn("min-h-11 min-w-11 rounded-lg px-2 text-xs font-semibold text-neutral-600 dark:text-neutral-400", CONTROL_FOCUS_CLS)}>{t("clear")}</button>}
            </div>
            <p className="mt-2 text-[11px] text-neutral-600 dark:text-neutral-400">{note} · {t("unsetHint")}</p>
            {target > 0 && (progress ? (
                <div className="mt-3 space-y-2 text-xs">
                    <div className="flex flex-wrap justify-between gap-2 font-bold">
                        <span>{progress.reached ? t("reached") : t("rate")} {progress.percent.toLocaleString(locale, { maximumFractionDigits: 1 })}%</span>
                        <span>{format(current!)} / {format(target)}</span>
                    </div>
                    <div role="progressbar" aria-label={t("rateLabel")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, progress.percent)} className="h-2 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
                        <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${Math.min(100, progress.percent)}%` }} />
                    </div>
                    <p>{progress.reached ? t("reachedMessage") : t("remaining", { amount: format(progress.remaining) })}</p>
                    {children}
                </div>
            ) : <p className="mt-3 text-xs">{t("saveHint")}</p>)}
        </section>
    );
}
