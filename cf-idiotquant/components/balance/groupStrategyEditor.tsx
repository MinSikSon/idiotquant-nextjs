"use client";

import { SheetHead } from "@/app/(screener)/screener/components/SheetHead";
import { ChevronDown } from "lucide-react";
import { DetailHelp } from "./detailHelp";
import StrategyRow from "./strategyRow";
import styles from "./groupStrategy.module.css";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import WeightStrategyEditor from "./weightStrategyEditor";
import type { RebalancingPolicy, RebalancingPreview, RebalancingActionHandler } from "@/lib/features/capital/rebalancing";
import type { RuleKey } from "@/lib/features/capital/tradingResult";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { QuantRule } from "@/lib/features/capital/capitalSlice";

export interface GroupStrategySettings {
  rebalancing?: RebalancingPolicy | null;
  quant_rule: QuantRule | null;
  budget_krw: number | null;
  side?: "buy" | "sell";
  dca?: boolean;
}

interface Props {
  title: string;
  meta?: string;
  headAction?: ReactNode;
  onManage?: () => void;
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
  { key: "max_pbr", min: 0, unit: "atMost" },
  { key: "min_pbr", min: 0, unit: "above" },
  { key: "min_per", unit: "above" },
  { key: "min_eps", unit: "above" },
  { key: "min_bps", unit: "above" },
] as const;

const conditionKeys: string[] = [...selectionFields.map(field => field.key), "exclude_call_warrants"];

function keepCaret(input: HTMLInputElement) {
  const digitsAfter = input.value.slice(input.selectionStart ?? input.value.length).replace(/\D/g, "").length;
  requestAnimationFrame(() => {
    let caret = input.value.length;
    for (let left = digitsAfter; left > 0 && caret > 0; left -= Number(/\d/.test(input.value[caret]))) caret--;
    if (input.value[caret - 1] === ",") caret--;
    input.setSelectionRange(caret, caret);
  });
}

