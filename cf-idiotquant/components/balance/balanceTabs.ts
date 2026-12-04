import { useState } from "react";
import type { TradingDesktopView } from "./tradingDesktopNav";

// KR·US 화면은 국가를 바꾸면 통째로 교체된다. 보던 탭이 자산으로 돌아가지 않도록
// 탭 선택은 교체되는 화면 바깥(페이지)에서 들고 있다가 내려준다.
export function useBalanceTabs() {
  const [mobileTab, setMobileTab] = useState("section-kpi");
  const [tradingView, setTradingView] = useState<TradingDesktopView>("stocks");
  const [viewerTab, setViewerTab] = useState<"ccnl" | "nccs">("ccnl");
  return { mobileTab, setMobileTab, tradingView, setTradingView, viewerTab, setViewerTab };
}

export type BalanceTabs = ReturnType<typeof useBalanceTabs>;
