"use client";

import { DetailHelp } from "./detailHelp";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import WeightStrategyEditor from "./weightStrategyEditor";
import type { RebalancingPolicy, RebalancingPreview, RebalancingActionHandler } from "@/lib/features/capital/rebalancing";
import type { RuleKey } from "@/lib/features/capital/tradingResult";
import { useEffect, useRef, useState } from "react";
import type { QuantRule } from "@/lib/features/capital/capitalSlice";

export interface GroupStrategySettings {
  rebalancing?: RebalancingPolicy | null;
  quant_rule: QuantRule | null;
  budget_krw: number | null;
  side?: "buy" | "sell";
  dca?: boolean;
}

interface Props {
  editRequest?: { field?: RuleKey } | null;
  groupRebalancing?: RebalancingPolicy | null;
  stocks?: { symbol: string; name?: string }[];
  currency?: "KRW" | "USD";
  onAction?: RebalancingActionHandler;
  onPreview?: (policy: RebalancingPolicy) => Promise<RebalancingPreview>;
  groupQuantRule?: QuantRule;
  accountQuantRule?: QuantRule;
  groupBudget?: number;
  groupSide?: "buy" | "sell";
  groupDca?: boolean;
  tradingActive: boolean;
  onApply: (settings: GroupStrategySettings) => Promise<unknown>;
  onClose: () => void;
}

const modes = [
  { id: "quant" },
  { id: "dca" },
  { id: "weight" },
] as const;

const selectionFields = [
  { key: "max_pbr", min: 0 },
  { key: "min_pbr", min: 0 },
  { key: "min_per" },
  { key: "min_eps" },
  { key: "min_bps" },
] as const;

const inputClass = "min-h-11 w-full rounded-lg border border-neutral-200 bg-white px-3 text-base dark:border-border-subtle-dark dark:bg-surface-dark-canvas";
const buttonClass = "service-button min-h-11 border border-neutral-200 px-3 py-2 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-40 dark:border-border-subtle-dark";


function SettingHelp({ label, help, children, className = "" }: { label: string; help: ReactNode; children: ReactNode; className?: string }) {
  return <div className={`relative min-w-0 [&>label]:block [&>label]:pt-1 [&>label]:leading-7 ${className}`}>
    {children}
    <div className="absolute right-0 top-0"><DetailHelp label={label}>{help}</DetailHelp></div>
  </div>;
}

