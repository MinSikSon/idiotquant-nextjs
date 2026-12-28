"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronDown } from "lucide-react";
import { Area, Bar, BarChart, CartesianGrid, Cell, ComposedChart, LabelList, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Locale } from "@/i18n/locales";
import {
  assetChange, assetPoints, axisDates, coversThreeMonths, getAssetHistory, marketToday, stepAssetBackfill, withCurrent,
  type AssetMarket, type AssetMode, type AssetPoint, type AssetRecord,
} from "@/lib/features/capital/assetHistory";
import { cn } from "@/lib/utils";
import { useRoundedWon } from "./money";
import styles from "./portfolio.module.css";

const MODES: AssetMode[] = ["day", "month"];
const signedRate = (rate: number) => `${rate > 0 ? "+" : ""}${rate.toFixed(1)}%`;
const axisStyle = { stroke: "var(--service-muted)", fontSize: 12, tickLine: false, axisLine: false } as const;

export default function AssetHistoryCard({ country, account, total, mobile }: {
  country: AssetMarket; account: string; total: number | null; mobile: boolean;
}) {
  const t = useTranslations("portfolio.history");
  const locale = useLocale() as Locale;
  const won = useRoundedWon();
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<AssetMode>("day");
  const [records, setRecords] = useState<AssetRecord[] | null>(null);
  const [filled, setFilled] = useState(false);
  const [failed, setFailed] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [fillError, setFillError] = useState("");
  const lifetime = useRef<AbortController | null>(null);

  const load = useCallback((signal: AbortSignal) => getAssetHistory(country, account, signal).then(history => {
    if (signal.aborted) return;
    setFailed(!history);
    if (!history) return;
    setRecords(history.rows);
    setFilled(history.filled === true);
  }), [country, account]);

  useEffect(() => {
    if (!account) return;
    const controller = new AbortController();
    lifetime.current = controller;
    void load(controller.signal);
    return () => controller.abort();
  }, [account, load]);

  async function fillPast() {
    const signal = lifetime.current?.signal;
    if (!signal || progress !== null) return;
    setFillError("");
    setProgress(0);
    try {
      for (let done = false; !done && !signal.aborted;) {
        const step = await stepAssetBackfill(country, account, signal);
        done = step.done;
        if (!signal.aborted) setProgress(step.progress);
      }
      if (!signal.aborted) await load(signal);
    } catch (error) {
      if (!signal.aborted) setFillError(error instanceof Error ? error.message : t("loadError"));
    }
    if (!signal.aborted) setProgress(null);
  }

  const points = records ? assetPoints(withCurrent(records, marketToday(country), total), mode, mobile ? 6 : 12) : [];
  const change = assetChange(points);
  const hasEstimate = points.some(point => point.estimated);
  const compact = (value: number) => locale === "ko" && value >= 10_000 && value < 100_000_000
    ? `${Math.round(value / 10_000).toLocaleString("ko-KR")}만`
    : new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 2 }).format(value);
  const dateText = (date: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(Date.parse(date));
  const monthText = (date: string) => dateText(date, { month: "short" });
  const dayText = (date: string) => dateText(date, { month: "short", day: "numeric" });
  const ticks = axisDates(points);

  const tooltip = <Tooltip
    cursor={mode === "day" ? { stroke: "var(--service-muted)", strokeDasharray: "3 3" } : { fill: "var(--service-soft)" }}
    content={({ active, payload }) => {
      const point: AssetPoint | undefined = payload?.[0]?.payload;
      if (!active || !point) return null;
      return <div className={styles.historyTip}>
        <span>{dateText(point.date, { year: "numeric", month: "short", day: "numeric" })}{point.estimated && ` · ${t("estimated")}`}</span>
        <b>{won(point.total)}</b>
        {point.change !== null && <span>{t(mode === "day" ? "fromPreviousDay" : "fromPreviousMonth", { rate: signedRate(point.change) })}</span>}
      </div>;
    }}
  />;

  return (
    <section className={styles.card} data-asset-history>
      <div className={styles.groupHead}>
        <button type="button" className={styles.groupName} aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(value => !value)}>
          <b>{t("title")}</b>
          <small>
            {change ? <>{mode === "month" ? t("rangeMonth", { count: points.length }) : coversThreeMonths(points) ? t("rangeDay") : t("rangeSince", { date: dayText(points[0].date) })} <span className={change.amount >= 0 ? styles.up : styles.down}>
              {change.amount > 0 && "+"}{won(change.amount)}{change.rate !== null && ` · ${signedRate(change.rate)}`}
            </span></> : t(failed ? "loadError" : records ? "collecting" : "loading")}
          </small>
          <ChevronDown size={14} aria-hidden="true" className={styles.chevron} />
        </button>
      </div>
      {open && <div id={panelId}>
        <div className={styles.toolbar}>
          <div className={styles.underline} role="group" aria-label={t("unit")}>
            {MODES.map(value => <button key={value} type="button" aria-pressed={mode === value} onClick={() => setMode(value)}>{t(value)}</button>)}
          </div>
          <small className={styles.historyBasis}>{t(country === "US" ? "basisUs" : "basis")}</small>
        </div>
        {points.length > 1 ? <div className={styles.historyChart}>
          <ResponsiveContainer width="100%" height="100%">
            {mode === "day" ? (
              <ComposedChart data={points} margin={{ top: 10, right: 34, bottom: 0, left: 4 }}>
                <CartesianGrid vertical={false} stroke="var(--portfolio-hair)" />
                <XAxis dataKey="date" {...axisStyle} ticks={ticks} tickFormatter={ticks[0] === points[0]?.date ? dayText : monthText} />
                <YAxis {...axisStyle} width={62} domain={["auto", "auto"]} tickCount={4} tickFormatter={compact} />
                {tooltip}
                <Area dataKey="total" stroke="none" fill="var(--service-action)" fillOpacity={.14} activeDot={false} isAnimationActive={false} />
                <Line dataKey="estimatedLine" stroke="var(--service-muted)" strokeWidth={2} strokeDasharray="4 4" dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
                <Line dataKey="recordedLine" stroke="var(--service-ink)" strokeWidth={2} dot={false} activeDot={{ r: 5, fill: "var(--service-action)", stroke: "var(--service-ink)" }} isAnimationActive={false} />
              </ComposedChart>
            ) : (
              <BarChart data={points} margin={{ top: 38, right: 8, bottom: 0, left: 8 }}>
                <XAxis dataKey="date" {...axisStyle} interval={0} tickFormatter={monthText} />
                <YAxis hide domain={[0, "auto"]} />
                {tooltip}
                <Bar dataKey="total" maxBarSize={44} radius={[3, 3, 0, 0]} isAnimationActive={false}>
                  {points.map((point, i) => <Cell key={point.date} stroke="var(--service-ink)" strokeDasharray={point.estimated ? "3 3" : undefined}
                    fill={point.estimated ? "var(--service-panel)" : i === points.length - 1 ? "var(--service-action)" : "var(--service-soft)"} />)}
                  <LabelList dataKey="total" content={({ x, y, width, index }) => {
                    const point = points[Number(index)];
                    if (!point) return null;
                    const center = Number(x) + Number(width) / 2;
                    return <g textAnchor="middle" fontSize={mobile ? 11 : 12}>
                      <text x={center} y={Number(y) - (point.change === null ? 7 : 22)} fontWeight={700} fill="var(--service-ink)">{compact(point.total)}</text>
                      {point.change !== null && <text x={center} y={Number(y) - 7} fill={`var(--portfolio-${point.change >= 0 ? "up" : "down"})`}>{signedRate(point.change)}</text>}
                    </g>;
                  }} />
                </Bar>
              </BarChart>
            )}
          </ResponsiveContainer>
        </div> : <p className={styles.empty}>{t(failed ? "loadError" : "collectingNote")}</p>}
        {hasEstimate && <p className={styles.hint}>{t("estimateNote")}</p>}
        {records && !filled && <div className={cn(styles.field, styles.historyFill)}>
          <span role="status">{fillError || (progress === null ? t("fillNote") : t("filling", { percent: progress }))}</span>
          <button type="button" disabled={progress !== null} onClick={fillPast}>{t(fillError ? "fillAgain" : "fill")}</button>
        </div>}
      </div>}
    </section>
  );
}
