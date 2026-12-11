"use client";

import { useLocale, useTranslations } from "next-intl";
import { useClientQuery } from "@/lib/utils/clientQuery";

interface Usage {
  checkedAt: number;
  apiKeyConfigured: boolean;
  limit: number;
  used: number;
  remaining: number;
  windowStart: number;
  today: number;
  hourly: { start: number; calls: number }[];
}

async function loadUsage(signal: AbortSignal): Promise<Usage> {
  const response = await fetch("/api/proxy/admin/opendart/usage", { cache: "no-store", signal });
  const body = await response.json();
  if (!response.ok || !body.success) throw new Error(body.error ?? "");
  return body.data;
}

export default function OpenDartUsage() {
  const t = useTranslations("admin.openDart");
  const locale = useLocale();
  const time = (value: number) => new Date(value).toLocaleString(locale, { timeZone: "Asia/Seoul" });
  const failedMessage = t("failed");
  const { result, retry } = useClientQuery(loadUsage);
  const data = result?.data;
  const loading = !result;
  const error = result && "error" in result
    ? result.error instanceof Error ? result.error.message || failedMessage : failedMessage
    : null;

  return (
    <section aria-label={t("title")} className="mb-6 rounded-xl border border-neutral-200/70 bg-surface-card p-5 dark:border-surface-dark-border dark:bg-surface-dark">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold">{t("title")}</h2>
        <button type="button" onClick={retry} disabled={loading} className="min-h-11 rounded-lg border border-neutral-200 px-3 text-xs disabled:opacity-50 dark:border-border-subtle-dark">
          {loading ? t("loading") : t("refresh")}
        </button>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-red-500">{error}</p>}
      {data && <>
        <p className="mt-2 text-xs text-neutral-500">{t("keyStatus", { status: data.apiKeyConfigured ? t("registered") : t("unregistered"), time: time(data.checkedAt) })}</p>
        <dl className="my-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[[t("today"), data.today], [t("used"), data.used], [t("limit"), data.limit], [t("remaining"), data.remaining]].map(([label, value]) => (
            <div key={label} className="rounded-lg bg-neutral-50 p-3 dark:bg-surface-dark-card">
              <dt className="text-xs text-neutral-500">{label}</dt>
              <dd className="mt-1 text-xl font-bold tabular-nums">{t("calls", { count: Number(value).toLocaleString(locale) })}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs leading-relaxed text-neutral-500">{t("note1")}</p>
        <p className="mt-1 text-xs leading-relaxed text-neutral-500">{t("note2", { time: time(data.windowStart) })}</p>
        <details className="mt-3 text-xs">
          <summary className="cursor-pointer py-2">{t("hourly")}</summary>
          {data.hourly.length ? <div className="max-h-60 overflow-auto"><table className="w-full text-left"><thead><tr><th className="py-2 font-normal">{t("hourStart")}</th><th className="py-2 text-right font-normal">{t("callCount")}</th></tr></thead><tbody>
            {data.hourly.map(row => <tr key={row.start} className="border-t border-neutral-100 dark:border-border-subtle-dark"><td className="py-2">{time(row.start)}</td><td className="py-2 text-right tabular-nums">{t("calls", { count: row.calls.toLocaleString(locale) })}</td></tr>)}
          </tbody></table></div> : <p className="py-2 text-neutral-500">{t("none")}</p>}
        </details>
      </>}
    </section>
  );
}
