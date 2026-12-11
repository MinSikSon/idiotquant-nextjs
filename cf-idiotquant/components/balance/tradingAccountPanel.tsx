"use client";

import { useState, useCallback, useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import { KeyRound, Save, Trash2, Power, ShieldCheck, LoaderCircle } from "lucide-react";
import { useClientQuery } from "@/lib/utils/clientQuery";
import { cn } from "@/lib/utils";
import {
  fetchTradingAccount, saveTradingAccount, deleteTradingAccount, TradingAccountInfo,
  checkTradingAccountToken, TradingAccountTokenCheck,
} from "@/lib/features/algorithmTrade/tradingAccountAPI";

// 자동매매 계정(trading_accounts) 등록/수정/삭제 패널 (admin 전용, 선택 계정 kakaoId 대상)
type TradingAccountPanelProps = {
  country: "KR" | "US"; balanceKey: string; onChanged?: () => void; compactDesktop?: boolean;
};

export default function TradingAccountPanel(props: TradingAccountPanelProps) {
  return <TradingAccountEditor key={`${props.country}:${props.balanceKey}`} {...props} />;
}

function TradingAccountEditor({ country, balanceKey, onChanged, compactDesktop }: TradingAccountPanelProps) {
  const t = useTranslations("balanceAccount");
  const locale = useLocale();
  const validKey = Boolean(balanceKey) && balanceKey !== "undefined";
  const fetchAccount = useCallback((signal?: AbortSignal) => fetchTradingAccount(country, balanceKey, signal), [country, balanceKey]);
  const { result } = useClientQuery(validKey ? fetchAccount : null);
  const [savedAccount, setSavedAccount] = useState<TradingAccountInfo | null>();
  const info = savedAccount !== undefined ? savedAccount : result?.data;
  const [reloading, setReloading] = useState(false);
  const loading = reloading || (validKey && !result);
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);
  const [tokenCheck, setTokenCheck] = useState<TradingAccountTokenCheck | null>(null);
  const checkRequest = useRef(0);
  const [appkey, setAppkey] = useState("");
  const [appsecret, setAppsecret] = useState("");
  const [accountNumber, setAccountNumber] = useState<string | null>(null);
  const [budgetDraft, setBudget] = useState<string>();
  const [activeDraft, setIsActive] = useState<boolean>();
  const budget = budgetDraft ?? (info?.exists ? String(info.monthly_budget_krw ?? "") : "");
  const isActive = activeDraft ?? (info?.exists ? !!info.is_active : true);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const reloadAfterChange = async () => {
    if (!validKey) return;
    setReloading(true);
    checkRequest.current += 1;
    setChecking(false);
    setTokenCheck(null);
    setMsg(null);
    setSavedAccount(await fetchAccount());
    setAppkey("");
    setAppsecret("");
    setAccountNumber(null);
    setBudget(undefined);
    setIsActive(undefined);
    setReloading(false);
  };

  const onCheckToken = async () => {
    const requestId = ++checkRequest.current;
    setChecking(true);
    setTokenCheck(null);
    try {
      const result = await checkTradingAccountToken(country, balanceKey);
      if (requestId === checkRequest.current) setTokenCheck(result);
    } catch {
      if (requestId === checkRequest.current) setTokenCheck({ valid: null, message: t("tokenError") });
    } finally {
      if (requestId === checkRequest.current) setChecking(false);
    }
  };

  const onSave = async () => {
    setSaving(true);
    setMsg(null);
    const budgetNum = Math.trunc(Number(budget) || 0);
    const { ok, error } = await saveTradingAccount(country, {
      user_id: balanceKey,
      appkey: appkey.trim() || undefined,       // 빈값이면 기존 유지
      appsecret: appsecret.trim() || undefined, // 빈값이면 기존 유지
      account_number: accountNumber?.trim() || undefined,
      monthly_budget_krw: budgetNum,
      is_active: isActive,
    });
    setSaving(false);
    if (ok) {
      await reloadAfterChange();
      setMsg({ type: "ok", text: t("saved") });
      onChanged?.();
    } else {
      setMsg({ type: "err", text: error || t("saveFailed") });
    }
  };

  const onDelete = async () => {
    if (!window.confirm(t("confirmDelete", { country }))) return;
    setSaving(true);
    const okDel = await deleteTradingAccount(country, balanceKey);
    setSaving(false);
    if (okDel) {
      await reloadAfterChange();
      setMsg({ type: "ok", text: t("deleted") });
      onChanged?.();
    } else {
      setMsg({ type: "err", text: t("deleteFailed") });
    }
  };

  const inputCls = "w-full min-w-0 min-h-11 rounded-lg border border-neutral-300 dark:border-surface-dark-elevated bg-white dark:bg-surface-dark-canvas px-3 py-2 text-base md:text-sm";
  const exists = !!info?.exists;
  const maskedAccountNumber = info?.account_number
    ? `•••• ${info.account_number.slice(-4)}`
    : "";

  const budgetField = (
    <label className="min-w-0 flex flex-col gap-1">
      <span className="text-xs text-neutral-500">{t("budgetLabel")}</span>
      <input type="number" min={0} step={100000} className={inputCls} value={budget} onChange={e => setBudget(e.target.value)}
        placeholder={t("budgetPlaceholder")} />
    </label>
  );
  const activeField = (
    <label className="flex items-center gap-2 text-xs font-bold text-neutral-600 dark:text-neutral-300 cursor-pointer">
      <input type="checkbox" checked={isActive} onChange={e => setIsActive(e.target.checked)}
        className="h-4 w-4 rounded border-neutral-300 text-neutral-900 dark:text-neutral-100 focus:ring-neutral-500 dark:focus:ring-neutral-400" />
      {t("schedulerTarget")}
    </label>
  );

  const saveButton = (
    <button type="button" onClick={onSave} disabled={saving || loading || checking}
      className={cn(
        "flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50",
        compactDesktop ? "service-button ml-auto bg-brand text-brand-on hover:bg-brand-hover" : "bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 text-white hover:bg-neutral-900 dark:hover:bg-neutral-100"
      )}>
      <Save className="w-3.5 h-3.5" /> {saving ? t("saving") : compactDesktop ? t("saveChanges") : t("save")}
    </button>
  );

  return (
    <div data-account-editor className="rounded-xl border border-neutral-200 dark:border-border-subtle-dark bg-white dark:bg-surface-dark-canvas p-2.5 md:p-4">
      <div data-account-editor-heading className="mb-3 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-bold text-neutral-500 dark:text-neutral-400">
          <KeyRound className="w-3.5 h-3.5" />
          {compactDesktop && maskedAccountNumber ? (
            <span className="tabular-nums text-neutral-900 dark:text-neutral-100"><span data-account-broker>{t("kisPrefix")}</span>{maskedAccountNumber}</span>
          ) : exists ? t("registered") : t("unregistered")}
          {exists && (
            <span data-account-active className={cn("ml-1 rounded-full px-2 py-0.5 text-xs font-semibold",
              info?.is_active ? "bg-neutral-100 text-neutral-900 dark:text-neutral-100 dark:bg-neutral-800/30" : "bg-neutral-100 text-neutral-500 dark:bg-surface-dark-muted")}>
              <Power className="inline w-3 h-3 -mt-0.5 mr-0.5" />{info?.is_active ? t("included") : t("excluded")}
            </span>
          )}
        </span>
        <span className="text-xs tabular-nums text-neutral-400">{compactDesktop && t("editTarget")}{balanceKey || "-"}</span>
        {compactDesktop && saveButton}
      </div>

      {compactDesktop && <h3 className="mb-2 text-sm font-semibold">{t("brokerConnection")}</h3>}
      <div data-account-fields className="grid grid-cols-2 gap-2 md:gap-3">
        <label className="min-w-0 col-span-2 sm:col-span-1 flex flex-col gap-1">
          <span className="text-xs text-neutral-500">App Key</span>
          <input className={inputCls} value={appkey} onChange={e => setAppkey(e.target.value)}
            placeholder={info?.appkey_masked || "KIS App Key"} autoComplete="off" />
        </label>
        <label className="min-w-0 col-span-2 sm:col-span-1 flex flex-col gap-1">
          <span className="text-xs text-neutral-500">App Secret</span>
          <input type="password" className={inputCls} value={appsecret} onChange={e => setAppsecret(e.target.value)}
            placeholder={info?.has_secret ? t("savedSecret") : "KIS App Secret"} autoComplete="new-password" />
        </label>
        <label className="min-w-0 flex flex-col gap-1">
          <span className="text-xs text-neutral-500">{t("accountNumber")}</span>
          <input className={inputCls} value={accountNumber ?? (compactDesktop ? "" : info?.account_number ?? "")} onChange={e => setAccountNumber(e.target.value)}
            placeholder={compactDesktop && maskedAccountNumber ? maskedAccountNumber : t("accountPlaceholder")} autoComplete="off" />
        </label>
        {!compactDesktop && budgetField}
      </div>

      {exists && (
        <div data-token-status className="mt-3 rounded-lg border border-neutral-200 dark:border-border-subtle-dark p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-neutral-600 dark:text-neutral-300">{t("tokenValidity")}</span>
            <button type="button" onClick={onCheckToken} disabled={checking || saving || loading}
              className="flex min-h-11 items-center gap-1.5 rounded-lg border border-neutral-200 dark:border-surface-dark-elevated px-3 py-2 text-xs font-bold disabled:opacity-50">
              {checking ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
              {checking ? t("checking") : t("checkToken")}
            </button>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-neutral-400">{t("tokenNote")}</p>
          <div role="status" aria-live="polite" className="mt-2 text-xs leading-relaxed">
            {tokenCheck && (
              <p className={cn("font-bold", tokenCheck.valid === true ? "text-neutral-900 dark:text-neutral-100" : tokenCheck.valid === false ? "text-red-500" : "text-neutral-600 dark:text-neutral-300")}>
                {tokenCheck.valid === true ? t("valid") : tokenCheck.valid === false ? t("invalid") : t("unknown")}
                {tokenCheck.message}{tokenCheck.code && ` (${tokenCheck.code})`}
              </p>
            )}
            {tokenCheck?.checked_at && <p className="mt-1 text-xs text-neutral-400">{t("checkedAt", { time: new Date(tokenCheck.checked_at).toLocaleString(locale === "ko" ? "ko-KR" : locale) })}</p>}
          </div>
        </div>
      )}

      {compactDesktop && (
        <section className="mt-2 border-t border-[var(--service-line)] pt-2" aria-label={t("settingsAria")}>
          <h3 className="mb-2 text-sm font-semibold">{t("settingsTitle")}</h3>
          <div data-account-settings className="flex flex-wrap items-end gap-x-5 gap-y-2">
            {budgetField}
            {activeField}
          </div>
        </section>
      )}

      <div data-account-actions className="mt-3 flex flex-wrap items-center gap-3">
        {!compactDesktop && activeField}
        {msg && (
          <span role={msg.type === "err" ? "alert" : "status"} className={cn("text-xs font-bold", msg.type === "ok" ? "text-neutral-900 dark:text-neutral-100" : "text-red-500")}>{msg.text}</span>
        )}
        <div className="ml-auto flex items-center gap-2">
          {exists && (
            <button onClick={onDelete} disabled={saving || checking || loading}
              className="flex items-center gap-1.5 rounded-lg border border-neutral-200 dark:border-surface-dark-elevated px-3 py-2 text-xs font-bold text-neutral-500 hover:text-red-600 hover:border-red-300 disabled:opacity-50">
              <Trash2 className="w-3.5 h-3.5" /> {t("delete")}
            </button>
          )}
          {compactDesktop ? <span className="flex lg:hidden">{saveButton}</span> : saveButton}
        </div>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-neutral-400">
        {t("secretNote")}
      </p>
      <details className="text-xs text-neutral-400">
        <summary className="min-h-11 cursor-pointer py-3 font-medium">{t("guideSummary")}</summary>
        <p className="leading-relaxed">{t("guide")}</p>
      </details>
    </div>
  );
}
