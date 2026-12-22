import { useState } from "react";

export type BalanceTab = "stocks" | "orders" | "settings";

export function useBalanceTabs() {
  const [tab, setTab] = useState<BalanceTab>("stocks");
  return { tab, setTab };
}

export type BalanceTabs = ReturnType<typeof useBalanceTabs>;
