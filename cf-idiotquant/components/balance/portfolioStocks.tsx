"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Activity, Bot, ChevronDown, Play } from "lucide-react";
import type { Locale } from "@/i18n/locales";
import type { KrUsCapitalType, QuantRule, StockGroup } from "@/lib/features/capital/capitalSlice";
import { LIKES_GROUP_ID } from "@/lib/features/capital/capitalSlice";
import { refillWindowOpen } from "@/lib/features/capital/fundingInsights";
import {
  accruedPoints, holdingField, needsAttention, rowBudget, sortPortfolioRows, usesAccruedBudget,
  type PortfolioRow, type PortfolioSort,
} from "@/lib/features/capital/portfolioRows";
import { comparison, failedRules, type RuleKey } from "@/lib/features/capital/tradingResult";
import { numericValue, tradingCursorIndex } from "@/lib/features/capital/tradingSummary";
import type { RebalancingAction, RebalancingPolicy, RebalancingPreview } from "@/lib/features/capital/rebalancing";
import { formatTradingTime } from "@/lib/features/capital/tradingTime";
import { cn } from "@/lib/utils";
import { useClientClock } from "@/lib/utils/clientClock";
import GroupStrategyEditor, { type GroupStrategySettings } from "./groupStrategyEditor";
import { useRoundedWon } from "./money";
import { fmtUsd } from "./shared";
import styles from "./portfolio.module.css";
import themeStyles from "./balanceTheme.module.css";

export type OpenOrder = (stock: any, mode?: "buy" | "sell", quantity?: string) => void;
export type GroupEdit = { id: string; field?: RuleKey };
export type Kpi = { label: string; value: string | null; note?: string; tone?: "up" | "down" };

export const returnTone = (value: number) => value >= 0 ? styles.up : styles.down;

export function PortfolioKpis({ items, label }: { items: Kpi[]; label: string }) {
  return (
    <dl className={cn(styles.card, styles.kpis)} aria-label={label}>
      {items.map(item => (
        <div key={item.label}>
          <dt>{item.label}</dt>
          <dd className={item.tone && styles[item.tone]}>{item.value ?? <span className={styles.skeleton} aria-hidden="true" />}</dd>
          {item.value !== null && item.note && <small>{item.note}</small>}
        </div>
      ))}
    </dl>
  );
}

function CursorMark() {
  const t = useTranslations("balanceStockList");
  return <span role="img" aria-label={t("nextCursor")} title={t("nextCursor")} className={styles.cursorMark}><Play size={12} fill="currentColor" aria-hidden="true" /></span>;
}

function CursorLine({ name, className }: { name: string; className?: string }) {
  const t = useTranslations("balanceStockList");
  return <span className={cn(styles.cursorLine, className)}><Play size={12} fill="currentColor" aria-hidden="true" /> {t("nextCursor")} <b>{name}</b></span>;
}

function resultTime(at?: string) {
  const time = formatTradingTime(at);
  return /^\d{4}-/.test(time) ? time.slice(5, 16) : time;
}

export function GroupSwitch({ group, onToggle }: { group: StockGroup; onToggle?: (id: string, active: boolean) => void }) {
  const t = useTranslations("portfolio");
  const active = group.is_trading_active !== false;
  return (
    <button type="button" role="switch" aria-checked={active} disabled={!onToggle} className={styles.switch}
      aria-label={t("groupTrading", { name: group.name })} onClick={() => onToggle?.(group.id, !active)}>
      <span>{active ? "ON" : "OFF"}</span>
    </button>
  );
}

