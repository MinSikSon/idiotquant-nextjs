"use client";

import { useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";

const changeEvent = "balance-location-change";

function isBalancePath(pathname: string) {
  return pathname === "/balance" || pathname === "/balance/";
}

function subscribe(onChange: () => void) {
  window.addEventListener(changeEvent, onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    window.removeEventListener(changeEvent, onChange);
    window.removeEventListener("popstate", onChange);
  };
}

export function useBalanceLocation() {
  const searchParams = useSearchParams();
  const routerSearch = searchParams.toString();
  const search = useSyncExternalStore(
    subscribe,
    () => isBalancePath(window.location.pathname) ? window.location.search.slice(1) : routerSearch,
    () => routerSearch,
  );
  return new URLSearchParams(search);
}

export function replaceBalanceLocation(key: "country" | "key", value: string) {
  const url = new URL(window.location.href);
  if (!isBalancePath(url.pathname) || url.searchParams.get(key) === value) return;
  url.searchParams.set(key, value);
  window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  window.dispatchEvent(new Event(changeEvent));
}
