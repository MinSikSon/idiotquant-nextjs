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

type Market = NonNullable<Review["country"]>;
type AdminReview = Review & {
  registrations: { user_id: string; country: Market }[];
};

const reviewTime = (locale: string) => new Intl.DateTimeFormat(locale === "ko" ? "ko-KR" : locale, {
  timeZone: "Asia/Seoul", year: "numeric", month: "numeric", day: "numeric",
  hour: "2-digit", minute: "2-digit", hour12: false,
});

function reviewKey(review: Review) {
  return `${review.owner}:${review.created_at}`;
}

export default function TradingOrderReviewBanner({ country, account, adminView }:
  | { country?: Market; account?: string; adminView?: false }
  | { country: Market; account: string; adminView: boolean }
) {
  const t = useTranslations("balanceTrading.review");
  const locale = useLocale();
  const filters = new URLSearchParams();
  if (country) filters.set("country", country);
  if (account) filters.set("account", account);
  const path = adminView
    ? "/admin/trading/order-reviews"
    : `/trading/order-reviews?${filters}`;
  const [reviews, setReviews] = useState<Review[]>([]);
  const [checkedReview, setCheckedReview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");
  const [refresh, setRefresh] = useState(0);

  const load = useCallback(async (signal: AbortSignal) => {
    const result = await apiRequest(path, { signal });
    if (signal.aborted) return;
    if (result.success === true && Array.isArray(result.data)) {
      // The registration market identifies the selected account. The order can be from the other market.
      const selected: Review[] = adminView ? (result.data as AdminReview[]).filter(review =>
        review.registrations.some(registration =>
          registration.user_id === account && registration.country === country)
      ) : result.data;
      setReviews(selected);
      setCheckedReview(key => selected.some(review => reviewKey(review) === key && review.can_resume) ? key : null);
      setLoadError("");
    } else if (adminView) {
      setReviews([]);
      setCheckedReview(null);
      setLoadError(result.error || t("loadError"));
    }
  }, [account, adminView, country, path, t]);
  usePolling(saving ? null : load, 60_000, "focus", true, refresh);

  async function confirm(review: Review) {
    const key = reviewKey(review);
    if (saving || !review.can_resume || checkedReview !== key) return;
    setError("");
    setNotice("");
    setSaving(true);
    const { owner, created_at } = review;
    const body = adminView ? { owner, created_at, confirmed: true } : { owner, confirmed: true };
    const result = await apiRequest(path, { method: "POST", body });
    setCheckedReview(null);
    if (result.success === true && result.data?.released === true) {
      setReviews(current => current.filter(row => reviewKey(row) !== key));
      setNotice(t("released"));
    } else {
      setReviews([]);
      setError(result.error || t("releaseError"));
    }
    setSaving(false);
    setRefresh(current => current + 1);
  }

  if (reviews.length === 0 && !error && !loadError && !notice) return null;

  return (
    <section aria-label={t("title")} className="rounded-lg border border-[var(--service-accent-ink)] bg-[var(--service-accent)] p-4 text-[var(--service-ink)]">
      {reviews.length > 0 && <>
        <div role="status">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <AlertTriangle size={18} className="text-[var(--service-accent-ink)]" aria-hidden="true" />
            {t("title")}
          </h2>
          <p className="mt-1 text-sm">{t("body")}</p>
        </div>
        <ul className="mt-3 divide-y divide-[var(--service-line)] border-t border-[var(--service-line)]">
          {reviews.map(review => {
            const key = reviewKey(review);
            const details = [
              review.country === "KR" ? t("korea") : review.country === "US" ? t("usa") : null,
              review.ticker,
              review.side === "buy" ? t("buy") : review.side === "sell" ? t("sell") : null,
              review.quantity === null ? null : t("shares", { qty: review.quantity.toLocaleString(locale === "ko" ? "ko-KR" : locale) }),
            ].filter(Boolean).join(" · ");
            return (
              <li key={key} className="flex flex-wrap items-center justify-between gap-2 py-3 last:pb-0">
                <div className="min-w-0">
                  <p className="break-words text-sm font-semibold">{details || t("noDetails")}</p>
                  <p className="text-sm tabular-nums">
                    {review.account_label} · <time dateTime={new Date(review.created_at).toISOString()}>{t("kstTime", { time: reviewTime(locale).format(review.created_at) })}</time>
                  </p>
                </div>
                {review.can_resume ? <div className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 sm:w-auto">
                  <label className="flex min-h-11 items-center gap-2 text-sm">
                    <input type="checkbox" className="accent-[var(--service-accent-ink)]" checked={checkedReview === key} disabled={saving}
                      onChange={event => setCheckedReview(event.target.checked ? key : null)} />
                    {t("checked")}
                  </label>
                  <button type="button" onClick={() => void confirm(review)} disabled={saving || checkedReview !== key}
                    className="service-button min-h-11 w-full rounded-lg border border-[var(--service-edge-border)] bg-[var(--service-accent-ink)] px-3 text-sm font-semibold text-[var(--service-canvas)] disabled:bg-[var(--service-panel)] disabled:text-[var(--service-muted)] disabled:opacity-60 sm:w-auto">
                    {saving && checkedReview === key ? t("resuming") : t("resume")}
                  </button>
                </div> : <p className="text-sm">{t("askAdmin")}</p>}
              </li>
            );
          })}
        </ul>
      </>}
      {loadError && <p role="alert" className="mt-2 text-sm">{loadError}</p>}
      {error && <p role="alert" className="mt-2 text-sm">{error}</p>}
      {notice && <p role="status" className="text-sm">{notice}</p>}
    </section>
  );
}