function useStatusText(country: "KR" | "US", exchangeRate: number) {
  const t = useTranslations("portfolio");
  const activity = useTranslations("balanceActivity");
  const won = useRoundedWon();
  const failureText = (failure: ReturnType<typeof failedRules>[number], compact: boolean) => {
    if (failure.key === "exclude_call_warrants") return activity("warrantFailure");
    const item = comparison(failure, compact);
    const metric = failure.key === "portfolio_weight" ? activity("weight") : item.metric;
    return `${metric} ${item.actual} / ${item.operator}${item.threshold} (${item.gap === "=" ? activity("equal") : item.gap})`;
  };
  const describe = (row: PortfolioRow): { label: string; reason?: string } => {
    const { code } = row.status;
    const result = row.stock?.last_result;
    switch (code) {
      case "pending": {
        const [first, ...rest] = row.pending;
        const side = first.side === "sell" ? activity("sell") : first.side === "buy" ? activity("buy") : "";
        return { label: t("status.pending"), reason: `${t("remaining", { side, count: first.remaining ?? "—" }).trim()}${rest.length ? ` +${rest.length}` : ""}` };
      }
      case "off": return { label: t("status.off"), reason: t("notTraded") };
      case "excluded": return { label: t("status.excluded"), reason: t("notTraded") };
      case "idle": case "rebalancing": return { label: t(`status.${code}`) };
      case "waiting": return { label: activity("waiting") };
      case "collecting": {
        const budget = rowBudget(row, country, exchangeRate);
        return { label: t("status.collecting"), reason: !budget ? undefined : budget.missing > 0 ? t("untilShare", { amount: won(budget.missing) }) : t("shareReady") };
      }
      case "condition_fail": {
        const [first, ...rest] = failedRules(result);
        return { label: activity("result.condition_fail"), reason: first ? `${failureText(first, true)}${rest.length ? ` +${rest.length}` : ""}` : result?.msg };
      }
      case "other": return { label: result?.msg || result?.code || "—" };
      case "bought": case "sold": return { label: activity(`result.${code}`) };
      default: {
        const label = activity(`result.${code}`);
        return { label, reason: result?.msg === label ? undefined : result?.msg };
      }
    }
  };
  return { describe, failureText };
}

