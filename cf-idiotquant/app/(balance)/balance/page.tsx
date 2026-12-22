"use client";

import { Suspense, useCallback, useSyncExternalStore } from "react";
import { useBalanceLocation, replaceBalanceLocation } from "@/components/balance/useBalanceLocation";
import { useTranslations } from "next-intl";
import { LoadingState } from "@/components/balance/shared";
import { BalanceKrView } from "@/components/balance/balanceKrView";
import { BalanceUsView } from "@/components/balance/balanceUsView";
import { useBalanceTabs } from "@/components/balance/balanceTabs";
import { cn } from "@/lib/utils";

type Country = "kr" | "us";

function CountryToggle({ country, onChange }: { country: Country; onChange: (c: Country) => void }) {
  const t = useTranslations("balance");
  const searchParams = useSearchParams();
  const items: { id: Country; label: string; code: string }[] = [
    { id: "kr", label: t("korea"), code: "KR" },
    { id: "us", label: t("usa"), code: "US" },
  ];
  return (
    <form method="get" data-header-market-switch className="flex shrink-0 items-center gap-0.5 md:gap-1 bg-surface-canvas dark:bg-surface-dark-muted p-1 rounded-[var(--radius-input)]">
      {Array.from(searchParams, ([name, value], index) => name !== "country" && (
        <input key={index} type="hidden" name={name} value={value} />
      ))}
      {items.map(it => (
        <button
          key={it.id}
          type="submit"
          name="country"
          value={it.id}
          aria-pressed={country === it.id}
          onClick={event => {
            event.preventDefault();
            onChange(it.id);
          }}
          className={cn(
            "flex items-center gap-1.5 min-h-11 px-2 md:px-3 py-1.5 rounded-[var(--radius-control)] text-sm font-semibold transition-colors whitespace-nowrap",
            country === it.id
              ? "bg-white dark:bg-surface-dark-canvas text-neutral-950 dark:text-white shadow-none"
              : "text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-300"
          )}
        >
          <span className="text-xs tracking-wide text-neutral-600 dark:text-neutral-400" aria-hidden="true">{it.code}</span>
          {it.label}
        </button>
      ))}
    </form>
  );
}

const mobileQuery = "(max-width: 1023px)";

function subscribeMobile(onChange: () => void) {
  const query = window.matchMedia(mobileQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function BalancePage() {
  const mobile = useSyncExternalStore(
    subscribeMobile, () => window.matchMedia(mobileQuery).matches, () => null,
  );
  const tabs = useBalanceTabs();
  const searchParams = useBalanceLocation();
  const country: Country = searchParams.get("country") === "us" ? "us" : "kr";

  const handleChange = useCallback((next: Country) => {
    const url = new URL(window.location.href);
    const current = url.searchParams.get("country") === "us" ? "us" : "kr";
    if (next === current) return;
    replaceBalanceLocation("country", next);
  }, []);

  if (mobile === null) return <LoadingState />;

  const toggle = <CountryToggle country={country} onChange={handleChange} />;

  return country === "us"
    ? <BalanceUsView tabs={tabs} countryToggle={toggle} compactDesktop mobile={mobile} />
    : <BalanceKrView tabs={tabs} countryToggle={toggle} compactDesktop mobile={mobile} />;
}

export default function Page() {
  return (
    <Suspense fallback={<LoadingState />}>
      <BalancePage />
    </Suspense>
  );
}
