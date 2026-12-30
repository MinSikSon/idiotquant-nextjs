"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronDown } from "lucide-react";
import { Area, Bar, BarChart, CartesianGrid, Cell, ComposedChart, LabelList, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Locale } from "@/i18n/locales";
import {
  assetChange, assetPoints, axisDates, combineMarkets, coversRange, getAssetAccounts, getAssetHistory, getCurrentAssetSnapshot, marketToday, stepAssetBackfill, withCurrent,
  type AssetAccount, type AssetMarket, type AssetMode, type AssetPoint, type AssetRecord, type AssetSnapshot,
} from "@/lib/features/capital/assetHistory";
import { cn } from "@/lib/utils";
import { useRoundedWon } from "./money";
import styles from "./portfolio.module.css";

const MODES: AssetMode[] = ["day", "month", "all"];
const MARKETS: AssetMarket[] = ["KR", "US"];
const signedRate = (rate: number) => `${rate > 0 ? "+" : ""}${rate.toFixed(1)}%`;
const axisStyle = { stroke: "var(--service-muted)", fontSize: 12, tickLine: false, axisLine: false } as const;
type Filling = { account: string; country: AssetMarket; percent: number };

export default function AssetHistoryCard({ country, account, total, mobile, members }: {
  country: AssetMarket; account: string; total: number | null; mobile: boolean;
  members?: { key: string | number; value?: { nickname?: string } }[];
}) {
  const t = useTranslations("portfolio.history");
  const locale = useLocale() as Locale;
  const won = useRoundedWon();
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [combined, setCombined] = useState(false);
  const [mode, setMode] = useState<AssetMode>("day");
  const [histories, setHistories] = useState<Partial<Record<AssetMarket, AssetRecord[]>>>({});
  const [current, setCurrent] = useState<AssetSnapshot | null>(null);
  const [accounts, setAccounts] = useState<AssetAccount[]>([]);
  const [failed, setFailed] = useState(false);
  const [filling, setFilling] = useState<Filling | null>(null);
  const [fillError, setFillError] = useState("");
  const lifetime = useRef<AbortController | null>(null);

  const load = useCallback((market: AssetMarket, signal: AbortSignal) => getAssetHistory(market, account, signal).then(history => {
    if (signal.aborted) return;
    setFailed(!history);
    if (history) setHistories(current => ({ ...current, [market]: history.rows }));
  }), [account]);

  const loadDetails = useCallback((signal: AbortSignal) => Promise.all([
    ...MARKETS.map(market => load(market, signal)),
    getAssetAccounts(signal).then(list => { if (list && !signal.aborted) setAccounts(list); }),
  ]), [load]);

  useEffect(() => {
    if (!account) return;
    const controller = new AbortController();
    lifetime.current = controller;
    void load(country, controller.signal);
    return () => controller.abort();
  }, [account, country, load]);

  useEffect(() => {
    if (!account || !open || !combined) return;
    const controller = new AbortController();
    void getCurrentAssetSnapshot(account, controller.signal).then(snapshot => {
      if (!controller.signal.aborted) setCurrent(snapshot);
    });
    return () => controller.abort();
  }, [account, open, combined]);

  function toggle() {
    setOpen(!open);
    if (!open) setCurrent(null);
    if (!open && lifetime.current && !filling) void loadDetails(lifetime.current.signal);
  }

  function selectScope(value: boolean) {
    if (value !== combined) setCurrent(null);
    setCombined(value);
  }

  async function fillPast() {
    const signal = lifetime.current?.signal;
    if (!signal || filling) return;
    setFillError("");
    for (const target of accounts.filter(item => !item.filled)) {
      try {
        setFilling({ ...target, percent: 0 });
        for (let done = false; !done;) {
          const step = await stepAssetBackfill(target.country, target.account, signal);
          if (signal.aborted) return;
          done = step.done;
          setFilling({ ...target, percent: step.progress });
        }
      } catch (error) {
        if (signal.aborted) return;
        setFillError(error instanceof Error ? error.message : t("loadError"));
      }
      await loadDetails(signal);
      if (signal.aborted) return;
    }
    setFilling(null);
  }

  const own = histories[country];
  const records = own && withCurrent(own, marketToday(country), total);
  const shown = combined ? combineMarkets(histories.KR ?? [], histories.US ?? [], current) : records;
  const points = shown ? assetPoints(shown, mode, mobile ? 6 : 12) : [];
  const change = assetChange(points);
  const hasEstimate = points.some(point => point.estimated);
  const compact = (value: number) => locale === "ko" && value >= 10_000 && value < 100_000_000
    ? `${Math.round(value / 10_000).toLocaleString("ko-KR")}만`
    : new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 2 }).format(value);
  const dateText = (date: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(Date.parse(date));
  const monthText = (date: string) => dateText(date, { month: "short" });
  const dayText = (date: string) => dateText(date, { month: "short", day: "numeric" });
  const sinceText = (date: string) => mode === "all" ? dateText(date, { year: "numeric", month: "short" }) : dayText(date);
  const ticks = axisDates(points, mode);
  const tickText = ticks[0] === points[0]?.date ? sinceText : mode === "all" ? (date: string) => date.slice(0, 4) : monthText;
  const rangeText = mode === "month" ? t("rangeMonth", { count: points.length })
    : coversRange(points, mode) ? t(mode === "all" ? "rangeAll" : "rangeDay") : points[0] && t("rangeSince", { date: sinceText(points[0].date) });
  const accountIds = [...new Set(accounts.map(item => item.account))];
  const accountName = (id: string) => members?.find(member => String(member.key) === id)?.value?.nickname?.trim() || `ID ${id}`;
  const recordText = (id: string, market: AssetMarket) => {
    if (filling?.account === id && filling.country === market) return t("fillingCell", { percent: filling.percent });
    const item = accounts.find(entry => entry.account === id && entry.country === market);
    return item?.since ? t("rangeSince", { date: dateText(item.since, { year: "numeric", month: "short" }) }) : t(item ? "noRecord" : "noAccount");
  };

  const tooltip = <Tooltip
    cursor={mode !== "month" ? { stroke: "var(--service-muted)", strokeDasharray: "3 3" } : { fill: "var(--service-soft)" }}
    content={({ active, payload }) => {
      const point: AssetPoint | undefined = payload?.[0]?.payload;
      if (!active || !point) return null;
      return <div className={styles.historyTip}>
        <span>{dateText(point.date, { year: "numeric", month: "short", day: "numeric" })}{point.estimated && ` · ${t("estimated")}`}</span>
        <b>{won(point.total)}</b>
        {point.parts && MARKETS.map(market => <span key={market}>{t(market)} {won(point.parts![market])}</span>)}
        {point.change !== null && <span>{t(mode === "month" ? "fromPreviousMonth" : "fromPreviousDay", { rate: signedRate(point.change) })}</span>}
      </div>;
    }}
  />;

  return (
    <section className={styles.card} data-asset-history>
      <div className={styles.groupHead}>
        <button type="button" className={styles.groupName} aria-expanded={open} aria-controls={panelId} onClick={toggle}>
          <b>{t("title")}</b>
          <small>
            {change ? <>{rangeText} <span className={change.amount >= 0 ? styles.up : styles.down}>
              {change.amount > 0 && "+"}{won(change.amount)}{change.rate !== null && ` · ${signedRate(change.rate)}`}
            </span></> : t(failed ? "loadError" : records ? "collecting" : "loading")}
          </small>
          <ChevronDown size={14} aria-hidden="true" className={styles.chevron} />
        </button>
      </div>
      {open && <div id={panelId}>
        <div className={cn(styles.toolbar, styles.historyScope)}>
          <div className={styles.underline} role="group" aria-label={t("scope")}>
            {[false, true].map(value => <button key={String(value)} type="button" aria-pressed={combined === value} onClick={() => selectScope(value)}>{t(value ? "both" : country)}</button>)}
          </div>
          <small className={styles.historyBasis}>{t(country === "US" && !combined ? "basisUs" : "basis")}</small>
        </div>
        <div className={styles.toolbar}>
          <div className={styles.underline} role="group" aria-label={t("unit")}>
            {MODES.map(value => <button key={value} type="button" aria-pressed={mode === value} onClick={() => setMode(value)}>{t(value)}</button>)}
          </div>
        </div>
        {points.length > 1 ? <div className={styles.historyChart}>
          <ResponsiveContainer width="100%" height="100%">
            {mode !== "month" ? (
              <ComposedChart data={points} margin={{ top: 10, right: 34, bottom: 0, left: 4 }}>
                <CartesianGrid vertical={false} stroke="var(--portfolio-hair)" />
                <XAxis dataKey="date" {...axisStyle} ticks={ticks} tickFormatter={tickText} />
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
        </div> : <p className={styles.empty}>{t(failed ? "loadError" : combined ? "needBoth" : "collectingNote")}</p>}
        {hasEstimate && <p className={styles.hint}>{t("estimateNote")}</p>}
        {accountIds.length > 0 && <table className={styles.historyAccounts}>
          <thead><tr><th scope="col">{t("accounts")}</th>{MARKETS.map(market => <th key={market} scope="col">{t(market)}</th>)}</tr></thead>
          <tbody>{accountIds.map(id => <tr key={id}>
            <th scope="row">{accountName(id)}{id === account && <small>{t("viewing")}</small>}</th>
            {MARKETS.map(market => <td key={market}>{recordText(id, market)}</td>)}
          </tr>)}</tbody>
        </table>}
        {(filling || accounts.some(item => !item.filled)) && <div className={cn(styles.field, styles.historyFill)}>
          <span role="status">{fillError || t(filling ? "keepOpen" : "fillNote")}</span>
          <button type="button" disabled={!!filling} onClick={fillPast}>{t(fillError ? "fillAgain" : "fill")}</button>
        </div>}
      </div>}
    </section>
  );
}