export default function GroupStrategyEditor({ editRequest, groupRebalancing, stocks = [], currency = "KRW", onPreview, onAction, groupQuantRule, accountQuantRule, groupBudget, groupSide, groupDca, tradingActive, onApply, onClose }: Props) {
  const t = useTranslations("balanceGroupStrategy");
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!editRequest || !panel.current) return;
    const target = panel.current.querySelector<HTMLElement>(`[name="${editRequest.field}"]`) ?? panel.current;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "center" });
  }, [editRequest]);
  const initial = {
    mode: groupRebalancing ? "weight" as const : groupDca ? "dca" as const : "quant" as const,
    side: groupSide === "sell" ? "sell" as const : "buy" as const,
    budget: groupBudget == null ? "" : String(groupBudget),
    count: String(groupQuantRule?.active_count ?? ""),
    weight: String(groupQuantRule?.portfolio_weight ?? ""),
    ncav: String(groupQuantRule?.ncav_ratio ?? ""),
    details: Object.fromEntries(selectionFields.map(({ key }) => [key, String(groupQuantRule?.[key] ?? "")])) as Record<string, string>,
    warrants: groupQuantRule?.exclude_call_warrants == null ? "" : String(groupQuantRule.exclude_call_warrants),
    keywordMode: groupQuantRule?.exclude_key_word == null ? "inherit" : "custom",
    keywords: (groupQuantRule?.exclude_key_word ?? []).join(", "),
    rebalancing: JSON.stringify({ policy: groupRebalancing ?? null, symbols: stocks.map(s => s.symbol).sort() }),
  };
  const [baseline] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [resetRule, setResetRule] = useState(false);
  const [error, setError] = useState("");
  const inFlight = useRef(false);
  const dca = draft.mode === "dca";
  const dirty = JSON.stringify(draft) !== JSON.stringify(baseline) || (resetRule && !!groupQuantRule && Object.keys(groupQuantRule).length > 0);
  const [accountBaseline] = useState(JSON.stringify(accountQuantRule));
  const stale = JSON.stringify(initial) !== JSON.stringify(baseline) || JSON.stringify(accountQuantRule) !== accountBaseline;
  const validNumber = (value: string, min: number, max = Infinity, integer = false) => value.trim() === "" || (Number.isFinite(Number(value)) && Number(value) >= min && Number(value) <= max && (!integer || Number.isInteger(Number(value))));
  const effectiveMaxPbr = draft.details.max_pbr.trim() ? Number(draft.details.max_pbr) : Number(accountQuantRule?.max_pbr ?? 0);
  const effectiveMinPbr = draft.details.min_pbr.trim() ? Number(draft.details.min_pbr) : Number(accountQuantRule?.min_pbr ?? 0);
  const valid = validNumber(draft.budget, 0, 1_000_000_000, true) && validNumber(draft.count, 1, 200, true) && (dca || draft.side === "sell" || (validNumber(draft.ncav, 0) && (currency !== "USD" || validNumber(draft.weight, 0, 100)))) && selectionFields.every(field => validNumber(draft.details[field.key], "min" in field ? field.min : -Infinity)) && (!effectiveMaxPbr || effectiveMaxPbr > effectiveMinPbr);
  const setField = (field: keyof typeof draft, value: string) => { setDraft(previous => ({ ...previous, [field]: value })); setError(""); };

  async function apply() {
    if (inFlight.current || !dirty || !valid || stale || draft.mode === "weight") return;
    inFlight.current = true;
    setSaving(true);
    setError("");
    const rule: QuantRule = resetRule ? {} : { ...groupQuantRule };
    delete rule.active_count;
    if (draft.count.trim()) rule.active_count = Number(draft.count);
    if (!dca && draft.side === "buy") {
      if (currency === "USD") {
        delete rule.portfolio_weight;
        if (draft.weight.trim()) rule.portfolio_weight = Number(draft.weight);
      }
      delete rule.ncav_ratio;
      if (draft.ncav.trim()) rule.ncav_ratio = Number(draft.ncav);
    }
    for (const { key } of selectionFields) {
      delete rule[key];
      if (draft.details[key].trim()) rule[key] = Number(draft.details[key]);
    }
    delete rule.exclude_call_warrants;
    if (draft.warrants !== "") rule.exclude_call_warrants = draft.warrants === "true";
    delete rule.exclude_key_word;
    if (draft.keywordMode === "custom") rule.exclude_key_word = draft.keywords.split(",").map(word => word.trim()).filter(Boolean);
    try {
      await onApply({ quant_rule: Object.keys(rule).length ? rule : null, budget_krw: Number(draft.budget) > 0 ? Number(draft.budget) : null, side: draft.side, dca, ...(groupRebalancing ? { rebalancing: null } : {}) });
      onClose();
    } catch (cause) {
      const message = cause && typeof cause === "object" && "message" in cause && typeof cause.message === "string" ? cause.message.trim() : "";
      setError(t("applyFailed", { message: message || t("requestFailed") }));
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  return (
    <section ref={panel} tabIndex={-1} aria-label={t("aria.edit")} className="space-y-2 border-b border-neutral-100 bg-neutral-50 p-2.5 sm:space-y-4 dark:border-border-subtle-dark dark:bg-surface-dark-card sm:p-4">
      <fieldset disabled={saving} className="min-w-0 space-y-2 sm:space-y-4">
        <legend className="mb-2 text-sm font-bold text-neutral-900 dark:text-neutral-100">{t("legend")}</legend>
        <div className="grid grid-cols-3 gap-1.5 sm:gap-2" role="group" aria-label={t("aria.mode")}>
          {modes.map(mode => <button key={mode.id} type="button" aria-pressed={draft.mode === mode.id} onClick={() => setField("mode", mode.id)} className={`flex h-full min-h-11 min-w-0 sm:min-h-20 flex-col items-start rounded-xl border p-2 text-left sm:p-3 ${draft.mode === mode.id ? "border-brand bg-brand/10 text-brand-ink" : "border-neutral-200 bg-white text-neutral-500 dark:border-border-subtle-dark dark:bg-surface-dark-canvas dark:text-neutral-400"}`}>
            <span className="flex flex-wrap content-start items-center gap-x-1 gap-y-0.5 text-xs font-bold sm:min-h-0 sm:gap-2 sm:text-sm">{t(`mode.${mode.id}.label`)}{mode.id === baseline.mode && <span className="text-xs text-brand-ink sm:text-xs">{t("applied")}</span>}</span>
            <span className="mt-1 hidden break-keep sm:block text-xs leading-relaxed sm:text-xs">{t(`mode.${mode.id}.desc`)}</span>
          </button>)}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-neutral-200 bg-white p-3 text-xs dark:border-border-subtle-dark dark:bg-surface-dark-canvas" aria-live="polite">
          <span>{t("current", { mode: t(`mode.${baseline.mode}.label`), state: tradingActive ? "ON" : "OFF" })}</span>
          <span className="font-bold text-brand-ink">{dirty ? t("dirty") : t("saved")}</span>
          <p className="hidden w-full text-neutral-500 dark:text-neutral-400 sm:block">{t("tabNote")}</p>
        </div>
        {draft.mode === "weight" ? <WeightStrategyEditor onAction={onAction} onBusyChange={setSaving} policy={groupRebalancing} stocks={stocks} currency={currency} stale={stale} onPreview={onPreview} onClose={onClose} onApply={async rebalancing => { await onApply({ quant_rule: groupQuantRule ?? null, budget_krw: groupBudget ?? null, side: groupSide, dca: groupDca, rebalancing }); onClose(); }} /> : <>
          <div className="flex items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400">
            <span>{dca ? t("dcaIntro") : t("quantIntro")}</span>
            <DetailHelp label={dca ? t("helpDca") : t("helpQuant")}>
              <ol className="list-decimal space-y-2 pl-4">
                <li>{draft.side === "sell" ? t("li1sell") : t("li1buy")} {t("li1tail")}</li>
                <li>{t("li2")}</li>
                <li>{dca ? t("li3dca") : t("li3quant")}</li>
                {!dca && <li>{t("li4")}</li>}
              </ol>
              <p className="mt-2">{t("helpTail")}</p>
            </DetailHelp>
          </div>
          <div className="grid grid-cols-2 gap-x-2 gap-y-1 sm:gap-3">
            <SettingHelp label={t("side")} help={t("sideHelp")}><label className="space-y-1 text-xs"><span className="pr-8">{t("side")}</span><select className={inputClass} value={draft.side} onChange={event => setField("side", event.target.value)}><option value="buy">{t("buy")}</option><option value="sell">{t("sell")}</option></select></label></SettingHelp>
            <SettingHelp label={t("budget")} help={t("budgetHelp")}><label className="space-y-1 text-xs"><span className="pr-8">{t("budget")}</span><input className={inputClass} type="number" min={0} max={1_000_000_000} step={1} value={draft.budget} placeholder={t("budgetPh")} onChange={event => setField("budget", event.target.value)} /></label></SettingHelp>
            {draft.side === "buy" && <SettingHelp label={t("count")} help={t("countHelp")}><label className="space-y-1 text-xs"><span className="pr-8">{t("count")}</span><input className={inputClass} type="number" min={1} max={200} step={1} value={draft.count} placeholder={t("accountDefault", { value: accountQuantRule?.active_count ?? 20 })} onChange={event => setField("count", event.target.value)} /></label></SettingHelp>}
            {!dca && draft.side === "buy" && <SettingHelp label={t("ncav")} help={t("ncavHelp")}><label className="space-y-1 text-xs"><span className="pr-8">{t("ncav")}</span><input name="ncav_ratio" className={inputClass} type="number" min={0} step="any" value={draft.ncav} placeholder={t("accountDefault", { value: accountQuantRule?.ncav_ratio ?? 1 })} onChange={event => setField("ncav", event.target.value)} /></label></SettingHelp>}
            {currency === "USD" && !dca && draft.side === "buy" && <SettingHelp label={t("weight")} help={t("weightHelp")}><label className="space-y-1 text-xs"><span className="pr-8">{t("weight")}</span><input name="portfolio_weight" className={inputClass} type="number" min={0} max={100} step="any" value={draft.weight} placeholder={t("accountDefault", { value: accountQuantRule?.portfolio_weight ?? 10 })} onChange={event => setField("weight", event.target.value)} /></label></SettingHelp>}
          </div>
          {draft.side === "buy" && <details open className="rounded-xl border border-neutral-200 p-3 dark:border-border-subtle-dark">
            <summary className="min-h-11 cursor-pointer text-sm font-bold">{t("details")}</summary>
            <p className="hidden mb-3 text-xs text-neutral-500 dark:text-neutral-400 sm:block">{t("detailsNote")}</p>
            <div className="grid grid-cols-2 gap-x-2 gap-y-1 sm:gap-3">
              {selectionFields.map(field => <SettingHelp key={field.key} label={t(`field.${field.key}` as never)} help={<><p>{t(`help.${field.key}` as never)}</p><p className="mt-2">{t("fieldTail")}</p></>}><label className="space-y-1 text-xs"><span className="pr-8">{t(`field.${field.key}` as never)}</span><input name={field.key} className={inputClass} type="number" min={"min" in field ? field.min : undefined} step="any" value={draft.details[field.key]} placeholder={t("accountDefault", { value: accountQuantRule?.[field.key] ?? 0 })} onChange={event => { setDraft(previous => ({ ...previous, details: { ...previous.details, [field.key]: event.target.value } })); setError(""); }} /></label></SettingHelp>)}
              <SettingHelp label={t("warrants")} help={t("warrantsHelp")}><label className="space-y-1 text-xs"><span className="pr-8">{t("warrants")}</span><select name="exclude_call_warrants" className={inputClass} value={draft.warrants} onChange={event => setField("warrants", event.target.value)}><option value="">{t("warrantsDefault", { suffix: accountQuantRule?.exclude_call_warrants == null ? "" : accountQuantRule.exclude_call_warrants ? ` (${t("exclude")})` : ` (${t("include")})` })}</option><option value="true">{t("exclude")}</option><option value="false">{t("include")}</option></select></label></SettingHelp>
              <SettingHelp className="col-span-2" label={t("kwMode")} help={t("kwModeHelp")}><label className="space-y-1 text-xs"><span className="pr-8">{t("kwMode")}</span><select className={inputClass} value={draft.keywordMode} onChange={event => setField("keywordMode", event.target.value)}><option value="inherit">{t("kwInherit")}</option><option value="custom">{t("kwCustom")}</option></select></label></SettingHelp>
              {draft.keywordMode === "custom" ? <SettingHelp className="col-span-2" label={t("kw")} help={t("kwHelp")}><label className="space-y-1 text-xs"><span className="pr-8">{t("kw")}</span><input className={inputClass} value={draft.keywords} placeholder={t("kwPh")} onChange={event => setField("keywords", event.target.value)} /></label></SettingHelp> : <p className="text-xs text-neutral-500 sm:col-span-2">{t("accountKw", { value: accountQuantRule?.exclude_key_word?.join(", ") || t("none") })}</p>}
            </div>
          </details>}
          {draft.side === "sell" && <p className="text-xs text-rose-600 dark:text-rose-400">{dca ? t("sellNoteDca") : t("sellNoteQuant")}</p>}
          <p className="hidden text-xs text-neutral-500 dark:text-neutral-400 sm:block">{t("fillNote")}</p>
        </>}
        {stale && <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">{t("stale")}</p>}
        {!valid && draft.mode !== "weight" && <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">{t("invalid")}</p>}
        {error && <div role="alert" className="space-y-2 text-xs text-rose-600 dark:text-rose-400">
            <p>{error}</p>
            {error.includes("계좌 주문 처리 중")  && <p>{t("lockedHelp")}</p>}
          </div>}
        {draft.mode !== "weight" && <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className={buttonClass} onClick={() => { setDraft(previous => ({ ...previous, budget: "", count: "", ncav: "", weight: "", details: Object.fromEntries(selectionFields.map(({ key }) => [key, ""])), warrants: "", keywordMode: "inherit", keywords: "" })); setResetRule(true); setError(""); }}>{t("resetBtn")}</button>
          <button type="button" className={buttonClass} onClick={() => { setDraft(baseline); setResetRule(false); setError(""); }} disabled={!dirty}>{t("cancelChanges")}</button>
          <button type="button" className={buttonClass} onClick={onClose}>{t("close")}</button>
          <button type="button" onClick={apply} disabled={!dirty || !valid || stale || saving} className={`${buttonClass} border-transparent bg-brand text-brand-on hover:bg-brand-hover`}>{saving ? t("applying") : draft.mode !== baseline.mode ? t("applyNew") : t("applyChanges")}</button>
        </div>}
        {tradingActive && dirty && draft.mode !== "weight" && <p className="text-xs text-neutral-500 dark:text-neutral-400">{t("nextDecision")}</p>}
        {resetRule && <p className="text-xs text-neutral-500 dark:text-neutral-400">{t("resetNote")}</p>}
      </fieldset>
    </section>
  );
}
