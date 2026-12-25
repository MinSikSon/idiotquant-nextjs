"use client";

import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronDown, RefreshCw } from "lucide-react";
import styles from "./dashboard.module.css";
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
  rebuild?: Rebuild | null;
}

interface Rebuild {
  stage: "collecting" | "resting" | "checking" | "published";
  done: number;
  total: number;
  updatedAt: number | null;
  earliestEnd: number | null;
}

async function loadUsage(signal: AbortSignal): Promise<Usage> {
  const response = await fetch("/api/proxy/admin/opendart/usage", { cache: "no-store", signal });
  const body = await response.json();
  if (!response.ok || !body.success) throw new Error(body.error ?? "");
  return body.data;
}

interface MeterProps {
  label: string;
  value: number;
  max: number;
  left: ReactNode;
  right: string;
}

function Meter({ label, value, max, left, right }: MeterProps) {
  return <>
    <div className={styles.metrics}><span>{left}</span><span>{right}</span></div>
    {max > 0 && <progress aria-label={label} value={value} max={max} />}
  </>;
}

export default function OpenDartUsage() {
  const t = useTranslations("admin.openDart");
  const locale = useLocale();
  const time = (value: number) => new Date(value).toLocaleString(locale, { timeZone: "Asia/Seoul" });
  const shortTime = (value: number) => new Date(value).toLocaleString(locale, {
    timeZone: "Asia/Seoul", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false,
  });
  const bold = (content: ReactNode) => <strong>{content}</strong>;
  const failedMessage = t("failed");
  const { result, retry } = useClientQuery(loadUsage);
  const data = result?.data;
  const loading = !result;
  const error = result && "error" in result
    ? result.error instanceof Error ? result.error.message || failedMessage : failedMessage
    : null;

  const rebuild = data?.rebuild;

  return (
    <section aria-label={t("title")} className={styles.panel}>
      <div className={styles.row}>
        <div>
          <h2>{t("title")}</h2>
          {data && <p>{t("keyStatus", {
            status: data.apiKeyConfigured ? t("registered") : t("unregistered"),
            time: new Date(data.checkedAt).toLocaleTimeString(locale, { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hour12: false }),
          })}</p>}
        </div>
        <button type="button" onClick={retry} disabled={loading} className="service-button-quiet">
          <RefreshCw size={15} aria-hidden="true" />
          {loading ? t("loading") : t("refresh")}
        </button>
      </div>
      {error && <p role="alert" className={styles.body}>{error}</p>}
      {data && <>
        <div className={styles.body}>
          <Meter
            label={t("title")}
            value={data.used}
            max={data.limit}
            left={t.rich("remaining", { count: data.remaining.toLocaleString(locale), number: bold })}
            right={t("limit", { count: data.limit.toLocaleString(locale) })}
          />
          <p>{t("today", { count: data.today.toLocaleString(locale) })}</p>
        </div>
        <details>
          <summary>{t("hourly")}<ChevronDown size={17} aria-hidden="true" /></summary>
          <div className={styles.body}>
            {data.hourly.length ? <div className="max-h-60 overflow-auto">
              <table className="w-full text-left">
                <thead><tr><th className="py-2 font-normal">{t("hourStart")}</th><th className="py-2 text-right font-normal">{t("callCount")}</th></tr></thead>
                <tbody>
                  {data.hourly.map(row => (
                    <tr key={row.start} className="border-t border-neutral-100 dark:border-border-subtle-dark">
                      <td className="py-2">{time(row.start)}</td>
                      <td className="py-2 text-right tabular-nums">{row.calls.toLocaleString(locale)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div> : <p>{t("none")}</p>}
          </div>
        </details>
        <details>
          <summary>{t("criteria")}<ChevronDown size={17} aria-hidden="true" /></summary>
          <div className={styles.body}>
            <p>{t("note1")}</p>
            <p className="mt-1">{t("note2", { time: time(data.windowStart) })}</p>
          </div>
        </details>
        {rebuild && <div className={styles.part}>
          <h3>{t("rebuild.title")}</h3>
          <Meter
            label={t("rebuild.title")}
            value={rebuild.done}
            max={rebuild.total}
            left={t.rich("rebuild.done", {
              done: rebuild.done.toLocaleString(locale), total: rebuild.total.toLocaleString(locale), number: bold,
            })}
            right={(rebuild.done / rebuild.total).toLocaleString(locale, { style: "percent" })}
          />
          <p>{t(`rebuild.${rebuild.stage}`)}</p>
          {rebuild.updatedAt && <p>{t("rebuild.updated", { time: shortTime(rebuild.updatedAt) })}</p>}
          {rebuild.earliestEnd && <p>{t("rebuild.earliestEnd", { time: shortTime(rebuild.earliestEnd) })}</p>}
        </div>}
      </>}
    </section>
  );
}
