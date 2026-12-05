"use client";

import { useState, useCallback, useRef } from "react";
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
      if (requestId === checkRequest.current) setTokenCheck({ valid: null, message: "토큰 확인 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요." });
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
      setMsg({ type: "ok", text: "계정이 저장되었습니다." });
      onChanged?.();
    } else {
      setMsg({ type: "err", text: error || "저장에 실패했습니다." });
    }
  };

  const onDelete = async () => {
    if (!window.confirm(`${country} 자동매매 계정을 삭제할까요? (등록된 종목/그룹은 유지되지만 자동매매는 중단됩니다)`)) return;
    setSaving(true);
    const okDel = await deleteTradingAccount(country, balanceKey);
    setSaving(false);
    if (okDel) {
      await reloadAfterChange();
      setMsg({ type: "ok", text: "계정이 삭제되었습니다." });
      onChanged?.();
    } else {
      setMsg({ type: "err", text: "삭제에 실패했습니다." });
    }
  };

  const inputCls = "w-full min-w-0 min-h-11 rounded-lg border border-neutral-300 dark:border-surface-dark-elevated bg-white dark:bg-surface-dark-canvas px-3 py-2 text-base md:text-sm";
  const exists = !!info?.exists;
  const maskedAccountNumber = info?.account_number
    ? `•••• ${info.account_number.slice(-4)}`
    : "";

  const budgetField = (
    <label className="min-w-0 flex flex-col gap-1">
      <span className="text-xs text-neutral-500">계좌 기본 월 예산(원)</span>
      <input type="number" min={0} step={100000} className={inputCls} value={budget} onChange={e => setBudget(e.target.value)}
        placeholder="예: 2000000" />
    </label>
  );
  const activeField = (
    <label className="flex items-center gap-2 text-xs font-bold text-neutral-600 dark:text-neutral-300 cursor-pointer">
      <input type="checkbox" checked={isActive} onChange={e => setIsActive(e.target.checked)}
        className="h-4 w-4 rounded border-neutral-300 text-neutral-900 dark:text-neutral-100 focus:ring-neutral-500 dark:focus:ring-neutral-400" />
      스케줄러 대상 계정으로 등록
    </label>
  );

  const saveButton = (
    <button type="button" onClick={onSave} disabled={saving || loading || checking}
      className={cn(
        "flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50",
        compactDesktop ? "service-button ml-auto bg-brand text-brand-on hover:bg-brand-hover" : "bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 text-white hover:bg-neutral-900 dark:hover:bg-neutral-100"
      )}>
      <Save className="w-3.5 h-3.5" /> {saving ? "저장 중…" : compactDesktop ? "변경사항 저장" : "저장"}
    </button>
  );

  return (
    <div data-account-editor className="rounded-xl border border-neutral-200 dark:border-border-subtle-dark bg-white dark:bg-surface-dark-canvas p-2.5 md:p-4">
      <div data-account-editor-heading className="mb-3 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-bold text-neutral-500 dark:text-neutral-400">
          <KeyRound className="w-3.5 h-3.5" />
          {compactDesktop && maskedAccountNumber ? (
            <span className="tabular-nums text-neutral-900 dark:text-neutral-100"><span data-account-broker>한국투자증권 · </span>{maskedAccountNumber}</span>
          ) : exists ? "등록된 계정" : "계정 미등록"}
          {exists && (
            <span data-account-active className={cn("ml-1 rounded-full px-2 py-0.5 text-xs font-semibold",
              info?.is_active ? "bg-neutral-100 text-neutral-900 dark:text-neutral-100 dark:bg-neutral-800/30" : "bg-neutral-100 text-neutral-500 dark:bg-surface-dark-muted")}>
              <Power className="inline w-3 h-3 -mt-0.5 mr-0.5" />{info?.is_active ? "대상" : "제외"}
            </span>
          )}
        </span>
        <span className="text-xs tabular-nums text-neutral-400">{compactDesktop && "편집 대상 "}{balanceKey || "-"}</span>
        {compactDesktop && saveButton}
      </div>

      {compactDesktop && <h3 className="mb-2 text-sm font-semibold">증권사 연결</h3>}
      <div data-account-fields className="grid grid-cols-2 gap-2 md:gap-3">
        <label className="min-w-0 col-span-2 sm:col-span-1 flex flex-col gap-1">
          <span className="text-xs text-neutral-500">App Key</span>
          <input className={inputCls} value={appkey} onChange={e => setAppkey(e.target.value)}
            placeholder={info?.appkey_masked || "KIS App Key"} autoComplete="off" />
        </label>
        <label className="min-w-0 col-span-2 sm:col-span-1 flex flex-col gap-1">
          <span className="text-xs text-neutral-500">App Secret</span>
          <input type="password" className={inputCls} value={appsecret} onChange={e => setAppsecret(e.target.value)}
            placeholder={info?.has_secret ? "●●●● 저장됨" : "KIS App Secret"} autoComplete="new-password" />
        </label>
        <label className="min-w-0 flex flex-col gap-1">
          <span className="text-xs text-neutral-500">계좌번호</span>
          <input className={inputCls} value={accountNumber ?? (compactDesktop ? "" : info?.account_number ?? "")} onChange={e => setAccountNumber(e.target.value)}
            placeholder={compactDesktop && maskedAccountNumber ? maskedAccountNumber : "예: 50123456"} autoComplete="off" />
        </label>
        {!compactDesktop && budgetField}
      </div>

      {exists && (
        <div data-token-status className="mt-3 rounded-lg border border-neutral-200 dark:border-border-subtle-dark p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-neutral-600 dark:text-neutral-300">KIS 토큰 유효성</span>
            <button type="button" onClick={onCheckToken} disabled={checking || saving || loading}
              className="flex min-h-11 items-center gap-1.5 rounded-lg border border-neutral-200 dark:border-surface-dark-elevated px-3 py-2 text-xs font-bold disabled:opacity-50">
              {checking ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
              {checking ? "확인 중…" : "토큰 유효성 확인"}
            </button>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-neutral-400">저장된 App Key/Secret으로 확인합니다. 수정한 값은 먼저 저장해 주세요. 만료된 토큰은 필요 시 갱신합니다.</p>
          <div role="status" aria-live="polite" className="mt-2 text-xs leading-relaxed">
            {tokenCheck && (
              <p className={cn("font-bold", tokenCheck.valid === true ? "text-neutral-900 dark:text-neutral-100" : tokenCheck.valid === false ? "text-red-500" : "text-neutral-600 dark:text-neutral-300")}>
                {tokenCheck.valid === true ? "유효 · " : tokenCheck.valid === false ? "유효하지 않음 · " : "확인 불가 · "}
                {tokenCheck.message}{tokenCheck.code && ` (${tokenCheck.code})`}
              </p>
            )}
            {tokenCheck?.checked_at && <p className="mt-1 text-xs text-neutral-400">확인 시각: {new Date(tokenCheck.checked_at).toLocaleString("ko-KR")}</p>}
          </div>
        </div>
      )}

      {compactDesktop && (
        <section className="mt-2 border-t border-[var(--service-line)] pt-2" aria-label="자동매매 설정">
          <h3 className="mb-2 text-sm font-semibold">자동매매 설정</h3>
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
              <Trash2 className="w-3.5 h-3.5" /> 삭제
            </button>
          )}
          {compactDesktop ? <span className="flex lg:hidden">{saveButton}</span> : saveButton}
        </div>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-neutral-400">
        App Key·Secret은 비워두면 기존 값을 유지하며, Secret은 저장 후 표시되지 않습니다.
      </p>
      <details className="text-xs text-neutral-400">
        <summary className="min-h-11 cursor-pointer py-3 font-medium">예산·계정 등록 안내</summary>
        <p className="leading-relaxed">계좌 기본 월 예산은 자동매매 충전 기준입니다. 풀별 예산은 자동매매 탭에서 변경합니다. 대상 계정 등록과 상단 매매 실행 ON/OFF는 별도 설정입니다.</p>
      </details>
    </div>
  );
}
