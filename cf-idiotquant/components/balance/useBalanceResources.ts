"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Session } from "next-auth";
import { useAppDispatch } from "@/lib/hooks";
import { reqGetCapitalToken } from "@/lib/features/algorithmTrade/algorithmTradeSlice";
import { reqGetKakaoMemberList } from "@/lib/features/kakao/kakaoSlice";
import { reqGetMyLikes } from "@/lib/features/stockLikes/stockLikesSlice";

export function useBalanceResources(
  country: "KR" | "US",
  session: Session | null,
  status: "loading" | "authenticated" | "unauthenticated",
  balanceKey: string,
  loadAccount: (key: string) => void,
  syncDefaultKey: () => void,
) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const viewerId = String(session?.user?.id ?? "");
  const allowed = (session?.user as { role?: string } | undefined)?.role === "admin";
  const fetchedViewer = useRef<string>();
  const fetchedAccount = useRef<string>();

  useEffect(() => {
    syncDefaultKey();
    if (status === "loading") return;
    if (!allowed) {
      router.replace("/");
      return;
    }

    if (fetchedViewer.current !== viewerId) {
      fetchedViewer.current = viewerId;
      if (country === "KR") dispatch(reqGetCapitalToken());
      dispatch(reqGetKakaoMemberList());
      dispatch(reqGetMyLikes());
    }
    if (!balanceKey || balanceKey === "undefined" || fetchedAccount.current === balanceKey) return;
    fetchedAccount.current = balanceKey;
    loadAccount(balanceKey);
  }, [allowed, balanceKey, country, dispatch, loadAccount, router, status, syncDefaultKey, viewerId]);
}

type GroupResult = { state?: string; error?: string | null };

export function useBalanceCapitalResults(
  tokenStates: (string | undefined)[],
  group: GroupResult | undefined,
  balanceState: string,
  reload: () => void,
  notify: (type: "success" | "error", message: string) => void,
  markUpdated: () => void,
) {
  const token = tokenStates.join("|");
  const tokenFulfilled = tokenStates.includes("fulfilled");
  const groupState = group?.state;
  const groupError = group?.error;
  const previous = useRef<{ token: string; group?: string; balanceState: string }>();

  useEffect(() => {
    const last = previous.current;
    previous.current = { token, group: groupState, balanceState };
    if (balanceState === "fulfilled" && last?.balanceState !== balanceState) markUpdated();
    const tokenUpdated = last?.token !== token && tokenFulfilled;
    const groupUpdated = last?.group !== groupState && groupState === "fulfilled";
    if (tokenUpdated || groupUpdated) reload();
    if (tokenUpdated) notify("success", "토큰 잔액이 업데이트되었습니다.");
    if (last?.group !== groupState && groupState === "rejected") {
      notify("error", groupError || "종목 작업에 실패했습니다.");
    }
  }, [balanceState, groupError, groupState, markUpdated, notify, reload, token, tokenFulfilled]);
}

type LikeMetrics = { per?: number; pbr?: number; eps?: number; bps?: number };

export function metricNumber(value: unknown) {
  const number = Number(value);
  return value != null && value !== "" && Number.isFinite(number) ? number : undefined;
}

export function useBalanceLikeMetrics(tickers: ReadonlySet<string>, read: (ticker: string) => Promise<LikeMetrics>) {
  const [metrics, setMetrics] = useState<Record<string, LikeMetrics>>({});
  const requested = useRef(new Set<string>());

  useEffect(() => {
    const remaining = [...tickers].filter(ticker => !requested.current.has(ticker));
    if (!remaining.length) return;
    let active = true;
    async function load() {
      for (let offset = 0; active && offset < remaining.length; offset += 3) {
        const batch = remaining.slice(offset, offset + 3);
        const results = await Promise.all(batch.map(async ticker => {
          requested.current.add(ticker);
          const values = await read(ticker).catch(() => ({}));
          return [ticker, values] as const;
        }));
        if (active) setMetrics(previous => ({ ...previous, ...Object.fromEntries(results) }));
      }
    }
    void load();
    return () => { active = false; };
  }, [read, tickers]);

  return metrics;
}
