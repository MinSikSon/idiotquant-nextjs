"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { BudgetState, KrUsCapitalType, QuantRule, QuantRuleFieldMeta, QuantRuleState, StockGroup } from "@/lib/features/capital/capitalSlice";
import { LIKES_GROUP_ID } from "@/lib/features/capital/capitalSlice";
import { cn } from "@/lib/utils";
import { DetailHelp } from "./detailHelp";
import { useRoundedWon } from "./money";
import { GroupSwitch } from "./portfolioStocks";
import styles from "./portfolio.module.css";

const FALLBACK_ORDER = [
  "ncav_ratio", "active_count", "portfolio_weight",
  "max_pbr", "min_pbr", "min_per", "min_eps", "min_bps",
  "exclude_call_warrants", "exclude_key_word",
];
const MAIN_RULES = ["ncav_ratio", "max_pbr", "active_count"];

type DraftValue = string | boolean;

const draftValue = (value: unknown): DraftValue =>
  typeof value === "boolean" ? value : Array.isArray(value) ? value.join(", ") : value == null ? "" : String(value);

function ruleValue(meta: QuantRuleFieldMeta, value: DraftValue) {
  if (meta.type === "boolean") return !!value;
  if (meta.type === "string[]") return String(value).split(",").map(word => word.trim()).filter(Boolean);
  const number = meta.type === "int" ? Math.max(0, Math.trunc(Number(value))) : Number(value);
  return Number.isFinite(number) ? number : 0;
}

const validBudget = (value: string) => value.trim() !== "" && Number.isFinite(Number(value)) && Number(value) >= 0;

export function FoldPanel({ id, label, note, open, onToggle, children }: { id?: string; label: string; note?: string; open: boolean; onToggle: (open: boolean) => void; children: ReactNode }) {
  return (
    <details id={id} className={cn(styles.card, styles.fold)} open={open} onToggle={event => {
      if (event.target === event.currentTarget) onToggle(event.currentTarget.open);
    }}>
      <summary>{label}{note && <small>{note}</small>}</summary>
      {open && children}
    </details>
  );
}

