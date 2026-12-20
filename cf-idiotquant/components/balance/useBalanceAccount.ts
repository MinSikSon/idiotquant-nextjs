"use client";

import { useCallback } from "react";
import { useBalanceLocation, replaceBalanceLocation } from "./useBalanceLocation";

export function useBalanceAccount(userId?: string | number): [string, (key: string) => void, () => void] {
  const searchParams = useBalanceLocation();
  const urlKey = searchParams.get("key");
  const balanceKey = urlKey || String(userId ?? "");
  const setBalanceKey = useCallback((key: string) => {
    if (!key || key === "undefined") return;
    replaceBalanceLocation("key", key);
  }, []);

  const syncDefaultKey = useCallback(() => {
    if (urlKey || !balanceKey) return;
    if (!new URL(window.location.href).searchParams.get("key")) setBalanceKey(balanceKey);
  }, [urlKey, balanceKey, setBalanceKey]);

  return [balanceKey, setBalanceKey, syncDefaultKey];
}
