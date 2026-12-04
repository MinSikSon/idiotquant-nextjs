"use client";

import { createContext, useContext, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";

const MOBILE_VIEWPORT_QUERY = "(max-width: 767px)";

function subscribeToMobileViewport(onChange: () => void) {
  const query = window.matchMedia(MOBILE_VIEWPORT_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

const getMobileViewport = () => window.matchMedia(MOBILE_VIEWPORT_QUERY).matches;
const getServerMobileViewport = () => false;

export function useMobileViewport() {
  return useSyncExternalStore(subscribeToMobileViewport, getMobileViewport, getServerMobileViewport);
}

type MobilePageHeaderSlots = {
  tickerTarget: HTMLDivElement | null;
  setTickerTarget: (target: HTMLDivElement | null) => void;
  infoTarget: HTMLDivElement | null;
  setInfoTarget: (target: HTMLDivElement | null) => void;
  scrollTitleTarget: HTMLDivElement | null;
  setScrollTitleTarget: (target: HTMLDivElement | null) => void;
  active: boolean;
  tabsTarget: HTMLDivElement | null;
  setTabsTarget: (target: HTMLDivElement | null) => void;
  setActive: (active: boolean) => void;
  titleTarget: HTMLDivElement | null;
  setTitleTarget: (target: HTMLDivElement | null) => void;
  primaryActionTarget: HTMLDivElement | null;
  setPrimaryActionTarget: (target: HTMLDivElement | null) => void;
  toolsTarget: HTMLDivElement | null;
  setToolsTarget: (target: HTMLDivElement | null) => void;
  actionsTarget: HTMLDivElement | null;
  setActionsTarget: (target: HTMLDivElement | null) => void;
};

const MobilePageHeaderContext = createContext<MobilePageHeaderSlots | null>(null);

export function MobilePageHeaderProvider({ children }: { children: ReactNode }) {
  const [tickerTarget, setTickerTarget] = useState<HTMLDivElement | null>(null);
  const [infoTarget, setInfoTarget] = useState<HTMLDivElement | null>(null);
  const [scrollTitleTarget, setScrollTitleTarget] = useState<HTMLDivElement | null>(null);
  const [tabsTarget, setTabsTarget] = useState<HTMLDivElement | null>(null);
  const [active, setActive] = useState(false);
  const [titleTarget, setTitleTarget] = useState<HTMLDivElement | null>(null);
  const [primaryActionTarget, setPrimaryActionTarget] = useState<HTMLDivElement | null>(null);
  const [actionsTarget, setActionsTarget] = useState<HTMLDivElement | null>(null);
  const [toolsTarget, setToolsTarget] = useState<HTMLDivElement | null>(null);
  const value = useMemo(() => ({
    tickerTarget, setTickerTarget,
    infoTarget, setInfoTarget,
    scrollTitleTarget, setScrollTitleTarget,
    tabsTarget, setTabsTarget,
    active, setActive,
    titleTarget, setTitleTarget,
    primaryActionTarget, setPrimaryActionTarget,
    actionsTarget, setActionsTarget,
    toolsTarget, setToolsTarget,
  }), [tickerTarget, infoTarget, scrollTitleTarget, tabsTarget, active, titleTarget, primaryActionTarget, actionsTarget, toolsTarget]);
  return <MobilePageHeaderContext.Provider value={value}>{children}</MobilePageHeaderContext.Provider>;
}

export const useMobilePageHeader = () => useContext(MobilePageHeaderContext);
