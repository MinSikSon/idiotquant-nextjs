"use client";

import { useCallback, useState } from "react";
import Image from "next/image";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useClientQuery } from "@/lib/utils/clientQuery";
import { useViewAsUser } from "@/lib/viewAsUser";
import { StockLogoRegistration } from "@/components/stockLogoRegistration";

export function StockLogo({ ticker, name, isUs, decorative = false }: { ticker: string; name: string; isUs: boolean; decorative?: boolean }) {
  const t = useTranslations("admin.logo");
  const [failed, setFailed] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [version, setVersion] = useState(0);
  const { data: session } = useSession();
  const viewAsUser = useViewAsUser();
  const canRegister = !decorative && (session?.user as { role?: string } | undefined)?.role === "admin" && !viewAsUser;
  const src = isUs
    ? `https://img.logo.dev/ticker/${ticker}?token=${process.env.NEXT_PUBLIC_CLEARBIT_API_KEY}&size=200`
    : `${process.env.NEXT_PUBLIC_KR_LOGO_API}/${ticker}`;

  const loadStatus = useCallback(async (signal: AbortSignal) => {
    const response = await fetch(`/api/admin/stock-logo?ticker=${encodeURIComponent(ticker)}`, { signal });
    return response.ok && (await response.json()).missing === true;
  }, [ticker]);
  const { result } = useClientQuery(canRegister && !isUs ? loadStatus : null);
  const [registeredStatus, setRegisteredStatus] = useState<typeof result>();
  const missing = result?.data === true && registeredStatus !== result;

  const logo = failed ? (name.trim() || ticker || "?").charAt(0).toUpperCase() : (
    <Image src={version ? `${src}?v=${version}` : src} alt="" fill unoptimized className="object-contain" onError={() => setFailed(true)} />
  );
  const className = "relative grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-lg text-sm font-bold text-neutral-600 sm:h-9 sm:w-9" + (failed ? " bg-neutral-100 dark:bg-neutral-800 dark:text-neutral-300" : "");

  return (
    <>
      {canRegister && missing ? (
        <button type="button" className={className + " ring-2 ring-violet-300"} aria-label={t("title", { name })} title={t("buttonTitle")}
          onClick={() => setRegistering(true)}>
          {logo}<span aria-hidden className="absolute bottom-0 right-0 rounded-tl bg-violet-600 px-0.5 text-[10px] leading-3 text-white">+</span>
        </button>
      ) : <span className={className}>{logo}</span>}
      {registering && canRegister && <StockLogoRegistration ticker={ticker} name={name} onClose={() => setRegistering(false)}
        onSaved={() => { setRegistering(false); setRegisteredStatus(result); setVersion(Date.now()); setFailed(false); }} />}
    </>
  );
}
