"use client";

import { useCallback } from "react";
import { useSearchParams } from "next/navigation";

export function useBalanceAccount(userId?: string | number): [string, (key: string) => void, () => void] {
  const searchParams = useSearchParams();
  const urlKey = searchParams.get("key");
  const balanceKey = urlKey || String(userId ?? "");
  const setBalanceKey = useCallback((key: string) => {
    if (!key || key === "undefined") return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("key") === key) return;
    url.searchParams.set("key", key);
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }, []);

  const syncDefaultKey = useCallback(() => {
    if (urlKey || !balanceKey) return;
    if (!new URL(window.location.href).searchParams.get("key")) setBalanceKey(balanceKey);
  }, [urlKey, balanceKey, setBalanceKey]);

  return [balanceKey, setBalanceKey, syncDefaultKey];
}