export function StockRow({ row, country, exchangeRate, tradingActive, balanceReady, capitalReady, groupName, isCursor = false, onOpenOrder, onMove, onEditRule }: {
  row: PortfolioRow;
  country: "KR" | "US";
  exchangeRate: number;
  tradingActive: boolean | null;
  balanceReady: boolean;
  capitalReady: boolean;
  groupName?: string;
  isCursor?: boolean;
  onOpenOrder: OpenOrder;
  onMove?: (row: PortfolioRow) => void;
  onEditRule?: (edit: GroupEdit) => void;
}) {
  const t = useTranslations("portfolio");
  const holdings = useTranslations("balanceHoldings");
  const activity = useTranslations("balanceActivity");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const won = useRoundedWon();
  const [open, setOpen] = useState(false);
  const { describe, failureText } = useStatusText(country, exchangeRate);
  const isUs = country === "US";
  const amount = (value: number | null) => value === null ? "—" : isUs ? fmtUsd(value) : Math.floor(value).toLocaleString("ko-KR");
  const quantity = row.quantity.toLocaleString(undefined, { maximumFractionDigits: 20 });
  const held = row.quantity > 0;
  const weight = row.weight === null ? null : `${row.weight.toFixed(1)}%`;
  const status = capitalReady ? describe(row) : { label: t("status.unknown") };
  const budget = rowBudget(row, country, exchangeRate);
  const pnl = row.value === null || row.cost === null ? null : row.value - row.cost;
  const result = row.stock?.last_result;
  const resultLabel = result && (row.status.code === result.code ? status.label : activity.has(`result.${result.code}` as "result.bought") ? activity(`result.${result.code}` as "result.bought") : result.code);
  const failures = failedRules(result);
  const ncav = numericValue(row.stock?.ncavRatio);
  const groupActive = !!row.group && row.group.is_trading_active !== false;
  const badgeLabel = !groupActive ? holdings("excluded") : tradingActive === false ? holdings("tradingOff") : holdings("trading");
  const badge = row.group
    ? holdings("badgeAssigned", { label: badgeLabel, side: row.group.side === "sell" ? holdings("sellWord") : holdings("buyWord"), group: row.group.name })
    : holdings("badgeUnassigned", { label: badgeLabel, group: holdings("unassigned") });
  const order = () => onOpenOrder(row.holding ?? { pdno: row.ticker, prdt_name: row.name });
  const analyze = () => router.push(`/analyze?ticker=${encodeURIComponent(row.ticker)}`);
  const actions = <>
    <button type="button" onClick={order}>{holdings("order")}</button>
    <button type="button" onClick={analyze}>{holdings("analyze")}</button>
    {onMove && row.stock && <button type="button" onClick={() => onMove(row)}>{t("move")}</button>}
  </>;
  return (
    <li className={styles.item} data-portfolio-stock={row.ticker} data-cursor={isCursor || undefined}>
      <div className={styles.line}>
        <button type="button" className={cn(styles.row, "service-button-quiet")} aria-expanded={open} onClick={() => setOpen(value => !value)}>
          <span className={styles.name}>
            <b>{row.name}</b>
            {row.stock && <span role="img" title={badge} aria-label={badge} data-active={groupActive && tradingActive === true} className={styles.robot}>
              <Bot size={14} aria-hidden="true" />
            </span>}
            {isCursor && <CursorMark />}
            {groupName && <small>{groupName}</small>}
          </span>
          <span className={styles.wide}>{held ? quantity : "—"}</span>
          <span className={styles.wide}>{amount(row.price)}</span>
          <span className={styles.value}>{!balanceReady ? "—" : held ? <>{amount(row.value)}{weight && <span className={styles.narrowInline}> · {t("weight")} {weight}</span>}</> : <span className={styles.wideInline}>{t("notHeld")}</span>}</span>
          <span className={styles.wide}>{weight ?? "—"}</span>
          <span className={styles.rate}>
            {!balanceReady ? "—" : row.returnRate === null ? <span className={styles.none}>{t("notHeld")}</span>
              : <b className={returnTone(row.returnRate)}>{row.returnRate >= 0 ? "+" : "−"}{Math.abs(row.returnRate).toFixed(2)}%</b>}
          </span>
          <span className={styles.status}><b data-tone={row.status.tone}>{status.label}</b>{status.reason && <span> {status.reason}</span>}</span>
          <span className={cn(styles.wide, styles.budget)}>
            {budget && <i style={{ "--done": `${budget.percent}%` } as React.CSSProperties} aria-hidden="true" />}
            {usesAccruedBudget(row) ? won(Number(row.stock?.token) || 0) : "—"}
          </span>
          <ChevronDown size={14} aria-hidden="true" className={styles.chevron} />
        </button>
        <div className={styles.rowActions}>{actions}</div>
      </div>
      {open && <div className={styles.detail}>
        {held && <dl className={styles.headline}>
          <div><dt>{t("pnl")}</dt><dd className={pnl === null ? undefined : returnTone(pnl)}>{pnl === null ? "—" : `${pnl >= 0 ? "+" : "−"}${amount(Math.abs(pnl))}`}</dd></div>
          <div><dt>{holdings("avgPrice")} → {holdings("price")}</dt><dd>{amount(row.avgPrice)} → {amount(row.price)}</dd></div>
        </dl>}
        <dl className={styles.facts}>
          {held ? <>
            <div><dt>{holdings("qty")}</dt><dd>{t("shares", { count: quantity })}</dd></div>
            <div><dt>{holdings("cost")}</dt><dd>{amount(row.cost)}</dd></div>
          </> : <div><dt>{holdings("price")}</dt><dd>{amount(row.price)}</dd></div>}
        </dl>
        {result?.code && <div className={styles.result}>
          <p><b data-tone={row.status.code === result.code ? row.status.tone : undefined}>{resultLabel}</b>
            <time dateTime={result.at} title={activity("resultAt", { time: formatTradingTime(result.at) })}>{resultTime(result.at)}</time></p>
          {failures.map(failure => <p key={failure.key}>{failureText(failure, false)}</p>)}
          {result.code === "condition_fail" && !failures.length && <p>{activity("missingValues")}</p>}
          {result.msg && result.msg !== resultLabel && (!failures.length || failures.some(failure => failure.actual == null && failure.key !== "exclude_call_warrants")) && <p>{result.msg}</p>}
        </div>}
        <dl className={styles.facts}>
          {usesAccruedBudget(row) && <div><dt>{t("accrued")}</dt><dd>{won(Number(row.stock?.token) || 0)}</dd></div>}
          {ncav !== null && <div><dt>NCAV</dt><dd>{ncav.toFixed(2)}×</dd></div>}
          <div><dt>{t("code")}</dt><dd>{row.ticker}</dd></div>
        </dl>
        <div className={styles.actions}>
          <span className={styles.narrow}>{actions}</span>
          {held && <button type="button" className={styles.sellAll} onClick={() => onOpenOrder(row.holding, "sell", String(holdingField(row.holding, "quantity")))}>{holdings("sellAll")}</button>}
          {row.group && onEditRule && result?.code === "condition_fail" && <button type="button"
            onClick={() => onEditRule({ id: row.group!.id, field: failures[0]?.key ?? "ncav_ratio" })}>{t("editRule")}</button>}
        </div>
        {capitalReady && !row.stock && <p className={styles.hint}>{t("addHint")}</p>}
      </div>}
    </li>
  );
}

