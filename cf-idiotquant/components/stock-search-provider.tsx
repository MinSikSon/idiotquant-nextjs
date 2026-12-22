"use client";

import { useTranslations } from "next-intl";
import { usePolling } from "@/lib/utils/usePolling";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight, Check, LockKeyhole, Search } from "lucide-react";
import { useSession } from "next-auth/react";
import { StockSearchModal } from "@/components/stock-search-modal";

import type { StockSearchName } from "@/lib/utils/stockSuggestions";

import type { StockSearchPurpose } from "@/lib/stock-search-guidance";

export type PageSearchConfig = {
  purpose?: StockSearchPurpose;
  disabledMessage?: string;
  label?: string;
  market?: "KR" | "US";
  options?: string[];
  stockNames?: StockSearchName[];
  requireSelection?: boolean;
  useBalanceStockIndex?: boolean;
  disabled?: boolean;
  guideTrigger?: boolean;
  onSelect: (value: string) => void | Promise<void>;
};

type SearchContext = {
  register: (config: PageSearchConfig) => () => void;
  openSearch: () => void;
  label: string;
  open: boolean;
  hasPageSearch: boolean;
  guideTrigger: boolean;
  locked: boolean;
  researchGranted: boolean;
  researchExpiresAt: string | null;
};
const Context = createContext<SearchContext | null>(null);

export function useStockSearchModal() {
  const context = useContext(Context);
  if (!context) throw new Error("StockSearchProvider가 필요합니다.");
  return context;
}

export function StockSearchProvider({ children }: { children: ReactNode }) {
  const t = useTranslations("search");
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, status } = useSession();
  const userId = status === "authenticated" ? session?.user?.id : undefined;
  const [access, setAccess] = useState<{ userId?: string; granted: boolean; expiresAt: string | null }>({ userId, granted: false, expiresAt: null });
  if (access.userId !== userId) setAccess({ userId, granted: false, expiresAt: null });
  const [registered, setRegistered] = useState<{ pathname: string; config: PageSearchConfig } | null>(null);
  const pageConfig = registered?.pathname === pathname ? registered.config : undefined;
  const admin = !!userId && (session?.user as { role?: string } | undefined)?.role === "admin";
  const adminPicker = admin && ((pageConfig?.purpose === "ticker-map" && pathname === "/admin/ticker-map") ||
    (pageConfig?.purpose === "balance" && pathname === "/balance"));
  const researchGranted = !!userId && access.userId === userId && access.granted;
  const researchExpiresAt = researchGranted ? access.expiresAt : null;
  const locked = !(adminPicker || researchGranted);
  const config = locked ? undefined : pageConfig;
  const checkAccess = useCallback(async (signal: AbortSignal) => {
    if (!userId) return;
    const pass = await fetch("/api/research-access", { cache: "no-store", signal })
      .then(response => response.ok ? response.json() : null)
      .catch(() => null);
    const granted = pass?.access === "granted";
    if (!signal.aborted) setAccess({ userId, granted, expiresAt: granted && typeof pass.expiresAt === "string" ? pass.expiresAt : null });
  }, [userId]);
  usePolling(userId ? checkAccess : null, null, "focus");
  const [openFor, setOpenFor] = useState<{ pathname: string; userId: string | undefined }>();
  const open = openFor?.pathname === pathname && openFor.userId === userId;
  if (openFor && !open) setOpenFor(undefined);
  const trigger = useRef<HTMLElement | null>(null);
  const register = useCallback((value: PageSearchConfig) => {
    const registration = { pathname, config: value };
    setRegistered(registration);
    return () => setRegistered(current => current === registration ? null : current);
  }, [pathname]);
  const openSearch = useCallback(() => {
    trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    flushSync(() => setOpenFor({ pathname, userId }));
  }, [pathname, userId]);
  const close = useCallback(() => setOpenFor(undefined), []);

  const select = (value: string) => {
    if (!open || config?.disabled) return;
    flushSync(close);
    if (config) void config.onSelect(value);
    else router.push(`/analyze?ticker=${encodeURIComponent(value)}`);
  };
  const label = config?.label ?? t("title");
  const hasPageSearch = !!config;
  const guideTrigger = !!config?.guideTrigger && !open && !locked;
  const context = useMemo(() => ({ register, openSearch, label, open, hasPageSearch, guideTrigger, locked, researchGranted, researchExpiresAt }),
    [register, openSearch, label, open, hasPageSearch, guideTrigger, locked, researchGranted, researchExpiresAt]);
  return <Context.Provider value={context}>
    {children}
    <StockSearchModal purpose={config?.purpose ?? "analyze"} disabledMessage={config?.disabledMessage} open={open} label={label} market={config?.market} options={config?.options} stockNames={config?.stockNames} requireSelection={config?.requireSelection}
      useBalanceStockIndex={config?.useBalanceStockIndex} disabled={config?.disabled} onSelect={select} onClose={close} trigger={trigger} />
  </Context.Provider>;
}

export function StockSearchTrigger({ variant = "header", showLock = true }: { variant?: "header" | "menu" | "board"; showLock?: boolean }) {
  const inMenu = variant !== "header";
  const board = variant === "board";
  const pathname = usePathname();
  const isCurrent = inMenu && pathname === "/analyze";
  const { openSearch, label, open, hasPageSearch, guideTrigger, locked } = useStockSearchModal();
  const defaultLabel = useTranslations("search")("title");
  const nav = useTranslations("nav");
  const menuLabel = nav(board ? "board.search" : "analyzeStocks");
  const lockedLabel = nav("paidRequired");
  const text = inMenu && label === defaultLabel ? menuLabel : label;
  const className = inMenu
    ? `navigation-menu-link flex w-full items-center gap-2.5 text-left leading-6 ${board ? "min-h-[54px] px-3.5 py-2" : "min-h-11 px-2.5 py-1.5"}`
    : "service-button navigation-action navigation-stock-search relative";
  const content = <>
    {!inMenu && guideTrigger && <ArrowRight size={22} strokeWidth={2.5} aria-hidden="true"
      className="navigation-search-guide pointer-events-none absolute right-full top-1/2 mr-1 -translate-y-1/2 text-[var(--newsletter-teal,currentColor)]" />}
    {inMenu
      ? <span className="navigation-menu-icon grid size-7 shrink-0 place-items-center rounded-md">{locked ? <LockKeyhole size={17} strokeWidth={1.8} aria-hidden="true" /> : <Search size={17} strokeWidth={1.8} aria-hidden="true" />}</span>
      : locked && showLock ? <LockKeyhole size={17} aria-hidden="true" /> : <Search size={17} aria-hidden="true" />}
    {inMenu && <span className="min-w-0 flex-1">{text}</span>}
    {isCurrent && <Check size={16} aria-hidden="true" className="shrink-0" />}
  </>;
  if (!locked && !hasPageSearch) return <Link data-page-search-trigger aria-label={text} aria-current={isCurrent ? "page" : undefined} href="/analyze?search=1" className={className}>
    {content}
  </Link>;
  return <button type="button" data-page-search-trigger data-page-input-trigger aria-label={locked ? `${text} · ${lockedLabel}` : text}
    aria-current={isCurrent ? "page" : undefined} aria-haspopup="dialog" aria-controls="stock-search-modal" aria-expanded={open}
    onClick={openSearch} className={className}>
    {content}
  </button>;
}
