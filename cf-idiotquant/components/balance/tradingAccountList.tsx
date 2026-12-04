"use client";

import { useState, useEffect, useCallback } from "react";
import { Users, Power, RefreshCw, ChevronRight, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { listTradingAccounts, TradingAccountSummary } from "@/lib/features/algorithmTrade/tradingAccountAPI";

const won = (n: number) => new Intl.NumberFormat("ko-KR").format(Math.trunc(n || 0));

// 등록된 자동매매 계정 목록 (admin 전용). 항목을 누르면 그 계정이 선택되어
// 아래 계정 편집 패널·자동매매 토글이 해당 계정을 대상으로 동작한다.
export default function TradingAccountList({ country, balanceKey, onSelect, refreshToken, compactDesktop, registrationKey }: {
  country: "KR" | "US";
  balanceKey: string;
  onSelect: (userId: string) => void;
  refreshToken?: number;
  compactDesktop?: boolean;
  registrationKey?: string;
}) {
  const [accounts, setAccounts] = useState<TradingAccountSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setAccounts(await listTradingAccounts(country));
    setLoading(false);
  }, [country]);

  useEffect(() => { load(); }, [load, refreshToken]);

  return (
    <div data-account-list className="mb-2 md:mb-3 rounded-xl border border-neutral-200 dark:border-border-subtle-dark bg-white dark:bg-surface-dark-canvas p-2.5 md:p-4">
      <div className="mb-2 md:mb-3 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-bold text-neutral-500 dark:text-neutral-400">
          <Users className="w-3.5 h-3.5" />
          등록된 자동매매 계정
          <span className="text-neutral-400">({accounts.length})</span>
        </span>
        <button onClick={load} disabled={loading}
          className="flex items-center gap-1 text-xs font-bold text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 disabled:opacity-50">
          <RefreshCw className={cn("w-3 h-3", loading && "animate-spin")} /> 새로고침
        </button>
      </div>

      {loading ? (
        <p className="py-3 text-center text-xs text-neutral-400">불러오는 중…</p>
      ) : accounts.length === 0 ? (
        <p className="py-3 text-center text-xs text-neutral-400">
          등록된 {country} 자동매매 계정이 없습니다.
        </p>
      ) : (
        <>
          {compactDesktop && (
            <div data-account-columns aria-hidden="true">
              <span>계좌번호</span><span>관리 ID</span><span>스케줄러</span>
            </div>
          )}
          <ul className="flex flex-col gap-1.5">
            {accounts.map(acc => {
              const selected = String(acc.user_id) === String(balanceKey);
              return (
                <li key={acc.user_id}>
                  <button
                    onClick={() => onSelect(String(acc.user_id))}
                    aria-current={selected}
                    className={cn(
                      "w-full flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border px-3 py-2 text-left transition-colors",
                      selected
                        ? "border-neutral-300 dark:border-neutral-600 bg-neutral-100 dark:bg-neutral-800/20"
                        : "border-neutral-200 dark:border-border-subtle-dark hover:border-neutral-300 dark:hover:border-surface-dark-elevated"
                    )}
                  >
                    {compactDesktop && <span className="min-w-0 text-xs font-bold tabular-nums">
                      {acc.account_number ? `•••• ${acc.account_number.slice(-4)}` : "계좌번호 미등록"}
                      <small className="block font-normal text-[var(--service-muted)] lg:hidden">한국투자증권</small>
                    </span>}
                    <span className={cn("tabular-nums text-xs", compactDesktop ? "text-neutral-500 dark:text-neutral-400" : "font-bold dark:text-white")}>{acc.user_id}</span>
                    <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold",
                      acc.is_active
                        ? "bg-neutral-100 text-neutral-900 dark:text-neutral-100 dark:bg-neutral-800/40"
                        : "bg-neutral-100 text-neutral-500 dark:bg-surface-dark-muted")}>
                      <Power className="inline w-3 h-3 -mt-0.5 mr-0.5" />{acc.is_active ? "대상" : "제외"}
                    </span>
                    {compactDesktop && <ChevronRight size={14} aria-hidden="true" className="lg:hidden" />}
                    {!compactDesktop && <span className="ml-auto text-xs text-neutral-400">{acc.account_number ? `•••• ${acc.account_number.slice(-4)}` : "계좌번호 미등록"} · 월 {won(acc.monthly_budget_krw)}원</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {registrationKey && !loading && !accounts.some(account => String(account.user_id) === registrationKey) && (
        <button type="button" onClick={() => onSelect(registrationKey)} className="flex min-h-11 w-full items-center gap-1.5 border-t border-[var(--service-line)] px-2 text-sm font-semibold lg:hidden">
          <Plus size={15} aria-hidden="true" /> 조회 계좌 등록
        </button>
      )}
    </div>
  );
}