export default function GroupStrategyEditor({ title, meta, headAction, onManage, editRequest, groupRebalancing, stocks = [], currency = "KRW", onPreview, onAction, groupQuantRule, accountQuantRule, groupBudget, groupSide, groupDca, tradingActive, onApply, onClose }: Props) {
  const t = useTranslations("balanceGroupStrategy");
  const panel = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [conditionsOpen, setConditionsOpen] = useState(!!editRequest?.field && conditionKeys.includes(editRequest.field));
  const [leaving, setLeaving] = useState(false);
  const [weightDirty, setWeightDirty] = useState(false);
  useEffect(() => { if (!panel.current?.open) panel.current?.showModal(); }, []);
  useEffect(() => {
    if (!editRequest || !panel.current) return;
    const target = panel.current.querySelector<HTMLElement>(`[name="${editRequest.field}"]`);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "center" });
  }, [editRequest]);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const liftAboveKeyboard = () => panel.current?.style.setProperty("--keyboard", `${Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)}px`);
    viewport.addEventListener("resize", liftAboveKeyboard);
    viewport.addEventListener("scroll", liftAboveKeyboard);
    return () => {
      viewport.removeEventListener("resize", liftAboveKeyboard);
      viewport.removeEventListener("scroll", liftAboveKeyboard);
    };
  }, []);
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
  const setField = (field: keyof typeof draft, value: string) => { setDraft(previous => ({ ...previous, [field]: value })); setError(""); setLeaving(false); };
  const setDetail = (key: string, value: string) => { setDraft(previous => ({ ...previous, details: { ...previous.details, [key]: value } })); setError(""); setLeaving(false); };
  const buying = draft.side === "buy";
  const valuesDirty = resetRule || JSON.stringify({ ...draft, mode: baseline.mode }) !== JSON.stringify(baseline);
  const unsaved = draft.mode === "weight" ? weightDirty || valuesDirty : dirty;
  const sellsEverything = draft.mode === "quant" && !buying && (baseline.mode !== "quant" || baseline.side === "buy");
  const ownConditions = Object.values(draft.details).filter(value => value.trim()).length + Number(draft.warrants !== "") + Number(draft.keywordMode === "custom");
  const changes = [
    draft.mode !== baseline.mode && t(`mode.${draft.mode}.label`),
    draft.side !== baseline.side && t("side"),
    draft.budget !== baseline.budget && t("budget"),
    draft.count !== baseline.count && t("count"),
    draft.ncav !== baseline.ncav && t("ncav"),
    draft.weight !== baseline.weight && t("weight"),
    ...selectionFields.map(({ key }) => draft.details[key] !== baseline.details[key] && t(`field.${key}`)),
    draft.warrants !== baseline.warrants && t("warrants"),
    (draft.keywordMode !== baseline.keywordMode || draft.keywords !== baseline.keywords) && t("kwMode"),
  ].filter((name): name is string => !!name);
  const changeSummary = !changes.length ? t("resetBtn") : changes.length > 2
    ? t("changedMore", { names: changes.slice(0, 2).join(", "), count: changes.length - 2 }) : t("changed", { names: changes.join(", ") });
  const canClose = () => {
    if (saving) return false;
    setLeaving(unsaved);
    return !unsaved;
  };
  const requestClose = () => { if (canClose()) onClose(); };
  const warrantsAccount = accountQuantRule?.exclude_call_warrants == null ? t("accountPlain") : t("accountShort", { value: t(accountQuantRule.exclude_call_warrants ? "exclude" : "include") });
  const accountHint = (value: number) => ({ title: t("accountDefault", { value }), placeholder: String(value) });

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

  const guide = <>
    <ol>
      <li>{buying ? t("li1buy") : t("li1sell")} {t("li1tail")}</li>
      {dca || buying ? <><li>{t("li2")}</li><li>{dca ? t("li3dca") : t("li3quant")}</li></> : <li>{t("li4")}</li>}
    </ol>
    <p>{t("helpTail")}</p>
  </>;

  return (
    <dialog ref={panel} aria-label={`${title} ${t("legend")}`} className={styles.dialog} onClose={onClose}
      onCancel={event => { event.preventDefault(); requestClose(); }}
      onClick={event => { if (event.target === event.currentTarget) requestClose(); }}>
      <SheetHead className={styles.head} closeLabel={t("close")} onClose={requestClose} canClose={canClose}>
        <h2>{title}{meta && <small>{meta}</small>}</h2>
        {headAction}
      </SheetHead>
      <div className={styles.body}><fieldset disabled={saving} className="min-w-0">
        <div className={styles.modes} role="group" aria-label={t("aria.mode")}>
          {modes.map(mode => <button key={mode.id} type="button" aria-pressed={draft.mode === mode.id} onClick={() => setField("mode", mode.id)}>
            {t(`mode.${mode.id}.label`)}{mode.id === baseline.mode && <small>{t("applied")}</small>}
          </button>)}
          {draft.mode !== "weight" && <div className={styles.modeHelp}><DetailHelp label={dca ? t("helpDca") : t("helpQuant")}><div className={styles.guideText}>{guide}</div></DetailHelp></div>}
        </div>
        {draft.mode === "weight" ? <WeightStrategyEditor onAction={onAction} onBusyChange={setSaving} onDirtyChange={setWeightDirty} policy={groupRebalancing} stocks={stocks} currency={currency} stale={stale} onPreview={onPreview} onApply={async rebalancing => { await onApply({ quant_rule: groupQuantRule ?? null, budget_krw: groupBudget ?? null, side: groupSide, dca: groupDca, rebalancing }); onClose(); }} /> : <div className={styles.columns}>
          <div className={styles.basics}>
            <StrategyRow label={t("side")} help={t("sideHelp")}>
              <div role="group" aria-label={t("side")} className={styles.segment}>
                {(["buy", "sell"] as const).map(side => <button key={side} type="button" aria-pressed={draft.side === side} onClick={() => setField("side", side)}>{t(side)}</button>)}
              </div>
            </StrategyRow>
            <StrategyRow id={`${id}budget`} label={t("budget")} help={t("budgetHelp")} unit={t("unit.won")}>
              <input id={`${id}budget`} inputMode="numeric" autoComplete="off" placeholder={t("budgetPh")}
                value={/^\d+$/.test(draft.budget) ? Number(draft.budget).toLocaleString("en-US") : draft.budget}
                onInput={event => keepCaret(event.currentTarget)} onChange={event => setField("budget", event.target.value.replace(/[,\s]/g, ""))} />
            </StrategyRow>
            {buying && <StrategyRow id={`${id}count`} label={t("count")} help={t("countHelp")} unit={t("unit.count")} own={!!draft.count.trim()}>
              <input id={`${id}count`} type="number" inputMode="numeric" min={1} max={200} step={1} value={draft.count} {...accountHint(accountQuantRule?.active_count ?? 20)} onChange={event => setField("count", event.target.value)} />
            </StrategyRow>}
            {!dca && buying && <StrategyRow id={`${id}ncav`} label={t("ncav")} help={t("ncavHelp")} unit={t("unit.above")} own={!!draft.ncav.trim()}>
              <input id={`${id}ncav`} name="ncav_ratio" type="number" inputMode="decimal" min={0} step="any" value={draft.ncav} {...accountHint(accountQuantRule?.ncav_ratio ?? 1)} onChange={event => setField("ncav", event.target.value)} />
            </StrategyRow>}
            {currency === "USD" && !dca && buying && <StrategyRow id={`${id}weight`} label={t("weight")} help={t("weightHelp")} unit="%" own={!!draft.weight.trim()}>
              <input id={`${id}weight`} name="portfolio_weight" type="number" inputMode="decimal" min={0} max={100} step="any" value={draft.weight} {...accountHint(accountQuantRule?.portfolio_weight ?? 10)} onChange={event => setField("weight", event.target.value)} />
            </StrategyRow>}
            {!buying && <p className={styles.danger}>{dca ? t("sellNoteDca") : t("sellNoteQuant")}</p>}
          </div>
          {buying && <section className={styles.conditions} data-open={conditionsOpen} aria-label={t("details")}>
            <h3>{t("details")}<small>{t("accountHint")}</small></h3>
            <button type="button" aria-expanded={conditionsOpen} className={styles.fold} onClick={() => setConditionsOpen(value => !value)}>
              <b>{t("details")}</b><small>{ownConditions ? t("ownCount", { count: ownConditions }) : t("allAccount")}</small><ChevronDown size={16} aria-hidden="true" />
            </button>
            <div>
              {selectionFields.map(field => {
                const account = accountQuantRule?.[field.key] ?? 0;
                const hint = accountHint(account);
                return <StrategyRow key={field.key} id={`${id}${field.key}`} label={t(`field.${field.key}`)} help={<><p>{t(`help.${field.key}`)}</p><p className="mt-2">{t("fieldTail")}</p></>} unit={t(`unit.${field.unit}`)} own={!!draft.details[field.key].trim()}>
                  <input id={`${id}${field.key}`} name={field.key} type="number" inputMode={"min" in field ? "decimal" : undefined} min={"min" in field ? field.min : undefined} step="any" value={draft.details[field.key]}
                    {...hint} placeholder={account ? hint.placeholder : t("noLimit")} onChange={event => setDetail(field.key, event.target.value)} />
                </StrategyRow>;
              })}
              <StrategyRow id={`${id}warrants`} label={t("warrants")} help={t("warrantsHelp")} own={draft.warrants !== ""}>
                <select id={`${id}warrants`} name="exclude_call_warrants" value={draft.warrants} data-account={draft.warrants === ""} onChange={event => setField("warrants", event.target.value)}><option value="">{warrantsAccount}</option><option value="true">{t("exclude")}</option><option value="false">{t("include")}</option></select>
              </StrategyRow>
              <StrategyRow id={`${id}keywordMode`} label={t("kwMode")} help={t("kwModeHelp")} own={draft.keywordMode === "custom"}>
                <select id={`${id}keywordMode`} value={draft.keywordMode} data-account={draft.keywordMode === "inherit"} onChange={event => setField("keywordMode", event.target.value)}><option value="inherit">{t("accountShort", { value: accountQuantRule?.exclude_key_word?.join(", ") || t("none") })}</option><option value="custom">{t("kwCustom")}</option></select>
              </StrategyRow>
              {draft.keywordMode === "custom" && <StrategyRow wide id={`${id}keywords`} label={t("kw")} help={t("kwHelp")} own>
                <input id={`${id}keywords`} value={draft.keywords} placeholder={t("kwPh")} onChange={event => setField("keywords", event.target.value)} />
              </StrategyRow>}
            </div>
          </section>}
          <aside className={cn(styles.guide, styles.guideText)}><h3>{dca ? t("helpDca") : t("helpQuant")}</h3>{guide}</aside>
        </div>}
        {(draft.mode !== "weight" || onManage) && <div className={styles.links}>
          {draft.mode !== "weight" && <button type="button" className="service-button-quiet" onClick={() => { setDraft(previous => ({ ...previous, budget: "", count: "", ncav: "", weight: "", details: Object.fromEntries(selectionFields.map(({ key }) => [key, ""])), warrants: "", keywordMode: "inherit", keywords: "" })); setResetRule(true); setError(""); setLeaving(false); }}>{t("resetBtn")}</button>}
          {onManage && <button type="button" className="service-button-quiet" onClick={() => { if (canClose()) onManage(); }}>{t("manage")}</button>}
        </div>}
      </fieldset></div>
      {(stale || leaving || (draft.mode !== "weight" && dirty)) && <footer className={styles.footer}>
        {stale && <p role="alert">{t("stale")}</p>}
        {!valid && draft.mode !== "weight" && <p role="alert">{t("invalid")}</p>}
        {error && <div role="alert">
          <p>{error}</p>
          {error.includes("계좌 주문 처리 중") && <p>{t("lockedHelp")}</p>}
        </div>}
        {leaving ? <div className={styles.bar}>
          <p role="alert">{t("leaving")}</p>
          <button type="button" onClick={onClose}>{t("discard")}</button>
          <button type="button" className={styles.primary} onClick={() => setLeaving(false)}>{t("keepEditing")}</button>
        </div> : draft.mode !== "weight" && dirty && <div className={styles.bar}>
          <p aria-live="polite">{changeSummary}
            {sellsEverything ? <small data-danger>{t("sellAllWarning")}</small> : resetRule ? <small>{t("resetNote")}</small> : tradingActive && <small>{t("nextDecision")}</small>}
          </p>
          <button type="button" disabled={saving} onClick={() => { setDraft(baseline); setResetRule(false); setError(""); }}>{t("cancelChanges")}</button>
          <button type="button" onClick={apply} disabled={!valid || stale || saving} className={styles.primary}>{saving ? t("applying") : sellsEverything ? t("applySell") : t("apply")}</button>
        </div>}
      </footer>}
    </dialog>
  );
}
