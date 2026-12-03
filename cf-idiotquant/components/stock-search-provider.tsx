"use client";

import { useLocale, useTranslations } from "next-intl";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight, LockKeyhole, Search } from "lucide-react";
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
  const [access, setAccess] = useState({ userId, granted: false });
  if (access.userId !== userId) setAccess({ userId, granted: false });
  const [registered, setRegistered] = useState<{ pathname: string; config: PageSearchConfig } | null>(null);
  const config = registered?.pathname === pathname ? registered.config : undefined;
  const mailingPicker = config?.purpose === "mailing" && pathname === "/newsletter";
  const admin = !!userId && (session?.user as { role?: string } | undefined)?.role === "admin";
  const adminPicker = admin && ((config?.purpose === "ticker-map" && pathname === "/admin/ticker-map") ||
    (config?.purpose === "balance" && pathname === "/balance"));
  const researchGranted = !!userId && access.userId === userId && access.granted;
  const locked = !(mailingPicker || adminPicker || researchGranted);
  useEffect(() => {
    if (!userId) return;
    let controller: AbortController | undefined;
    function checkAccess() {
      controller?.abort();
      const request = new AbortController();
      controller = request;
      void fetch("/api/research-access", { cache: "no-store", signal: request.signal })
        .then(async response => response.ok && (await response.json()).access === "granted")
        .catch(() => false)
        .then(granted => {
          if (!request.signal.aborted && userId) setAccess({ userId, granted });
        });
    }
    checkAccess();
    window.addEventListener("focus", checkAccess);
    return () => {
      controller?.abort();
      window.removeEventListener("focus", checkAccess);
    };
  }, [pathname, userId]);
  const [openFor, setOpenFor] = useState<{ pathname: string; userId: string | undefined }>();
  const open = !locked && openFor?.pathname === pathname && openFor.userId === userId;
  if (openFor && !open) setOpenFor(undefined);
  const trigger = useRef<HTMLElement | null>(null);
  const register = useCallback((value: PageSearchConfig) => {
    const registration = { pathname, config: value };
    setRegistered(registration);
    return () => setRegistered(current => current === registration ? null : current);
  }, [pathname]);
  const openSearch = useCallback(() => {
    if (locked) {
      router.push("/search");
      return;
    }
    trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // 클릭 안에서 렌더링하고 포커스해야 iOS에서도 키보드가 열린다.
    flushSync(() => setOpenFor({ pathname, userId }));
  }, [locked, pathname, router, userId]);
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
  const context = useMemo(() => ({ register, openSearch, label, open, hasPageSearch, guideTrigger, locked, researchGranted }),
    [register, openSearch, label, open, hasPageSearch, guideTrigger, locked, researchGranted]);
  return <Context.Provider value={context}>
    {children}
    <StockSearchModal purpose={config?.purpose ?? "analyze"} disabledMessage={config?.disabledMessage} open={open} label={label} market={config?.market} options={config?.options} stockNames={config?.stockNames} requireSelection={config?.requireSelection}
      disabled={config?.disabled} onSelect={select} onClose={close} trigger={trigger} />
  </Context.Provider>;
}

export function StockSearchTrigger({ inMenu = false, buttonLabel }: { inMenu?: boolean; buttonLabel?: string }) {
  const locale = useLocale();
  const lockedLabel = locale === "en" ? "Paid subscription required" : locale === "ja" ? "有料プランが必要です" : "유료 구독 필요";
  const { openSearch, label, open, hasPageSearch, guideTrigger, locked } = useStockSearchModal();
  const text = buttonLabel ?? label;
  const className = inMenu
    ? "navigation-menu-link flex min-h-11 w-full items-center gap-2.5 px-2.5 py-1.5 text-left leading-6"
    : `service-button navigation-action navigation-stock-search relative${buttonLabel ? " !w-auto px-2" : ""}`;
  const content = <>
    {!inMenu && guideTrigger && <ArrowRight size={22} strokeWidth={2.5} aria-hidden="true"
      className="navigation-search-guide pointer-events-none absolute right-full top-1/2 mr-1 -translate-y-1/2 text-[var(--newsletter-teal,currentColor)]" />}
    {inMenu
      ? <span className="navigation-menu-icon grid size-7 shrink-0 place-items-center rounded-md">{locked ? <LockKeyhole size={17} strokeWidth={1.8} aria-hidden="true" /> : <Search size={17} strokeWidth={1.8} aria-hidden="true" />}</span>
      : locked ? <LockKeyhole size={17} aria-hidden="true" /> : <Search size={17} aria-hidden="true" />}
    {(inMenu || buttonLabel) && <span>{text}</span>}
  </>;
  if (!locked && !hasPageSearch) return <Link data-page-search-trigger aria-label={text} href="/analyze?search=1" className={className}>
    {content}
  </Link>;
  return <button type="button" data-page-search-trigger data-page-input-trigger aria-label={locked ? `${text} · ${lockedLabel}` : text}
    aria-haspopup={locked ? undefined : "dialog"} aria-controls={locked ? undefined : "stock-search-modal"} aria-expanded={locked ? undefined : open}
    onClick={openSearch} className={className}>
    {content}
  </button>;
}