function MoveDialog({ row, groups, onMove, onClose }: {
  row: PortfolioRow;
  groups: StockGroup[];
  onMove: (ticker: string, groupId: string | null) => Promise<unknown>;
  onClose: () => void;
}) {
  const t = useTranslations("portfolio");
  const common = useTranslations("balance");
  const stockList = useTranslations("balanceStockList");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const move = async (groupId: string | null) => {
    setPending(true);
    setError("");
    try {
      await onMove(row.stock!.symbol, groupId);
      onClose();
    } catch (failure) {
      setError((failure as { message?: string })?.message || stockList("actionFailed"));
      setPending(false);
    }
  };
  return (
    <dialog ref={element => { if (element && !element.open) element.showModal(); }} onClose={onClose}
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}
      aria-label={t("moveTitle", { name: row.name })} className={cn(themeStyles.accountPickerDialog, styles.dialog)}>
      <header>
        <h2>{t("moveTitle", { name: row.name })}</h2>
        <button type="button" onClick={onClose}>{common("close")}</button>
      </header>
      {error && <p role="alert" className={styles.alert}>{error}</p>}
      <ul>
        {[...groups.map(group => ({ id: group.id as string | null, name: group.name })), { id: null, name: stockList("unassignedExcluded") }].map(target => (
          <li key={target.id ?? "none"}>
            <button type="button" disabled={pending} aria-pressed={(row.group?.id ?? null) === target.id}
              onClick={() => (row.group?.id ?? null) === target.id ? onClose() : move(target.id)}>
              <span><strong>{target.name}</strong></span>
            </button>
          </li>
        ))}
      </ul>
    </dialog>
  );
}

function useRunText(country: "KR" | "US", capital: KrUsCapitalType, tradingActive: boolean | null) {
  const t = useTranslations("portfolio");
  const now = useClientClock(30000);
  if (tradingActive === false) return t("tradingOff");
  if (tradingActive === null) return t("tradingChecking");
  const last = formatTradingTime(capital.time_stamp?.current, true);
  if (!/^\d{4}-/.test(last)) return t("noRun");
  const lastAt = Date.parse(`${last.slice(0, 10)}T${last.slice(11, 19)}+09:00`);
  const kst = (at: number) => new Date(at + 9 * 3600_000).toISOString();
  const today = !now || kst(now).slice(0, 10) === last.slice(0, 10);
  const clock = (value: React.ReactNode) => <time>{value}</time>;
  const checked = t.rich("checkedAt", { clock, time: today ? last.slice(11, 16) : last.slice(5, 16) });
  const next = lastAt + (capital.refill_plan?.period_minutes ?? 5) * 60_000;
  if (!now || next <= now || !refillWindowOpen(country, now)) return checked;
  return <>{checked} · {t.rich("nextAt", { clock, time: kst(next).slice(11, 16) })}</>;
}

