"use client";

import { useTranslations } from "next-intl";
import { DetailHelp } from "./detailHelp";
import React, { useMemo, useState } from "react";
import { SlidersHorizontal, Save, RotateCcw, Lock, CheckCircle2 } from "lucide-react";
import { QuantRule, QuantRuleState } from "@/lib/features/capital/capitalSlice";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface Props {
  data?: QuantRuleState;
  isMaster: boolean;
  onSave: (rule: QuantRule) => void;
  className?: string;
}

// 기본 표시 순서 (백엔드 desc 가 비어 있어도 최소한의 폴백)
const FALLBACK_ORDER = [
  "ncav_ratio", "active_count", "portfolio_weight",
  "max_pbr", "min_pbr", "min_per", "min_eps", "min_bps",
  "exclude_call_warrants", "exclude_key_word",
];

function ruleToDraft(rule: QuantRule): Record<string, string | boolean> {
  const d: Record<string, string | boolean> = {};
  for (const [k, v] of Object.entries(rule ?? {})) {
    if (Array.isArray(v)) d[k] = v.join(", ");
    else if (typeof v === "boolean") d[k] = v;
    else d[k] = v == null ? "" : String(v);
  }
  return d;
}

export default function QuantRuleEditor({ data, isMaster, onSave, className = "" }: Props) {
  const t = useTranslations("balanceQuantRule");
  const rule = data?.rule ?? {};
  const desc = data?.desc ?? {};
  const saving = data?.saveState === "pending";

  const [draft, setDraft] = useState<Record<string, string | boolean>>(() => ruleToDraft(rule));
  const [dirty, setDirty] = useState(false);
  const ruleKey = JSON.stringify(rule);
  const saveState = data?.saveState;
  const [previous, setPrevious] = useState({ ruleKey, saveState });

  // 서버에서 새 설정이 와도 편집 중인 초안은 보존한다.
  if (previous.ruleKey !== ruleKey || previous.saveState !== saveState) {
    setPrevious({ ruleKey, saveState });
    if (previous.ruleKey !== ruleKey && !dirty) setDraft(ruleToDraft(rule));
    if (previous.saveState !== saveState && saveState === "fulfilled") setDirty(false);
  }

  // 표시할 필드 키 (desc 우선, 없으면 폴백 + rule 의 키)
  const fieldKeys = useMemo(() => {
    const keys = Object.keys(desc);
    if (keys.length > 0) return keys;
    const set = new Set([...FALLBACK_ORDER, ...Object.keys(rule)]);
    return Array.from(set);
  }, [desc, rule]);

  const metaFor = (k: string) => desc[k] ?? inferMeta(k, t);

  // 저장값/기본값 대비 변경 여부 — 변경된 필드를 강조하고 기본값을 힌트로 보여준다.
  const savedDraft = ruleToDraft(rule);
  const defaultDraft = useMemo(() => ruleToDraft(data?.default ?? {}), [JSON.stringify(data?.default)]);
  const isChanged = (k: string) => {
    if (metaFor(k).type === "boolean") return !!draft[k] !== !!savedDraft[k];
    return String(draft[k] ?? "") !== String(savedDraft[k] ?? "");
  };
  const changedCount = fieldKeys.filter(isChanged).length;
  const fmtDefault = (k: string) => {
    const meta = metaFor(k);
    const dv = defaultDraft[k];
    if (dv == null || dv === "") return null;
    if (meta.type === "boolean") return dv ? t("on") : t("off");
    return String(dv);
  };

  const setField = (k: string, v: string | boolean) => {
    setDraft(prev => ({ ...prev, [k]: v }));
    setDirty(true);
  };

  const handleReset = () => {
    if (!data?.default) return;
    setDraft(ruleToDraft(data.default));
    setDirty(true);
  };

  const handleSave = () => {
    const out: QuantRule = {};
    for (const k of fieldKeys) {
      const meta = metaFor(k);
      const v = draft[k];
      if (meta.type === "boolean") out[k] = !!v;
      else if (meta.type === "string[]") {
        out[k] = String(v ?? "").split(",").map(s => s.trim()).filter(Boolean);
      } else if (meta.type === "int") {
        const n = Math.trunc(Number(v));
        out[k] = Number.isFinite(n) ? Math.max(0, n) : 0;
      } else {
        const n = Number(v);
        out[k] = Number.isFinite(n) ? n : 0;
      }
    }
    onSave(out);
  };

  const noAccount = data && data.state === "fulfilled" && !data.has_account;

  return (
    <div className={cn("w-full space-y-2 sm:space-y-4", className)}>
      {/* 헤더 */}
      <div className="flex flex-wrap items-center justify-between gap-2 md:gap-3 rounded-xl border border-neutral-200 bg-white px-2.5 py-2 md:px-4 md:py-3 dark:border-border-subtle-dark dark:bg-surface-dark-canvas">
        <div className="flex items-center gap-2">
          <div className="rounded-lg bg-neutral-900/10 dark:bg-neutral-100/10 p-1.5 text-neutral-900 dark:text-neutral-100">
            <SlidersHorizontal className="h-4 w-4" />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-bold text-neutral-900 dark:text-neutral-100">{t("title")}</span>
            <span className="text-xs text-neutral-400">
              {data?.is_override ? t("override") : t("global")}
            </span>
          </div>
        </div>
        {!isMaster && (
          <span className="inline-flex items-center gap-1 rounded-md bg-neutral-100 px-2 py-1 text-xs font-bold text-neutral-400 dark:bg-surface-dark-muted">
            <Lock className="h-3 w-3" /> {t("readOnly")}
          </span>
        )}
      </div>

      {noAccount && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 px-2.5 py-2 md:px-4 md:py-3 text-xs text-amber-700 dark:border-amber-900/40 dark:bg-amber-900/10 dark:text-amber-400">
          {t("noAccount")}
        </div>
      )}

      {data?.state === "pending" && <p role="status" className="text-xs text-neutral-500">{t("loading")}</p>}
      {data?.state === "rejected" && <p role="alert" className="text-xs text-rose-500">{t("loadFailed")}</p>}
      {data?.saveState === "rejected" && <p role="alert" className="text-xs text-rose-500">{t("saveFailed")}</p>}

      <p className="text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">{t("note")}</p>

      {/* 필드 그리드 */}
      <div className="grid grid-cols-1 gap-1.5 sm:gap-3 sm:grid-cols-2">
        {fieldKeys.map((k) => {
          const meta = metaFor(k);
          const val = draft[k];
          const changed = isChanged(k);
          const defaultVal = fmtDefault(k);
          return (
            <div key={k} className={cn(
              "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 rounded-xl border bg-white px-2.5 py-1.5 sm:block sm:p-3 dark:bg-surface-dark-canvas transition-colors",
              changed
                ? "border-neutral-300 ring-1 ring-neutral-500/30 dark:ring-neutral-400/30 dark:border-neutral-600"
                : "border-neutral-200 dark:border-border-subtle-dark"
            )}>
              <div className="min-w-0 flex items-center justify-between gap-2 sm:mb-1.5">
                <span className="flex items-center gap-1.5 text-xs font-bold text-neutral-800 dark:text-neutral-200">
                  {meta.label}<DetailHelp label={meta.label}>{meta.desc}<span className="mt-2 block tabular-nums text-xs text-neutral-400">{k}</span></DetailHelp>
                  {changed && <span className="rounded bg-neutral-900/10 dark:bg-neutral-100/10 px-1.5 py-0.5 text-xs font-semibold text-neutral-900 dark:text-neutral-100">{t("changed")}</span>}
                </span>
              </div>
              {meta.type === "boolean" ? (
                <button
                  type="button"
                  disabled={!isMaster}
                  onClick={() => setField(k, !val)}
                  className={cn(
                    "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors",
                    val
                      ? "bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 text-white"
                      : "bg-neutral-200 text-neutral-500 dark:bg-surface-dark-muted dark:text-neutral-400",
                    !isMaster && "cursor-not-allowed opacity-60"
                  )}
                >
                  {val ? t("on") : t("off")}
                </button>
              ) : meta.type === "string[]" ? (
                <input
                  type="text"
                  disabled={!isMaster}
                  value={String(val ?? "")}
                  onChange={(e) => setField(k, e.target.value)}
                  placeholder={t("keywordPlaceholder")}
                  className="col-span-2 min-h-11 min-w-0 w-full rounded-lg border border-neutral-200 bg-[#fcfaf7] px-3 py-1.5 tabular-nums text-base sm:text-xs text-neutral-800 outline-none focus:border-neutral-300 dark:focus:border-neutral-600 disabled:opacity-60 dark:border-border-subtle-dark dark:bg-surface-dark-card dark:text-neutral-200"
                />
              ) : (
                <input
                  type="number"
                  step={meta.step ?? (meta.type === "int" ? 1 : 0.1)}
                  disabled={!isMaster}
                  value={String(val ?? "")}
                  onChange={(e) => setField(k, e.target.value)}
                  className="min-h-11 min-w-0 w-28 sm:w-full rounded-lg border border-neutral-200 bg-[#fcfaf7] px-2 sm:px-3 py-1.5 tabular-nums text-base sm:text-sm font-bold text-neutral-800 outline-none focus:border-neutral-300 dark:focus:border-neutral-600 disabled:opacity-60 dark:border-border-subtle-dark dark:bg-surface-dark-card dark:text-neutral-200"
                />
              )}
              {defaultVal != null && (
                <div className="col-span-2 flex flex-wrap items-center justify-between gap-2 sm:mt-1.5 text-xs text-neutral-400">
                  <span>{t("defaultLabel")} <span className="tabular-nums">{defaultVal}</span></span>
                  {changed && isMaster && (
                    <button type="button" onClick={() => setField(k, defaultDraft[k])} className="font-bold text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100">{t("revert")}</button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 액션 */}
      {isMaster && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {changedCount > 0 && (
            <span className="mr-auto text-xs font-bold text-neutral-900 dark:text-neutral-100">{t("changedCount", { count: changedCount })}</span>
          )}
          {data?.saveState === "fulfilled" && !dirty && (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-neutral-900 dark:text-neutral-100">
              <CheckCircle2 className="h-3.5 w-3.5" /> {t("saved")}
            </span>
          )}
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-surface-card px-3 py-2 text-xs font-bold text-neutral-500 transition-colors hover:bg-neutral-50 dark:border-border-subtle-dark dark:bg-surface-dark-card dark:text-neutral-400"
          >
            <RotateCcw className="h-3.5 w-3.5" /> {t("resetDefault")}
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !dirty || noAccount}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 px-5 py-2 text-xs font-bold text-white shadow-none transition-all hover:bg-neutral-900 dark:hover:bg-neutral-100 active:scale-95",
              (saving || !dirty || noAccount) && "cursor-not-allowed opacity-50"
            )}
          >
            <Save className="h-3.5 w-3.5" /> {saving ? t("saving") : t("save")}
          </button>
        </div>
      )}
    </div>
  );
}

// desc 가 비어 있을 때 키 이름으로 최소 메타 추론
function inferMeta(k: string, t: (key: any) => string): { label: string; desc: string; type: "number" | "int" | "boolean" | "string[]"; step?: number } {
  if (k === "exclude_key_word") return { label: t("excludeKeyword"), desc: t("excludeKeywordDesc"), type: "string[]" };
  if (k.startsWith("exclude_")) return { label: k, desc: "", type: "boolean" };
  if (k === "active_count") return { label: t("activeCount"), desc: t("activeCountDesc"), type: "int", step: 1 };
  return { label: k, desc: "", type: "number", step: 0.1 };
}
