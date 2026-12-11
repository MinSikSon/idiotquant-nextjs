"use client";

import { useId, useState } from "react";
import { Coins, ChevronDown, Pencil, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { DetailHelp } from "./detailHelp";
import { useWon } from "./money";

export interface RefillData {
    has_account: boolean;
    monthly_budget_krw: number;
    period_minutes: number;
    market_hours: string;
    active_count: number;
    per_tick_total: number;
    per_tick_per_stock: number;
    monthly_per_stock: number;
    saveState?: "init" | "pending" | "fulfilled" | "rejected";
}

export default function RefillSettings({
    data,
    isMaster,
    onSave,
}: {
    data: RefillData;
    isMaster?: boolean;
    onSave: (monthlyBudgetKrw: number) => void;
}) {
    const t = useTranslations("balanceTrading.refill");
    const won = useWon();
    const editorId = useId();
    const { saveState, has_account: hasAccount, monthly_budget_krw: savedBudget } = data;
    const canEdit = !!isMaster && hasAccount;
    const [editing, setEditing] = useState(saveState === "rejected" && canEdit);
    const [previousSave, setPreviousSave] = useState({ saveState, isMaster, hasAccount });
    const [previousBudget, setPreviousBudget] = useState(savedBudget);
    const [budget, setBudget] = useState(() => String(savedBudget ?? 0));
    if (!Object.is(savedBudget, previousBudget)) {
        setPreviousBudget(savedBudget);
        setBudget(String(savedBudget ?? 0));
    }
    if (previousSave.saveState !== saveState || previousSave.isMaster !== isMaster || previousSave.hasAccount !== hasAccount) {
        setPreviousSave({ saveState, isMaster, hasAccount });
        if (saveState === "fulfilled") setEditing(false);
        else if (saveState === "rejected" && canEdit) setEditing(true);
    }

    const saving = data.saveState === "pending";
    const dirty = String(data.monthly_budget_krw ?? 0) !== budget.trim();
    const amount = Number(budget);
    const canSave = canEdit && dirty && budget.trim() !== "" && Number.isFinite(amount) && amount >= 0 && !saving;
    const editorOpen = editing;

    return (
        <section className="rounded-xl border border-neutral-200 bg-surface-card px-2.5 py-1.5 dark:border-border-subtle-dark dark:bg-surface-dark-card sm:p-4" aria-label={t("section")}>
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                <h4 className="flex items-center gap-1.5 text-sm font-bold text-neutral-900 dark:text-neutral-100"><Coins size={15} className="text-neutral-900 dark:text-neutral-100" />{t("title")}<DetailHelp label={t("title")}>{t("help", { minutes: data.period_minutes, hours: data.market_hours || t("defaultHours") })}</DetailHelp></h4>
                {canEdit ? <button type="button" aria-expanded={editorOpen} aria-controls={editorId} disabled={saving} onClick={() => { if (!editorOpen) setBudget(String(data.monthly_budget_krw ?? 0)); setEditing(!editorOpen); }} className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-xs font-bold text-neutral-900 dark:text-neutral-100 hover:bg-neutral-900/10 dark:hover:bg-neutral-100/10 disabled:opacity-50"><Pencil size={12} />{t("edit")}</button> : <span className="text-xs text-neutral-400">{data.has_account ? t("readOnly") : t("noAccount")}</span>}
            </div>
            <dl className="mt-1 grid gap-1 sm:mt-2 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] sm:gap-3">
                <div className="min-w-0 flex flex-wrap items-baseline justify-between gap-x-2 sm:block"><dt className="text-xs text-neutral-500 dark:text-neutral-400">{t("monthly")}</dt><dd className="sm:mt-1 break-words text-sm font-semibold tracking-tight tabular-nums sm:text-lg text-neutral-900 dark:text-neutral-100">{won(data.monthly_budget_krw)}</dd></div>
                <div className="min-w-0 flex flex-wrap items-baseline justify-between gap-x-2 sm:block"><dt className="text-xs text-neutral-500 dark:text-neutral-400">{t("totalEvery", { minutes: data.period_minutes })}</dt><dd className="sm:mt-1 break-words text-sm font-semibold tracking-tight tabular-nums sm:text-lg text-neutral-900 dark:text-neutral-100">+{won(data.per_tick_total)}</dd></div>
            </dl>
            <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">{data.active_count > 0 ? t("perStock", { count: data.active_count, amount: won(data.per_tick_per_stock), minutes: data.period_minutes }) : t("waiting")}</p>

            {editorOpen && <form id={editorId} noValidate onSubmit={event => { event.preventDefault(); if (canSave) onSave(Math.trunc(amount)); }} className="mt-3 space-y-2 border-t border-neutral-100 pt-3 dark:border-border-subtle-dark">
                <div className="flex items-center justify-between gap-2"><label htmlFor={`${editorId}-amount`} className="text-xs font-bold text-neutral-700 dark:text-neutral-300">{t("editLabel")}</label><button type="button" disabled={saving} aria-label={t("cancel")} onClick={() => { setBudget(String(data.monthly_budget_krw ?? 0)); setEditing(false); }} className="flex h-11 w-11 items-center justify-center rounded-lg text-neutral-400 hover:bg-neutral-100 dark:hover:bg-surface-dark-muted"><X size={14} /></button></div>
                <div className="flex items-center gap-2">
                    <input id={`${editorId}-amount`} type="number" min={0} step={10000} inputMode="numeric" value={budget} onChange={event => setBudget(event.target.value)} disabled={!canEdit || saving} aria-label={t("inputLabel")} className="min-h-11 min-w-0 flex-1 rounded-lg border border-neutral-200 bg-transparent px-3 py-2 text-base tabular-nums text-neutral-900 outline-none focus:border-neutral-300 dark:focus:border-neutral-600 disabled:opacity-50 dark:border-border-subtle-dark dark:text-neutral-100" />
                    <button type="submit" disabled={!canSave} className="min-h-11 shrink-0 rounded-lg bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 px-4 py-2 text-sm font-bold text-white hover:bg-neutral-900 dark:hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-40">{saving ? t("saving") : t("save")}</button>
                </div>
                {dirty && <p className="text-xs text-neutral-500 dark:text-neutral-400">{t("unsaved")}</p>}
            </form>}
            {!data.has_account && <p className="mt-2 text-xs text-amber-600 dark:text-amber-400">{t("needAccount")}</p>}
            {data.saveState === "rejected" && <p role="alert" className="mt-2 text-xs text-rose-500">{t("saveFailed")}</p>}

            <details className="group/refill mt-2 border-t border-neutral-100 dark:border-border-subtle-dark">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-xs font-medium text-neutral-500 dark:text-neutral-400 [&::-webkit-details-marker]:hidden">{t("details")}<ChevronDown size={14} className="transition-transform group-open/refill:rotate-180" /></summary>
                <dl className="space-y-2 pb-1 text-xs">
                    <div className="flex flex-wrap justify-between gap-1"><dt className="text-neutral-500 dark:text-neutral-400">{t("monthlyPerStock")}</dt><dd className="font-bold tabular-nums dark:text-neutral-100">{won(data.monthly_per_stock)}</dd></div>
                    <div className="flex flex-wrap justify-between gap-1"><dt className="text-neutral-500 dark:text-neutral-400">{t("tickPerStock", { minutes: data.period_minutes })}</dt><dd className="font-bold tabular-nums dark:text-neutral-100">{won(data.per_tick_per_stock)}</dd></div>
                    <div className="flex flex-wrap justify-between gap-1"><dt className="text-neutral-500 dark:text-neutral-400">{t("hours")}</dt><dd className="font-medium dark:text-neutral-100">{data.market_hours || t("marketHours")}</dd></div>
                </dl>
            </details>
        </section>
    );
}
