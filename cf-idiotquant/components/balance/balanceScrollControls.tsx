"use client";

import { useCallback, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMobilePageHeader } from "@/components/mobile-page-header";
import { NavigationPopover } from "@/components/navigation-popover";
import { CONTROL_FOCUS_CLS } from "@/lib/ui-controls";

export function BalanceScrollControls({ label, children, className = "flex flex-col gap-3" }: { label: string; children: ReactNode; className?: string }) {
  const t = useTranslations("balance");
  const slots = useMobilePageHeader();
  const [scrolled, setScrolled] = useState(false);

  const observeAnchor = useCallback((element: HTMLDivElement | null) => {
    if (!element) return;
    const header = document.querySelector<HTMLElement>("[data-navigation-header]");
    if (!header) return;
    const mobile = window.matchMedia("(max-width: 767px)");
    const update = () => setScrolled(mobile.matches && element.getBoundingClientRect().bottom <= header.getBoundingClientRect().bottom);
    const observer = new ResizeObserver(update);
    observer.observe(element);
    observer.observe(header);
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return <>
    <div ref={observeAnchor} data-balance-controls className={className}>{children}</div>
    {scrolled && slots?.infoTarget && createPortal(
      <NavigationPopover label={t("countryAccountSelect")} trigger={
        <button type="button" aria-label={t("countryAccountSelectWith", { label })} title={label}
          className={`flex min-h-11 w-full min-w-0 items-center gap-1 rounded px-1 text-left text-sm font-semibold text-neutral-900 dark:text-neutral-100 ${CONTROL_FOCUS_CLS}`}>
          <span className="min-w-0 flex-1 truncate">{label}</span>
          <ChevronDown size={14} className="shrink-0" aria-hidden="true" />
        </button>
      }>
        <div className="flex flex-col gap-3">{children}</div>
      </NavigationPopover>, slots.infoTarget
    )}
  </>;
}
