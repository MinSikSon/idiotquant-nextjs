"use client";

import { useCallback, useState } from "react";
import { usePolling } from "@/lib/utils/usePolling";
import { AlertTriangle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { apiRequest } from "@/lib/features/apiRequest";

type Review = {
  owner: string;
  created_at: number;
  can_resume: boolean;
  account_label: string;
  country: "KR" | "US" | null;
  ticker: string | null;
  quantity: number | null;
  side: "buy" | "sell" | null;
};

const reviewTime = (locale: string) => new Intl.DateTimeFormat(locale === "ko" ? "ko-KR" : locale, {
  timeZone: "Asia/Seoul", year: "numeric", month: "numeric", day: "numeric",
  hour: "2-digit", minute: "2-digit", hour12: false,
});

export default function TradingOrderReviewBanner({ country, account }: {
  country?: "KR" | "US";
  account?: string;
}) {
  const t = useTranslations("balanceTrading.review");
  const locale = useLocale();
  const filters = new URLSearchParams();
  if (country) filters.set("country", country);
  if (account) filters.set("account", account);
  const path = `/trading/order-reviews?${filters}`;
  const [reviews, setReviews] = useState<Review[]>([]);
  const [checkedOwner, setCheckedOwner] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  const load = useCallback(async (signal: AbortSignal) => {
    const result = await apiRequest(path, { signal });
    if (!signal.aborted && result.success && Array.isArray(result.data)) {
      setReviews(result.data);
      setCheckedOwner(owner => result.data.some((review: Review) => review.owner === owner) ? owner : null);
    }
  }, [path]);
  usePolling(load, 60_000, "focus", true, refresh);

  async function confirm(owner: string) {
    setError("");
    setSaving(true);
    const result = await apiRequest(path, { method: "POST", body: { owner, confirmed: true } });
    if (result.success) {
      setReviews(current => current.filter(review => review.owner !== owner));
      setCheckedOwner(null);
    } else {
      setError(result.error);
    }
    setSaving(false);
    setRefresh(current => current + 1);
  }

  if (reviews.length === 0 && !error) return null;

  return (
    <section aria-label={t("title")} className="rounded-lg border border-amber-400/60 bg-amber-50 p-4 text-amber-950 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100">
      {reviews.length > 0 && <>
        <div role="status">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <AlertTriangle size={18} aria-hidden="true" />
            {t("title")}
          </h2>
          <p className="mt-1 text-sm">{t("body")}</p>
        </div>
        <ul className="mt-3 divide-y divide-amber-400/40 dark:divide-amber-700">
          {reviews.map(review => {
            const details = [
              review.country === "KR" ? t("korea") : review.country === "US" ? t("usa") : null,
              review.ticker,
              review.side === "buy" ? t("buy") : review.side === "sell" ? t("sell") : null,
              review.quantity === null ? null : t("shares", { qty: review.quantity.toLocaleString(locale === "ko" ? "ko-KR" : locale) }),
            ].filter(Boolean).join(" · ");
            return (
              <li key={review.owner} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div className="min-w-0">
                  <p className="break-words text-sm font-semibold">{details || t("noDetails")}</p>
                  <p className="text-sm tabular-nums">
                    {review.account_label} · <time dateTime={new Date(review.created_at).toISOString()}>{t("kstTime", { time: reviewTime(locale).format(review.created_at) })}</time>
                  </p>
                </div>
                {review.can_resume ? <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <label className="flex min-h-11 items-center gap-2 text-sm">
                    <input type="checkbox" checked={checkedOwner === review.owner} disabled={saving}
                      onChange={event => setCheckedOwner(event.target.checked ? review.owner : null)} />
                    {t("checked")}
                  </label>
                  <button type="button" onClick={() => void confirm(review.owner)} disabled={saving || checkedOwner !== review.owner}
                    className="min-h-11 rounded-lg bg-[#F2C45E] px-3 text-sm font-semibold text-[#262117] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60">
                    {saving && checkedOwner === review.owner ? t("resuming") : t("resume")}
                  </button>
                </div> : <p className="text-sm">{t("askAdmin")}</p>}
              </li>
            );
          })}
        </ul>
      </>}
      {error && <p role="alert" className="mt-2 text-sm">{error}</p>}
    </section>
  );
}