export default function PortfolioStocks({ country, capital, capitalReady, balanceReady, rows, exchangeRate, tradingActive, autoRefresh, onToggleAutoRefresh, onToggleGroup, onMoveStock, onOpenOrder, edit, onEdit, onManage, quantRule, onSaveGroup, onPreviewRebalancing, onRebalancingAction }: {
  country: "KR" | "US";
  capital: KrUsCapitalType;
  capitalReady: boolean;
  balanceReady: boolean;
  rows: PortfolioRow[];
  exchangeRate: number;
  tradingActive: boolean | null;
  autoRefresh: boolean;
  onToggleAutoRefresh: () => void;
  onToggleGroup?: (id: string, active: boolean) => void;
  onMoveStock?: (ticker: string, groupId: string | null) => Promise<unknown>;
  onOpenOrder: OpenOrder;
  edit: GroupEdit | null;
  onEdit?: (edit: GroupEdit | null) => void;
  onManage: (groupId: string) => void;
  quantRule: QuantRule;
  onSaveGroup: (groupId: string, settings: GroupStrategySettings) => Promise<unknown>;
  onPreviewRebalancing: (groupId: string, policy: RebalancingPolicy) => Promise<RebalancingPreview>;
  onRebalancingAction: (groupId: string, action: RebalancingAction, body?: Record<string, unknown>) => Promise<any>;
}) {
  const t = useTranslations("portfolio");
  const common = useTranslations("balance");
  const holdings = useTranslations("balanceHoldings");
  const won = useRoundedWon();
  const [view, setView] = useState<"groups" | "all">("groups");
  const [sort, setSort] = useState<PortfolioSort>("value");
  const [folded, setFolded] = useState<Set<string>>(new Set());
  const [moving, setMoving] = useState<PortfolioRow | null>(null);
  const runText = useRunText(country, capital, tradingActive);
  const cursorIndex = tradingActive === true && capitalReady ? tradingCursorIndex(capital.token_info?.refill_stock_index, capital.stock_list?.length ?? 0) : null;
  const cursorStock = cursorIndex === null ? undefined : capital.stock_list[cursorIndex];
  const isCursorRow = (row: PortfolioRow) => !!cursorStock && row.stock === cursorStock;
  const cursorName = cursorStock && (rows.find(isCursorRow)?.name ?? (cursorStock.name || cursorStock.symbol));
  const groups = capitalReady ? (capital.groups ?? []).filter(group => group.id !== LIKES_GROUP_ID) : [];
  const sections = [
    ...groups.map(group => ({ id: group.id, group: group as StockGroup | undefined, rows: rows.filter(row => row.group?.id === group.id) })),
    { id: "", group: undefined as StockGroup | undefined, rows: rows.filter(row => !row.group) },
  ].filter(section => section.group || section.rows.length);
  const allFolded = sections.length > 0 && sections.every(section => folded.has(section.id));
  const toggleFold = (id: string) => setFolded(previous => {
    const next = new Set(previous);
    if (!next.delete(id)) next.add(id);
    return next;
  });
  const editing = groups.find(group => group.id === edit?.id);
  const editingStocks = (capital.stock_list ?? []).filter(stock => stock.group_id === editing?.id);
  const renderRow = (row: PortfolioRow, showGroup = false) => (
    <StockRow key={row.key} row={row} country={country} exchangeRate={exchangeRate} tradingActive={tradingActive}
      balanceReady={balanceReady} capitalReady={capitalReady} groupName={showGroup ? row.group?.name : undefined} isCursor={isCursorRow(row)}
      onOpenOrder={onOpenOrder} onMove={onMoveStock ? setMoving : undefined} onEditRule={onEdit} />
  );
  return (
    <section aria-label={t("tabs.stocks")}>
      <div className={styles.card}>
        <div className={styles.toolbar}>
          <div role="group" aria-label={t("viewLabel")} className={styles.underline}>
            {(["groups", "all"] as const).map(id => (
              <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}>{t(`view.${id}`)}</button>
            ))}
          </div>
          {cursorName && <CursorLine name={cursorName} className={styles.wide} />}
          <button type="button" aria-pressed={autoRefresh} onClick={onToggleAutoRefresh} className={styles.auto}>
            <Activity size={13} aria-hidden="true" />{common("autoRefresh")}
          </button>
          {view === "groups"
            ? <button type="button" className={cn("service-button-quiet", styles.link)} onClick={() => setFolded(new Set(allFolded ? [] : sections.map(section => section.id)))}>{t(allFolded ? "unfoldAll" : "foldAll")}</button>
            : <select aria-label={t("sortLabel")} value={sort} onChange={event => setSort(event.target.value as PortfolioSort)}>
              {(["value", "returnRate", "attention"] as const).map(id => <option key={id} value={id}>{t(`sort.${id}`)}</option>)}
            </select>}
        </div>
        <div className={styles.runSummary}>
          <span>{runText}</span>
          {cursorName && <CursorLine name={cursorName} />}
        </div>
      </div>
      <div className={styles.columns}>
        <span><b>{holdings("colStock")}</b> <span className={styles.wide}>{runText}</span></span>
        <span className={styles.wide}>{t("quantity")}</span>
        <span className={styles.wide}>{holdings("price")}</span>
        <span className={styles.wide}>{holdings("value")}</span>
        <span className={styles.wide}>{t("weight")}</span>
        <span>{holdings("colReturn")}</span>
        <span className={cn(styles.wide, styles.start)}>{t("resultColumn")}</span>
        <span className={styles.wide}>{t("accrued")}</span>
      </div>
      {!rows.length && !groups.length && <p className={cn(styles.card, styles.empty)}>{balanceReady ? holdings("emptyHoldings") : t("loading")}</p>}
      {view === "all" && rows.length > 0 && <ul className={styles.card}>{sortPortfolioRows(rows, sort).map(row => renderRow(row, true))}</ul>}
      {view === "groups" && sections.map(({ id, group, rows: groupRows }) => {
        const urgent = groupRows.filter(needsAttention).length;
        const closed = folded.has(id);
        const stocks = (capital.stock_list ?? []).filter(stock => stock.group_id === id);
        const monthly = group?.budget_krw || capital.refill_plan?.groups?.find(plan => plan.group_id === id)?.monthly_budget_krw;
        const name = group?.name ?? t(capitalReady ? "noGroup" : "heldStocks");
        const meta = !group ? undefined : group.rebalancing ? t("targetWeight") : [
          group.side === "sell" && holdings("sellWord"),
          monthly && t("monthly", { amount: won(monthly) }),
          t("accruedAmount", { amount: won(accruedPoints(stocks)) }),
        ].filter(Boolean).join(" · ");
        return (
          <section key={id} className={styles.card} aria-label={name} data-portfolio-group={id}>
            <div className={styles.groupHead}>
              <button type="button" className={cn(styles.groupName, "service-button-quiet")} aria-expanded={!closed} onClick={() => toggleFold(id)}>
                <span><b>{name}</b> <b>{groupRows.length}</b> {urgent > 0 && <em>{t("attention", { count: urgent })}</em>}{closed && groupRows.some(isCursorRow) && <CursorMark />}</span>
                {meta && <small>{meta}</small>}
                <ChevronDown size={14} aria-hidden="true" className={styles.chevron} />
              </button>
              {group && <GroupSwitch group={group} onToggle={onToggleGroup} />}
              {group && onEdit && <button type="button" aria-haspopup="dialog" aria-label={t("groupSettings", { name })} className={cn("service-button-quiet", styles.link)}
                onClick={() => onEdit({ id })}>{t("tabs.settings")}</button>}
            </div>
            {!closed && (groupRows.length ? <ul>{groupRows.map(row => renderRow(row))}</ul> : <p className={styles.empty}>{t("emptyGroup")}</p>)}
          </section>
        );
      })}
      {editing && edit && <GroupStrategyEditor key={editing.id} title={editing.name} meta={editing.rebalancing ? undefined : t("accruedAmount", { amount: won(accruedPoints(editingStocks)) })}
        headAction={<GroupSwitch group={editing} onToggle={onToggleGroup} />} onManage={() => { onEdit?.(null); onManage(editing.id); }}
        editRequest={edit.field ? edit : null} accountQuantRule={quantRule} groupQuantRule={editing.quant_rule}
        groupBudget={editing.budget_krw} groupSide={editing.side} groupDca={editing.dca} groupRebalancing={editing.rebalancing}
        stocks={editingStocks.map(stock => ({ symbol: stock.symbol, name: stock.name }))} currency={country === "US" ? "USD" : "KRW"}
        tradingActive={tradingActive === true} onPreview={policy => onPreviewRebalancing(editing.id, policy)} onAction={(action, body) => onRebalancingAction(editing.id, action, body)}
        onApply={settings => onSaveGroup(editing.id, settings)} onClose={() => onEdit?.(null)} />}
      {moving && onMoveStock && <MoveDialog row={moving} groups={groups} onMove={onMoveStock} onClose={() => setMoving(null)} />}
    </section>
  );
}
