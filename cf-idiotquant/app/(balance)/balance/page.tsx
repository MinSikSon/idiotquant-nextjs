"use client";

import { Suspense, useCallback, useSyncExternalStore } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { LoadingState } from "@/components/balance/shared";
import { BalanceKrView } from "@/components/balance/balanceKrView";
import { BalanceUsView } from "@/components/balance/balanceUsView";
import { useBalanceTabs } from "@/components/balance/balanceTabs";
import { cn } from "@/lib/utils";

type Country = "kr" | "us";

// =========================================================================
// KR / US 전환 토글
// =========================================================================
function CountryToggle({ country, onChange }: { country: Country; onChange: (c: Country) => void }) {
  const t = useTranslations("balance");
  const items: { id: Country; label: string; code: string }[] = [
    { id: "kr", label: t("korea"), code: "KR" },
    { id: "us", label: t("usa"), code: "US" },
  ];
  return (
    <div data-header-market-switch className="flex shrink-0 items-center gap-0.5 md:gap-1 bg-surface-canvas dark:bg-surface-dark-muted p-1 rounded-[var(--radius-input)]">
      {items.map(it => (
        <button
          key={it.id}
          aria-pressed={country === it.id}
          onClick={() => onChange(it.id)}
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
    </div>
  );
}

// =========================================================================
// 통합 페이지 본문
// =========================================================================
const mobileQuery = "(max-width: 1023px)";

function subscribeMobile(onChange: () => void) {
  const query = window.matchMedia(mobileQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function BalancePage() {
  const mobile = useSyncExternalStore(
    subscribeMobile, () => window.matchMedia(mobileQuery).matches, () => false,
  );
  const tabs = useBalanceTabs();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const country: Country = searchParams.get("country") === "us" ? "us" : "kr";

  const handleChange = useCallback((next: Country) => {
    if (next === country) return;
    const params = new URLSearchParams(searchParams.toString());
    params.set("country", next);
    // router.replace 는 라우트 이동이라 RSC 왕복이 끼어들어 전환이 새로고침처럼 보인다.
    // KR/US 뷰 교체는 어차피 이 클라이언트 컴포넌트가 하는 일이라 주소만 갈아끼우면 된다.
    window.history.replaceState(null, "", `${pathname}?${params.toString()}`);
  }, [country, pathname, searchParams]);

  const toggle = <CountryToggle country={country} onChange={handleChange} />;

  return country === "us"
    ? <BalanceUsView tabs={tabs} countryToggle={toggle} compactDesktop mobile={mobile} />
    : <BalanceKrView tabs={tabs} countryToggle={toggle} compactDesktop mobile={mobile} />;
}

// =========================================================================
// 페이지 내보내기
// =========================================================================
export default function Page() {
  return (
    <Suspense fallback={<LoadingState />}>
      <BalancePage />
    </Suspense>
  );
}
