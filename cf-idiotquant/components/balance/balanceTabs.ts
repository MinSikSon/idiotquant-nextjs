import { useState } from "react";
import type { TradingDesktopView } from "./tradingDesktopNav";

export function useBalanceTabs() {
  const [mobileTab, setMobileTab] = useState("section-kpi");
  const [tradingView, setTradingView] = useState<TradingDesktopView>("stocks");
  const [viewerTab, setViewerTab] = useState<"ccnl" | "nccs">("ccnl");
  return { mobileTab, setMobileTab, tradingView, setTradingView, viewerTab, setViewerTab };
}

export type BalanceTabs = ReturnType<typeof useBalanceTabs>;