export default function PortfolioSettings({ country, capital, capitalReady, quantRule, budget, isMaster, onToggleGroup, onCreateGroup, onSaveBudget, onSaveGroupBudget, onSaveRule }: {
  country: "KR" | "US";
  capital: KrUsCapitalType;
  capitalReady: boolean;
  quantRule: QuantRuleState;
  budget?: BudgetState;
  isMaster: boolean;
  onToggleGroup: (id: string, active: boolean) => void;
  onCreateGroup: (name: string) => Promise<unknown>;
  onSaveBudget?: (amount: number) => Promise<unknown>;
  onSaveGroupBudget: (id: string, amount: number | null) => Promise<unknown>;
  onSaveRule: (rule: QuantRule) => Promise<unknown>;
}) {
  const t = useTranslations("portfolio");
  const rules = useTranslations("balanceQuantRule");
  const refill = useTranslations("balanceTrading.refill");
  const stockList = useTranslations("balanceStockList");
  const won = useRoundedWon();
  const [budgetDraft, setBudgetDraft] = useState<string>();
  const [groupDrafts, setGroupDrafts] = useState<Record<string, string>>({});
  const [ruleDrafts, setRuleDrafts] = useState<Record<string, DraftValue>>({});
  const [newGroup, setNewGroup] = useState<string>();
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ failed: boolean; text: string } | null>(null);

  const groups = capitalReady ? (capital.groups ?? []).filter(group => group.id !== LIKES_GROUP_ID) : [];
  const { rule, desc } = quantRule;
  const ruleKeys = Object.keys(desc).length ? Object.keys(desc) : [...new Set([...FALLBACK_ORDER, ...Object.keys(rule)])];
  const metaFor = (key: string): QuantRuleFieldMeta => desc[key] ?? (
    key === "exclude_key_word" ? { label: rules("excludeKeyword"), desc: rules("excludeKeywordDesc"), type: "string[]" }
    : key.startsWith("exclude_") ? { label: key, desc: "", type: "boolean" }
    : key === "active_count" ? { label: rules("activeCount"), desc: rules("activeCountDesc"), type: "int", step: 1 }
    : { label: key, desc: "", type: "number", step: 0.1 });
  const savedGroupBudget = (group: StockGroup) => group.budget_krw == null ? "" : String(group.budget_krw);

  const budgetChanged = !!budget && budgetDraft !== undefined && budgetDraft.trim() !== String(budget.monthly_budget_krw ?? 0);
  const changedGroups = groups.filter(group => groupDrafts[group.id] !== undefined && groupDrafts[group.id].trim() !== savedGroupBudget(group));
  const changedRules = ruleKeys.filter(key => ruleDrafts[key] !== undefined && ruleDrafts[key] !== (metaFor(key).type === "boolean" ? !!rule[key] : draftValue(rule[key])));
  const changes = Number(budgetChanged) + changedGroups.length + changedRules.length;
  const invalid = (budgetChanged && !validBudget(budgetDraft!)) || changedGroups.some(group => groupDrafts[group.id].trim() !== "" && !validBudget(groupDrafts[group.id]));
  const canEditRule = isMaster && quantRule.state === "fulfilled" && quantRule.has_account;
  const canEditBudget = isMaster && budget?.state === "fulfilled" && budget.has_account;

  const without = <T,>(drafts: Record<string, T>, keys: string[]) => Object.fromEntries(Object.entries(drafts).filter(([key]) => !keys.includes(key)));
  const discard = () => {
    setBudgetDraft(undefined);
    setGroupDrafts({});
    setRuleDrafts({});
    setMessage(null);
  };
  const save = async () => {
    setSaving(true);
    setMessage(null);
    const failures: string[] = [];
    const attempt = async (label: string, request: () => Promise<unknown>, onDone: () => void) => {
      try {
        await request();
        onDone();
      } catch {
        failures.push(label);
      }
    };
    if (budgetChanged && onSaveBudget) await attempt(t("accountBudget"), () => onSaveBudget(Math.trunc(Number(budgetDraft))), () => setBudgetDraft(undefined));
    for (const group of changedGroups) {
      const draft = groupDrafts[group.id].trim();
      await attempt(group.name, () => onSaveGroupBudget(group.id, draft === "" ? null : Math.trunc(Number(draft))), () => setGroupDrafts(drafts => without(drafts, [group.id])));
    }
    if (changedRules.length) {
      const next: QuantRule = Object.fromEntries(ruleKeys.map(key => [key, ruleValue(metaFor(key), ruleDrafts[key] ?? draftValue(rule[key]))]));
      await attempt(t("rules"), () => onSaveRule(next), () => setRuleDrafts(drafts => without(drafts, changedRules)));
    }
    setSaving(false);
    setMessage(failures.length ? { failed: true, text: t("saveFailed", { names: failures.join(", ") }) } : { failed: false, text: rules("saved") });
  };
  const createGroup = async () => {
    const name = newGroup?.trim();
    if (!name) return;
    setCreating(true);
    setMessage(null);
    try {
      await onCreateGroup(name);
      setNewGroup(undefined);
    } catch (error) {
      setMessage({ failed: true, text: (error as { message?: string })?.message || stockList("actionFailed") });
    } finally {
      setCreating(false);
    }
  };

  const renderRule = (key: string) => {
    const meta = metaFor(key);
    const value = ruleDrafts[key] ?? draftValue(rule[key]);
    const set = (next: DraftValue) => { setMessage(null); setRuleDrafts(drafts => ({ ...drafts, [key]: next })); };
    const fallback = quantRule.default?.[key];
    const id = `portfolio-rule-${key}`;
    return (
      <div key={key} className={styles.field} data-changed={changedRules.includes(key)} data-wide={meta.type === "string[]"}>
        <span><label htmlFor={id}>{meta.label}</label>{meta.desc && <DetailHelp label={meta.label}>{meta.desc}
          {fallback != null && fallback !== "" && meta.type !== "boolean" && <span className="mt-2 block">{rules("defaultLabel")} {draftValue(fallback)}</span>}</DetailHelp>}</span>
        {meta.type === "boolean"
          ? <button id={id} type="button" role="switch" aria-checked={!!value} disabled={!canEditRule || saving} className={styles.switch} onClick={() => set(!value)}><span>{value ? "ON" : "OFF"}</span></button>
          : <input id={id} type={meta.type === "string[]" ? "text" : "number"} step={meta.step ?? (meta.type === "int" ? 1 : 0.1)} value={String(value)} disabled={!canEditRule || saving}
            placeholder={meta.type === "string[]" ? rules("keywordPlaceholder") : undefined} onChange={event => set(event.target.value)} />}
      </div>
    );
  };
  const mainRules = MAIN_RULES.filter(key => ruleKeys.includes(key));
  const otherRules = ruleKeys.filter(key => !mainRules.includes(key));
  const accountMonthly = capital.refill_plan?.account_monthly_krw;

  return <>
    <div className={styles.settings}>
      <section className={styles.card} aria-label={t("budget")}>
        <div className={styles.cardHead}>
          <h2>{t("budget")}</h2>
          {isMaster && capitalReady && newGroup === undefined && <button type="button" className={cn("service-button-quiet", styles.link)} onClick={() => setNewGroup("")}>+ {stockList("newGroup")}</button>}
        </div>
        {newGroup !== undefined && <form className={styles.field} onSubmit={event => { event.preventDefault(); createGroup(); }}>
          <input autoFocus aria-label={stockList("groupName")} placeholder={stockList("groupName")} value={newGroup} onChange={event => setNewGroup(event.target.value)} data-text />
          <button type="submit" disabled={creating || !newGroup.trim()}>{t("add")}</button>
          <button type="button" className="service-button-quiet" onClick={() => setNewGroup(undefined)}>{t("cancel")}</button>
        </form>}
        {budget
          ? <div className={styles.field} data-changed={budgetChanged}>
            <label htmlFor="portfolio-budget">{t("accountBudget")}</label>
            <input id="portfolio-budget" type="number" inputMode="numeric" min={0} step={10000} value={budgetDraft ?? String(budget.monthly_budget_krw ?? 0)} disabled={!canEditBudget || saving}
              onChange={event => { setMessage(null); setBudgetDraft(event.target.value); }} />
          </div>
          : <div className={styles.field}><span>{t("accountBudget")}</span><b>{accountMonthly == null ? "—" : won(accountMonthly)}</b></div>}
        {country === "US" && <p className={styles.hint}>{t("budgetInBroker")}</p>}
        {budget?.state === "rejected" && <p role="alert" className={styles.alert}>{t("loadFailed")}</p>}
        {budget?.state === "fulfilled" && !budget.has_account && <p className={styles.hint}>{refill("needAccount")}</p>}
        {groups.map(group => (
          <div key={group.id} className={styles.field} data-changed={changedGroups.includes(group)}>
            <label htmlFor={`portfolio-budget-${group.id}`}>{group.name}</label>
            <GroupSwitch group={group} onToggle={isMaster ? onToggleGroup : undefined} />
            {group.rebalancing ? <b>{t("targetWeight")}</b>
              : <input id={`portfolio-budget-${group.id}`} type="number" inputMode="numeric" min={0} step={10000} placeholder={t("inheritBudget")} value={groupDrafts[group.id] ?? savedGroupBudget(group)} disabled={!isMaster || saving}
                onChange={event => { setMessage(null); setGroupDrafts(drafts => ({ ...drafts, [group.id]: event.target.value })); }} />}
          </div>
        ))}
      </section>
      <section className={styles.card} aria-label={t("rules")}>
        <div className={styles.cardHead}>
          <h2>{t("rules")}</h2>
          {canEditRule && <button type="button" disabled={saving} className={cn("service-button-quiet", styles.link)}
            onClick={() => setRuleDrafts(Object.fromEntries(ruleKeys.filter(key => key in (quantRule.default ?? {})).map(key => [key, draftValue(quantRule.default[key])])))}>{rules("resetDefault")}</button>}
        </div>
        {quantRule.state === "pending" && <p role="status" className={styles.hint}>{rules("loading")}</p>}
        {quantRule.state === "rejected" && <p role="alert" className={styles.alert}>{rules("loadFailed")}</p>}
        {quantRule.state === "fulfilled" && !quantRule.has_account && <p className={styles.hint}>{rules("noAccount")}</p>}
        {mainRules.map(renderRule)}
        {otherRules.length > 0 && <details className={styles.more}>
          <summary>{t("moreRules", { count: otherRules.length })}</summary>
          {otherRules.map(renderRule)}
        </details>}
      </section>
    </div>
    {(changes > 0 || message) && <div className={styles.saveBar}>
      <span role={message?.failed ? "alert" : "status"} data-failed={message?.failed}>{message?.text ?? (invalid ? t("invalidBudget") : rules("changedCount", { count: changes }))}</span>
      {changes > 0 && <>
        <button type="button" disabled={saving} onClick={discard}>{t("cancel")}</button>
        <button type="button" disabled={saving || invalid} className={styles.primary} onClick={save}>{saving ? rules("saving") : t("save")}</button>
      </>}
    </div>}
  </>;
}
