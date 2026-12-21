"use client";

import balanceStyles from "./balanceTheme.module.css";
import type { RebalancingPolicy, RebalancingPreview, RebalancingActionHandler, RebalancingAction } from "@/lib/features/capital/rebalancing";

import { tradingCursorIndex } from "@/lib/features/capital/tradingSummary";
import { DetailHelp } from "./detailHelp";
import GroupStrategyEditor, { type GroupStrategySettings } from "./groupStrategyEditor";

import React, { useState, useMemo, useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import { formatKrw } from "@/i18n/money";
import type { Locale } from "@/i18n/locales";
import {
  Key,
  Minus,
  Search,
  Info,
  Copy,
  X,
  BarChart3,
  Box,
  ClipboardCheck,
  Wallet,
  TrendingUp,
  FolderOpen,
  FolderPlus,
  Heart,
  Trash2,
  Pencil,
  Power,
  Plus,
  Check,
  ChevronDown,
  ChevronRight,
  ArrowRightLeft,
  CircleCheck,
  CircleSlash,
  Clock3,
  RotateCcw,
  SlidersHorizontal,
  Equal,
} from "lucide-react";
import { actualGroupRefill, latestObservedRefill } from "@/lib/features/capital/fundingInsights";
import { useClientClock } from "@/lib/utils/clientClock";
import { UsCapitalStockItem, KrUsCapitalType, StockGroup, LIKES_GROUP_ID, QuantRule } from "@/lib/features/capital/capitalSlice";
import { LikedStockItem } from "@/lib/features/stockLikes/stockLikesSlice";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import validCorpCode from "@/public/data/validCorpCode.json";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

type T = ReturnType<typeof useTranslations<"balanceStockList">>;

const krwText = (won: number, locale: Locale) => locale === "ko" ? `₩${Math.round(won).toLocaleString("ko-KR")}` : formatKrw(won, locale);
const eokText = (eok: number, locale: Locale, won = false) => locale === "ko" ? `${won ? "₩" : ""}${eok.toLocaleString()}억` : formatKrw(eok * 100_000_000, locale);
const manText = (amt: number, locale: Locale) => locale === "ko" ? `${amt / 10000}만` : formatKrw(amt, locale);

function ComponentNumber({ value }: { value: string }) {
  return <span className="inline-flex min-h-6 min-w-7 shrink-0 items-center justify-center rounded-md border border-neutral-200 bg-white px-1.5 text-xs font-semibold tabular-nums leading-none text-neutral-600 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">{value}</span>;
}

function TradingCursorBadge({ index }: { index?: number }) {
  const t = useTranslations("balanceStockList");
  return (
    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded bg-blue-700 px-1.5 py-0.5 text-xs font-bold leading-tight text-white dark:bg-blue-300 dark:text-blue-950">
      <ChevronRight size={12} aria-hidden="true" />
      {t("nextCursor")}{index != null && <span className="tabular-nums">#{index}</span>}
    </span>
  );
}

const formatSectionNumber = (value: number) => String(value).padStart(2, "0");

const KR_CODE_TO_NAME: Record<string, string> = Object.fromEntries(
  Object.entries(validCorpCode).map(([name, data]) => [data.stock_code, name])
);

function resolveDisplayName(symbol: string, rawName?: string | null): string | undefined {
  const n = (rawName ?? "").trim();
  if (n && n !== symbol) return n;
  const kr = KR_CODE_TO_NAME[symbol];
  return kr && kr !== symbol ? kr : undefined;
}

const PICK_SEP = "::";
const pickKey = (section: string, symbol: string) => `${section}${PICK_SEP}${symbol}`;

type Tone = "active" | "idle" | "excluded" | "off" | "watch";
interface EffStatus { tone: Tone; }

const STOCK_STATUS: Record<Tone, EffStatus> = {
  active: { tone: "active" },
  idle: { tone: "idle" },
  excluded: { tone: "excluded" },
  off: { tone: "off" },
  watch: { tone: "watch" },
};

function capitalStatus(action: string | undefined | null, groupActive: boolean, countryActive: boolean): EffStatus {
  if (!countryActive) return STOCK_STATUS.off;
  if (!groupActive) return STOCK_STATUS.excluded;
  if (action === "active") return STOCK_STATUS.active;
  return STOCK_STATUS.idle;
}
const WATCH_STATUS = STOCK_STATUS.watch;

function StatusBadge({ status, compact = false }: { status?: EffStatus; compact?: boolean }) {
  const t = useTranslations("balanceStockList");
  if (!status) return <span className="text-neutral-500">{t("unknown")}</span>;
  const label = t(`status.${status.tone}.label`);
  const description = t(`status.${status.tone}.description`);
  if (compact) return (
    <span title={description} className={cn("inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium", status.tone === "active" ? "text-blue-600 dark:text-blue-300" : "text-neutral-500 dark:text-neutral-400")}>
      <span aria-hidden="true" className={cn("h-1 w-1 rounded-full", status.tone === "active" ? "bg-blue-500" : "bg-neutral-400")} />{label}
    </span>
  );
  const map: Record<Tone, string> = {
    active: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300",
    idle: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-300",
    excluded: "border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300",
    off: "border-neutral-300 bg-neutral-100 text-neutral-600 dark:border-neutral-600 dark:bg-surface-dark-muted dark:text-neutral-300",
    watch: "border-violet-200 bg-violet-50 text-violet-800 dark:border-violet-800 dark:bg-violet-950/50 dark:text-violet-300",
  };
  const Icon = { active: CircleCheck, idle: Clock3, excluded: CircleSlash, off: Power, watch: Heart }[status.tone];
  return (
    <span title={description} className={cn("inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-1.5 py-1 text-xs font-bold leading-none", map[status.tone])}>
      <Icon className="h-3 w-3" aria-hidden="true" />{label}
    </span>
  );
}

function formatConditions(t: T, r?: QuantRule): string[] {
  if (!r) return [];
  const out: string[] = [];
  if (r.ncav_ratio != null) out.push(`NCAV ≥ ${r.ncav_ratio}`);
  if (r.active_count != null) out.push(t("cond.topN", { count: r.active_count }));
  if (r.max_pbr != null && Number(r.max_pbr) < 100) out.push(`PBR ≤ ${r.max_pbr}`);
  if (Number(r.min_pbr) > 0) out.push(`PBR ≥ ${r.min_pbr}`);
  if (Number(r.min_per) > 0) out.push(`PER ≥ ${r.min_per}`);
  if (Number(r.min_eps) > 0) out.push(`EPS ≥ ${r.min_eps}`);
  if (Number(r.min_bps) > 0) out.push(`BPS ≥ ${r.min_bps}`);
  if (Array.isArray(r.exclude_key_word) && r.exclude_key_word.length) out.push(t("cond.exclude", { words: r.exclude_key_word.join(", ") }));
  return out;
}

interface DisplayRow {
  isLiked?: boolean;
  groupNames?: string[];
  currentCursor?: boolean;
  symbol: string;
  name?: string;
  per?: number | string | null;
  pbr?: number | string | null;
  bps?: number | null;
  eps?: number | null;
  marketCap?: number | null;
  ncavRatio?: number | string | null;
  token?: number | null;
  movable: boolean;
  status?: EffStatus;
  raw: any;
}

interface Props {
  data?: KrUsCapitalType;
  kakaoTotal: any;
  doTokenPlusAll: (val: number) => void;
  doTokenPlusOne: (val: number, sym: string) => void;
  doTokenMinusAll: (val: number) => void;
  doTokenMinusOne: (val: number, sym: string) => void;
  doTokenResetAll?: () => void;
  doTokenResetOne?: (sym: string) => void;
  className?: string;
  compactDesktop?: boolean;
  mobileWorkspace?: boolean;
  renderGroupPlan?: (id: string) => React.ReactNode;
  requestedGroup?: string | null;
  onSelectGroup?: (id: string) => void;
  session: any;
  onCreateGroup?: (name: string, tickers?: string[]) => Promise<unknown> | void;
  onRenameGroup?: (groupId: string, name: string) => void;
  onToggleGroupTrading?: (groupId: string, isActive: boolean) => void;
  onDeleteGroup?: (groupId: string) => void;
  onDistributeGroupBudget?: (groupId: string) => Promise<void>;
  onMoveStock?: (ticker: string, groupId: string | null) => Promise<unknown> | void;
  onBulkMove?: (tickers: string[], groupId: string | null) => Promise<unknown> | void;
  onCopyLikes?: (tickers: string[], groupId: string | null) => Promise<unknown> | void;
  onDeleteStock?: (ticker: string) => void;
  onBulkRemove?: (tickers: string[]) => Promise<unknown> | void;
  currency?: "KRW" | "USD";
  onRebalancingAction?: (groupId: string, action: RebalancingAction, body?: Record<string, unknown>) => ReturnType<RebalancingActionHandler>;
  onPreviewRebalancing?: (groupId: string, policy: RebalancingPolicy) => Promise<RebalancingPreview>;
  onSaveGroupSettings?: (groupId: string, settings: GroupStrategySettings) => Promise<unknown>;
  likedList?: LikedStockItem[];
  onToggleLikesTrading?: (isActive: boolean) => void;
  countryTradingActive?: boolean;
  quantRule?: QuantRule;
  metricsOverride?: Record<string, { per?: number | null; pbr?: number | null; bps?: number | null; eps?: number | null; marketCap?: number | null }>;
  monthlyPerStock?: number;
}

const tokenAmounts = [10000, 100000, 1000000];

function normalizeCapital(row: UsCapitalStockItem, status?: EffStatus): DisplayRow {
  return {
    symbol: row.symbol,
    name: resolveDisplayName(row.symbol, row.name),
    per: row.condition?.per,
    pbr: row.condition?.pbr,
    bps: row.condition?.bps,
    eps: row.condition?.eps,
    marketCap: row.condition?.MarketCapitalization,
    ncavRatio: row.ncavRatio,
    token: row.token,
    movable: true,
    status,
    raw: row,
  };
}

function normalizeLiked(lk: LikedStockItem, status?: EffStatus): DisplayRow {
  return {
    symbol: lk.ticker,
    name: resolveDisplayName(lk.ticker, lk.stock_name),
    per: lk.per,
    pbr: lk.pbr,
    bps: lk.bps,
    eps: lk.eps,
    marketCap: lk.market_cap,
    ncavRatio: lk.ncav_ratio,
    token: null,
    movable: false,
    status,
    raw: {
      symbol: lk.ticker,
      ncavRatio: lk.ncav_ratio != null ? String(lk.ncav_ratio) : undefined,
      condition: {
        AssetsCurrent: lk.current_assets,
        LiabilitiesCurrent: lk.total_liabilities,
        MarketCapitalization: lk.market_cap,
        NetIncome: lk.net_income,
        LastPrice: lk.last_price,
        bps: lk.bps, eps: lk.eps, pbr: lk.pbr, per: lk.per,
      },
    },
  };
}

function StockListTable({
  data,
  doTokenPlusAll,
  doTokenPlusOne,
  doTokenMinusAll,
  doTokenMinusOne,
  doTokenResetAll,
  doTokenResetOne,
  className = "",
  session,
  onCreateGroup,
  onRenameGroup,
  onToggleGroupTrading,
  onDeleteGroup,
  onDistributeGroupBudget,
  onMoveStock,
  onBulkMove,
  onCopyLikes,
  onDeleteStock,
  onBulkRemove,
  onSaveGroupSettings,
  currency = "KRW",
  onPreviewRebalancing,
  onRebalancingAction,
  likedList = [],
  onToggleLikesTrading,
  countryTradingActive = false,
  quantRule,
  metricsOverride,
  monthlyPerStock = 0,
  compactDesktop = false, mobileWorkspace = false, renderGroupPlan, requestedGroup, onSelectGroup,
}: Props) {
  const t = useTranslations("balanceStockList");
  const locale = useLocale() as Locale;
  const stockList = data?.stock_list ?? [];
  const now = useClientClock(30000);
  const latestRefill = latestObservedRefill(data?.refill_history, now || data?.refill_plan?.at || 0);
  const refillLabel = (groupId: string) => {
    const actual = actualGroupRefill(latestRefill, groupId);
    return {
      total: actual ? t("pointsAmount", { amount: actual.total.toLocaleString(locale) }) : t("noActualRefill"),
      perStock: actual?.perStock != null ? t("actualPerStock", { amount: actual.perStock.toLocaleString(locale) }) : undefined,
      at: latestRefill ? new Date(latestRefill.at).toLocaleString(locale, { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) : undefined,
    };
  };
  const cursorIndex = tradingCursorIndex(data?.token_info?.refill_stock_index, stockList.length);
  const cursorStock = cursorIndex === null ? undefined : stockList[cursorIndex];
  const candidatePool = data?.candidate_pool ?? [];
  const groups: StockGroup[] = data?.groups ?? [];

  const [selectedDetail, setSelectedDetail] = useState<any | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [creating, setCreating] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [showLegend, setShowLegend] = useState(false);
  const [bulkTarget, setBulkTarget] = useState<string>("__select__");
  const [bulkAction, setBulkAction] = useState("move");

  const [groupActionPending, setGroupActionPending] = useState(false);
  const [groupActionError, setGroupActionError] = useState("");
  const groupActionInFlight = useRef(false);

  async function runGroupAction(operation: () => Promise<unknown> | void, onSuccess: () => void) {
    if (groupActionInFlight.current) return;
    groupActionInFlight.current = true;
    setGroupActionPending(true);
    setGroupActionError("");
    try { await operation(); onSuccess(); }
    catch (error) { setGroupActionError((error as { message?: string })?.message || t("actionFailed")); }
    finally { groupActionInFlight.current = false; setGroupActionPending(false); }
  }

  const isMaster = useMemo(() =>
    session?.user?.name === process.env.NEXT_PUBLIC_MASTER,
    [session]);

  const realGroups = useMemo(() => groups.filter(g => g.id !== LIKES_GROUP_ID), [groups]);
  const likesGroup = useMemo(() => groups.find(g => g.id === LIKES_GROUP_ID), [groups]);
  const likesActive = likesGroup?.is_trading_active ?? false;
  const cursorGroupName = cursorStock?.group_id === LIKES_GROUP_ID
    ? t("likesName")
    : realGroups.find(group => group.id === cursorStock?.group_id)?.name ?? t("unassigned");

  const { byGroup, unassigned, likesPoolRows } = useMemo(() => {
    const gmap = new Map(realGroups.map(g => [g.id, g]));
    const likedTickers = new Set(likedList.map(lk => lk.ticker));
    const byGroup = new Map<string, DisplayRow[]>();
    realGroups.forEach(g => byGroup.set(g.id, []));
    const unassigned: DisplayRow[] = [];
    const likesPoolRows: DisplayRow[] = [];
    for (const s of stockList) {
      if (s.group_id === LIKES_GROUP_ID) {
        likesPoolRows.push({ ...normalizeCapital(s, WATCH_STATUS), currentCursor: s === cursorStock });
        continue;
      }
      const g = s.group_id ? gmap.get(s.group_id) : null;
      const groupActive = g ? g.is_trading_active !== false : false;
      const status = capitalStatus(s.action, groupActive, countryTradingActive);
      const row = { ...normalizeCapital(s, status), currentCursor: s === cursorStock, isLiked: !!g && likedTickers.has(s.symbol) };
      if (s.group_id && gmap.has(s.group_id)) byGroup.get(s.group_id)!.push(row);
      else unassigned.push(row);
    }
    for (const s of candidatePool) {
      if (s.group_id === LIKES_GROUP_ID) { likesPoolRows.push(normalizeCapital(s, WATCH_STATUS)); continue; }
      unassigned.push(normalizeCapital(s, capitalStatus(s.action, false, countryTradingActive)));
    }
    return { byGroup, unassigned, likesPoolRows };
  }, [stockList, candidatePool, realGroups, countryTradingActive, likesActive, cursorStock, likedList]);

  const likedRows = useMemo(() => {
    const poolSymbols = new Set(likesPoolRows.map(r => r.symbol));
    const applyOverride = (row: DisplayRow): DisplayRow => {
      const groupNames = realGroups
        .filter(group => byGroup.get(group.id)?.some(stock => stock.symbol === row.symbol))
        .map(group => group.name);
      const o = metricsOverride?.[row.symbol];
      if (!o) return { ...row, groupNames };
      return {
        ...row,
        groupNames,
        per: row.per ?? o.per,
        pbr: row.pbr ?? o.pbr,
        bps: row.bps ?? o.bps,
        eps: row.eps ?? o.eps,
        marketCap: row.marketCap ?? o.marketCap,
      };
    };
    const watchlistRows = (likedList ?? [])
      .filter(lk => !poolSymbols.has(lk.ticker))
      .map(lk => normalizeLiked(lk, WATCH_STATUS));
    return [...likesPoolRows, ...watchlistRows].map(applyOverride);
  }, [likesPoolRows, likedList, metricsOverride, realGroups, byGroup]);

  const summary = useMemo(() => {
    let active = 0, idle = 0, excluded = 0, total = 0;
    const gmap = new Map(realGroups.map(g => [g.id, g]));
    for (const s of stockList) {
      if (s.group_id === LIKES_GROUP_ID) continue;
      total++;
      const g = s.group_id ? gmap.get(s.group_id) : null;
      const groupActive = g ? g.is_trading_active !== false : false;
      const st = capitalStatus(s.action, groupActive, countryTradingActive);
      if (st.tone === "active") active++;
      else if (st.tone === "excluded") excluded++;
      else if (st.tone === "idle") idle++;
    }
    return { active, idle, excluded, total };
  }, [stockList, realGroups, countryTradingActive]);

  const conditionChips = useMemo(() => formatConditions(t, quantRule), [quantRule, t]);

  const closeModal = () => { setIsOpen(false); setSelectedDetail(null); };
  const openDetail = (raw: any) => { setSelectedDetail(raw); setIsOpen(true); };

  const startRename = (g: StockGroup) => { setEditingGroupId(g.id); setEditingName(g.name); };
  const commitRename = () => {
    if (editingGroupId && editingName.trim()) onRenameGroup?.(editingGroupId, editingName.trim());
    setEditingGroupId(null);
    setEditingName("");
  };
  const commitCreate = async () => {
    if (!newGroupName.trim() || !onCreateGroup) return;
    await runGroupAction(() => onCreateGroup(newGroupName.trim()), () => {
      setNewGroupName("");
      setCreating(false);
    });
  };

  const toggleCollapse = (key: string) =>
    setExpandedGroups(prev => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  const togglePick = (section: string, ticker: string) =>
    setPicked(prev => {
      const next = new Set(prev);
      const k = pickKey(section, ticker);
      next.has(k) ? next.delete(k) : next.add(k);
      return next;
    });
  const pickMany = (section: string, tickers: string[], select: boolean) =>
    setPicked(prev => {
      const next = new Set(prev);
      tickers.forEach(t => { const k = pickKey(section, t); select ? next.add(k) : next.delete(k); });
      return next;
    });
  const clearPick = () => {
    setPicked(new Set());
    setBulkAction("move");
    setBulkTarget("__select__");
  };

  const clearSubmittedPick = (submitted: Set<string>) =>
    setPicked(prev => new Set([...prev].filter(key => !submitted.has(key))));

  const pickedSymbols = useMemo(
    () => Array.from(new Set(Array.from(picked).map(k => k.split(PICK_SEP)[1]))),
    [picked]
  );

  const pickedInterestSymbols = Array.from(new Set(Array.from(picked).filter(key => key.startsWith(`${LIKES_GROUP_ID}${PICK_SEP}`)).map(key => key.split(PICK_SEP)[1])));
  const pickedOperatingSymbols = Array.from(new Set(Array.from(picked).filter(key => !key.startsWith(`${LIKES_GROUP_ID}${PICK_SEP}`)).map(key => key.split(PICK_SEP)[1])));
  const selectionAction = pickedOperatingSymbols.length === 0 ? "copy" : pickedInterestSymbols.length === 0 && bulkAction === "copy" ? "move" : bulkAction;
  const groupsSectionNumber = formatSectionNumber(2 + Number(isMaster) + Number(isMaster && picked.size > 0));

  const doBulkMove = async (groupId: string | null) => {
    const tickers = pickedOperatingSymbols;
    if (tickers.length === 0 || (!onBulkMove && !onMoveStock)) return;
    const submitted = new Set([...picked].filter(key => !key.startsWith(`${LIKES_GROUP_ID}${PICK_SEP}`)));
    await runGroupAction(async () => {
      if (onBulkMove) await onBulkMove(tickers, groupId);
      else for (const ticker of tickers) await onMoveStock?.(ticker, groupId);
    }, () => clearSubmittedPick(submitted));
  };
  const doCopyToGroup = async (groupId: string | null) => {
    const tickers = pickedInterestSymbols;
    if (tickers.length === 0 || !onCopyLikes) return;
    const submitted = new Set([...picked].filter(key => key.startsWith(`${LIKES_GROUP_ID}${PICK_SEP}`)));
    await runGroupAction(() => onCopyLikes(tickers, groupId), () => clearSubmittedPick(submitted));
  };
  const doBulkRemove = async () => {
    const tickers = pickedOperatingSymbols;
    if (tickers.length === 0 || !onBulkRemove) return;
    if (window.confirm(t("confirmBulkRemove", { count: tickers.length }))) {
      const submitted = new Set([...picked].filter(key => !key.startsWith(`${LIKES_GROUP_ID}${PICK_SEP}`)));
      await runGroupAction(() => onBulkRemove(tickers), () => clearSubmittedPick(submitted));
    }
  };
  const doCreateGroupFromPicked = async () => {
    const tickers = pickedOperatingSymbols;
    if (tickers.length === 0 || !onCreateGroup || groupActionInFlight.current) return;
    const name = window.prompt(t("promptGroupName", { count: tickers.length }));
    if (name && name.trim()) {
      const submitted = new Set([...picked].filter(key => !key.startsWith(`${LIKES_GROUP_ID}${PICK_SEP}`)));
      await runGroupAction(() => onCreateGroup(name.trim(), tickers), () => clearSubmittedPick(submitted));
    }
  };

  const [groupSearch, setGroupSearch] = useState("");
  const [groupStatus, setGroupStatus] = useState("all");
  const groupOptions = [
    ...realGroups.map(group => ({
      id: group.id, name: group.name, count: byGroup.get(group.id)?.length ?? 0,
      active: group.is_trading_active !== false,
    })),
    { id: LIKES_GROUP_ID, name: t("likesName"), count: likedRows.length, active: null },
    { id: "__unassigned__", name: t("unassigned"), count: unassigned.length, active: null },
  ];
  const groupPicker = useRef<HTMLDialogElement>(null);
  const currentGroup = groupOptions.find(group => group.id === requestedGroup) ?? groupOptions[0];
  const selectedGroup = currentGroup.id;
  const visibleGroups = groupOptions.filter(group => (
    group.name.toLowerCase().includes(groupSearch.trim().toLowerCase()) &&
    (groupStatus === "all" || (group.active !== null && group.active === (groupStatus === "on")))
  ));
  const groupTools = isMaster && (
    <section className="overflow-hidden rounded-none border-0 border-b border-neutral-200 bg-neutral-50 p-0 dark:border-neutral-800 dark:bg-surface-dark-card">
          <div className={cn("hidden items-center justify-between px-2.5 py-2 md:px-4 md:py-3 border-b border-red-100 dark:border-red-900/20", !mobileWorkspace && "md:flex")}>
            <div className="flex items-center gap-2">
              <Key className="w-4 h-4 text-red-600" />
              <h3 className="flex items-center gap-2 text-sm font-semibold text-neutral-700 dark:text-neutral-200">{!mobileWorkspace && <ComponentNumber value="02" />}{t("manualTitle")}</h3>
            </div>
            <span className="px-2 py-0.5 text-xs tabular-nums font-bold bg-neutral-200 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300 rounded uppercase tracking-wider">
              Master Only
            </span>
          </div>
          <div className="px-2.5 py-0.5 md:p-4 flex flex-wrap items-center gap-2 md:gap-4">
            <details className="group/manual min-w-0"><summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-xs font-bold text-red-700 dark:text-red-400 [&::-webkit-details-marker]:hidden">{!mobileWorkspace && <span className="md:hidden"><ComponentNumber value="02" /></span>}{t("manualSummary")}<ChevronDown size={13} className="transition-transform group-open/manual:rotate-180" /></summary>
            <div className="flex flex-wrap gap-2 pb-2">
              {[50000, 100000, 500000, 1000000].map(amt => (
                <div key={`batch-${amt}`} className="inline-flex rounded-lg shadow-none border border-red-200 dark:border-red-800 overflow-hidden">
                  <button
                    onClick={() => doTokenPlusAll(amt)}
                    className="bg-surface-card dark:bg-surface-dark-card hover:bg-red-50 dark:hover:bg-red-950 px-3 py-1.5 text-xs font-medium text-red-700 transition-colors border-r border-red-100 dark:border-red-800"
                  >
                    +{manText(amt, locale)}
                  </button>
                  <button
                    onClick={() => doTokenMinusAll(amt)}
                    className="bg-surface-card dark:bg-surface-dark-card hover:bg-red-50 dark:hover:bg-red-950 px-2 py-1.5 text-red-600 transition-colors"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {doTokenResetAll && (
                <button
                  onClick={() => { if (window.confirm(t("resetAllConfirm"))) doTokenResetAll(); }}
                  title={t("resetAllTitle")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 dark:border-red-800 bg-surface-card dark:bg-surface-dark-card px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-950 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> {t("resetAll")}
                </button>
              )}
            </div>
            </details>
            <div className="ml-auto flex items-center gap-2">
              {creating ? (
                <div className="flex items-center gap-1">
                  <input
                    autoFocus
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") commitCreate(); if (e.key === "Escape") { setCreating(false); setNewGroupName(""); } }}
                    placeholder={t("groupName")}
                    className="w-28 rounded-md border border-neutral-300 dark:border-surface-dark-elevated bg-white dark:bg-surface-dark-canvas px-2 py-1 text-xs"
                  />
                  <button onClick={commitCreate} className="rounded-md bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 p-1.5 text-white hover:bg-neutral-900 dark:hover:bg-neutral-100">
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => { setCreating(false); setNewGroupName(""); }} className="rounded-md p-1.5 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-surface-dark-muted">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setCreating(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300/40 dark:border-neutral-600/40 bg-neutral-900/10 dark:bg-neutral-100/10 px-3 py-1.5 text-xs font-bold text-neutral-900 dark:text-neutral-100 hover:bg-neutral-900/20 dark:hover:bg-neutral-100/20 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" /> {t("newGroup")}
                </button>
              )}
            </div>
          </div>
        </section>
  );

  const groupFilters = (
    <div className={cn(balanceStyles.groupFilters, mobileWorkspace && balanceStyles.mobileGroupFilters)}>
      <input type="search" aria-label={t("groupSearch")} placeholder={t("groupSearch")} value={groupSearch} onChange={event => setGroupSearch(event.target.value)} />
      <select aria-label={t("groupStatusLabel")} value={groupStatus} onChange={event => setGroupStatus(event.target.value)}>
        <option value="all">{t("allStatus")}</option><option value="on">ON</option><option value="off">OFF</option>
      </select>
    </div>
  );
  const groupDirectory = <>
    {groupFilters}
    <div className={balanceStyles.groupOptions}>
      {visibleGroups.map(group => (
        <button key={group.id} type="button" aria-pressed={group.id === selectedGroup} onClick={() => {
          onSelectGroup?.(group.id);
          groupPicker.current?.close();
        }}>
          <strong>{group.name}</strong><span>{group.count}</span>
          {group.active !== null && <><span data-group-active={group.active}>{group.active ? "ON" : "OFF"}</span><span className={balanceStyles.groupDirectoryRefill}>{t("actualRefill")} · {refillLabel(group.id).total}</span></>}
        </button>
      ))}
      {visibleGroups.length === 0 && <p className="px-2 py-1 text-xs">{t("noResults")}</p>}
    </div>
    {groupTools}
  </>;

  return (
    <div className={cn("w-full space-y-1.5 md:space-y-5", compactDesktop && balanceStyles.groupWorkspace, className)}>
      {!compactDesktop && !mobileWorkspace && <>
      <section className="rounded-none border-0 border-b border-neutral-200 bg-neutral-50 px-2 py-2 md:bg-white md:px-2 md:py-3 shadow-none dark:bg-neutral-900/40 md:dark:border-border-subtle-dark md:dark:bg-surface-dark-canvas">
        <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold text-neutral-700 dark:text-neutral-200"><ComponentNumber value="01" />{t("overviewTitle")}</h3>
        <div className="flex flex-wrap items-center justify-between gap-2 md:gap-3">
          <div className="hidden items-center gap-2 md:flex">
            <span className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold",
              countryTradingActive ? "bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 text-white" : "bg-neutral-200 text-neutral-500 dark:bg-surface-dark-muted dark:text-neutral-400"
            )}>
              <Power className="w-3.5 h-3.5" /> {t("autoTrading", { state: countryTradingActive ? "ON" : "OFF" })}
            </span>
            {countryTradingActive ? (
              <span className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                {t.rich("currentActive", { count: summary.active, b: chunks => <span className="text-neutral-900 dark:text-neutral-100">{chunks}</span> })}
                <span className="ml-1 text-xs font-normal text-neutral-400">{t("ofOperated", { count: summary.total })}</span>
              </span>
            ) : (
              <span className="text-sm font-medium text-neutral-500">{t("tradingOffNote")}</span>
            )}
          </div>
          <dl className="grid w-full grid-cols-3 gap-2 tabular-nums md:flex md:w-auto md:gap-4">
            {([
              [t("status.active.label"), summary.active], [t("status.idle.label"), summary.idle], [t("status.excluded.label"), summary.excluded],
            ] as const).map(([label, count], index) => <div key={label} className="min-w-0 md:flex md:items-center md:gap-1">
              <dt className="text-xs text-neutral-500 dark:text-neutral-400">{label}</dt>
              <dd className={cn("mt-1 text-[20px] font-semibold leading-6 md:mt-0 md:text-sm", index === 0 ? "text-blue-600 dark:text-blue-300" : "text-neutral-900 dark:text-neutral-100")}>{count}<span className="ml-0.5 text-xs font-normal text-neutral-400">{t("stockUnit")}</span></dd>
            </div>)}
          </dl>
        </div>

        <div className="flex items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400 md:hidden">
          <span>{t("mobileSummary", { total: summary.total, state: countryTradingActive ? "ON" : "OFF" })}</span>
          <DetailHelp label={t("conditionHelp")}>
            <p>{conditionChips.length ? conditionChips.join(" · ") : t("loadingConditions")}</p>
            {Object.values(STOCK_STATUS).map(status => <p key={status.tone} className="mt-2"><b>{t(`status.${status.tone}.label`)}</b> · {t(`status.${status.tone}.description`)}</p>)}
          </DetailHelp>
        </div>

        {cursorStock && cursorIndex !== null && (
          <div className="flex min-h-11 flex-wrap items-center gap-x-2 gap-y-1 py-1 text-sm">
            <TradingCursorBadge index={cursorIndex} />
            <span className="min-w-0 break-words font-medium text-neutral-900 dark:text-neutral-100">
              {cursorGroupName} <span aria-hidden="true">›</span><span className="sr-only">{t("cursorGroupOf")}</span> {resolveDisplayName(cursorStock.symbol, cursorStock.name) ?? cursorStock.symbol}
            </span>
            <DetailHelp label={t("cursorHelpLabel")}>{t("cursorHelp")}</DetailHelp>
          </div>
        )}

        <details className="hidden mt-2 border-t border-neutral-100 dark:border-border-subtle-dark md:block"><summary className="min-h-11 cursor-pointer py-3 text-xs font-bold text-neutral-500 dark:text-neutral-400">{t("defaultConditions", { count: conditionChips.length })}</summary><div className="flex flex-wrap items-center gap-1.5">
          {conditionChips.length > 0 ? conditionChips.map((c, i) => (
            <span key={i} className="rounded-full bg-surface-canvas px-2 py-0.5 text-xs tabular-nums text-neutral-600 dark:bg-surface-dark-card dark:text-neutral-300">{c}</span>
          )) : (
            <span className="text-xs text-neutral-400">{t("loadingConditions")}</span>
          )}
        </div></details>

        <div className="hidden md:flex mt-1 items-center text-xs text-neutral-500 dark:text-neutral-400">{t("tradeLikeHelpLabel")}<DetailHelp label={t("tradeLikeHelpLabel")}>{t("tradeLikeHelp")}</DetailHelp></div>

        <button
          onClick={() => setShowLegend(v => !v)}
          aria-expanded={showLegend}
          className="mt-2 hidden md:inline-flex min-h-9 items-center gap-1 text-xs font-bold text-neutral-500 hover:text-neutral-700 dark:text-neutral-400 dark:hover:text-neutral-200"
        >
          {showLegend ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />} {t("legendToggle")}
        </button>
        {showLegend && (
          <div className="mt-2 grid grid-cols-1 gap-1.5 rounded-lg border border-neutral-100 bg-[#fcfaf7] p-3 sm:grid-cols-2 dark:border-border-subtle-dark dark:bg-surface-dark-card">
            {Object.values(STOCK_STATUS).map(status => (
              <div key={status.tone} className="flex items-start gap-2">
                <StatusBadge status={status} />
                <span className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-300">{t(`status.${status.tone}.description`)}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      </>}

      {mobileWorkspace && <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1 text-xs text-neutral-500 dark:text-neutral-400">
        <span>{t("status.idle.label")} {summary.idle} · {t("status.excluded.label")} {summary.excluded}</span>
        <DetailHelp label={t("conditionHelp")}>{Object.values(STOCK_STATUS).map(status => <p key={status.tone}><b>{t(`status.${status.tone}.label`)}</b> · {t(`status.${status.tone}.description`)}</p>)}</DetailHelp>
        {cursorStock && cursorIndex !== null && <span className="flex w-full items-center gap-2"><TradingCursorBadge index={cursorIndex} />{cursorGroupName} › {resolveDisplayName(cursorStock.symbol, cursorStock.name) ?? cursorStock.symbol}<DetailHelp label={t("cursorHelpLabel")}>{t("cursorHelp")}</DetailHelp></span>}
      </div>}
      {!compactDesktop && groupTools}

      {isMaster && picked.size > 0 && (
        <fieldset disabled={groupActionPending} aria-busy={groupActionPending} aria-label={t("pickedTitle")} className="sticky top-2 z-20 space-y-3 rounded-none border-0 border-y border-neutral-200 bg-surface-card px-2 py-3 shadow-none dark:border-border-subtle-dark dark:bg-surface-dark-card sm:px-2 sm:py-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0"><h3 className="flex items-center gap-2 text-xs font-semibold text-neutral-700 dark:text-neutral-200"><ComponentNumber value="03" />{t("pickedTitle")}</h3><p className="mt-1 text-sm font-bold text-neutral-900 dark:text-neutral-100">{t("pickedCount", { count: pickedSymbols.length })}</p></div>
            <button type="button" onClick={clearPick} className="flex min-h-11 items-center gap-1 px-2 text-xs text-neutral-500 dark:text-neutral-400"><X size={14} />{t("clearPick")}</button>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <label className="min-w-0 space-y-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300">
              <span className="block">{t("step1")}</span>
              <select value={selectionAction} onChange={e => setBulkAction(e.target.value)} className="min-h-11 w-full rounded-lg border border-neutral-200 bg-white px-3 text-sm text-neutral-900 dark:border-border-subtle-dark dark:bg-surface-dark-canvas dark:text-neutral-100">
                {pickedOperatingSymbols.length > 0 && <option value="move">{t("opMove")}</option>}
                {onCopyLikes && pickedInterestSymbols.length > 0 && <option value="copy">{t("opCopy")}</option>}
                {onCreateGroup && pickedOperatingSymbols.length > 0 && <option value="create">{t("opCreate")}</option>}
                {onBulkRemove && pickedOperatingSymbols.length > 0 && <option value="remove">{t("opRemove")}</option>}
              </select>
            </label>
            {selectionAction === "move" || selectionAction === "copy" ? (
              <label className="min-w-0 space-y-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300">
                <span className="block">{t("step2")}</span>
                <select value={bulkTarget} onChange={e => setBulkTarget(e.target.value)} className="min-h-11 w-full rounded-lg border border-neutral-200 bg-white px-3 text-sm text-neutral-900 dark:border-border-subtle-dark dark:bg-surface-dark-canvas dark:text-neutral-100">
                  <option value="__select__" disabled>{t("selectTarget")}</option>
                  <option value="">{t("unassignedExcluded")}</option>
                  {realGroups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
              </label>
            ) : <p className="text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">{selectionAction === "create" ? t("createHint") : t("removeHint")}</p>}
            <button type="button" disabled={(selectionAction === "move" || selectionAction === "copy") && bulkTarget === "__select__"} onClick={() => {
              if (selectionAction === "copy") return doCopyToGroup(bulkTarget || null);
              else if (selectionAction === "create") return doCreateGroupFromPicked();
              else if (selectionAction === "remove") return doBulkRemove();
              else return doBulkMove(bulkTarget || null);
            }} className={cn("col-span-2 flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-4 text-sm font-bold sm:col-span-1 disabled:cursor-not-allowed disabled:opacity-40", selectionAction === "remove" ? "bg-red-600 text-white hover:bg-red-700" : "bg-neutral-900 text-white hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-900")}>
              {selectionAction === "copy" ? <Copy size={16} /> : selectionAction === "create" ? <FolderPlus size={16} /> : selectionAction === "remove" ? <Trash2 size={16} /> : <ArrowRightLeft size={16} />}
              <span className="tabular-nums">3.</span>
              {selectionAction === "copy" ? t("btnCopy", { count: pickedInterestSymbols.length }) : selectionAction === "create" ? t("btnCreate", { count: pickedOperatingSymbols.length }) : selectionAction === "remove" ? t("btnRemove", { count: pickedOperatingSymbols.length }) : t("btnMove", { count: pickedOperatingSymbols.length })}
            </button>
          </div>
          {groupActionError && <p role="alert" className="w-full text-sm text-rose-600 dark:text-rose-400">{groupActionError}</p>}
          {selectionAction === "copy" && <p className="text-xs text-neutral-500 dark:text-neutral-400">{t("copyNote")}</p>}
        </fieldset>
      )}

      {picked.size === 0 && groupActionError && <p role="alert" className="text-sm text-rose-600">{groupActionError}</p>}

      <section aria-label={t("groupsAria")} className={compactDesktop ? balanceStyles.groupLayout : "space-y-1.5 md:space-y-3"}>
        {compactDesktop ? (
          <>
            <aside className={cn(balanceStyles.groupDirectory, "hidden lg:block")} aria-label={t("groupPickAria")}>
              <header><h2>{t("groupsTitle")} <span>{realGroups.length}</span></h2></header>
              {groupDirectory}
            </aside>
            <div className={balanceStyles.groupPicker}>
              <button type="button" className={balanceStyles.groupPickerButton} aria-haspopup="dialog" onClick={() => groupPicker.current?.showModal()}>
                <strong>{currentGroup.name}</strong><span>{t("stocks", { count: currentGroup.count })}</span>
                {currentGroup.active !== null && <span data-group-active={currentGroup.active}>{currentGroup.active ? "ON" : "OFF"}</span>}
                <span className="service-button-quiet">{realGroups.length ? t("groupCount", { count: realGroups.length }) : t("selectGroup")} <ChevronDown size={13} aria-hidden="true" /></span>
              </button>
              <dialog ref={groupPicker} className={cn(balanceStyles.groupDirectory, balanceStyles.groupPickerDialog)} aria-label={t("pickerAria")}
                onClick={event => {
                  if (event.target === event.currentTarget) groupPicker.current?.close();
                }}>
                <div>
                  <header>
                    <h2>{t("pickerAria")} <span>{t("pickerGroups", { count: realGroups.length })}</span></h2>
                    <button type="button" className="service-button-quiet" onClick={() => groupPicker.current?.close()}>{t("close")}</button>
                  </header>
                  {groupDirectory}
                </div>
              </dialog>
            </div>
          </>
        ) : (
          <h2 className="flex items-center gap-2 px-2 py-3 text-sm font-semibold text-neutral-900 dark:text-neutral-100">{!mobileWorkspace && <ComponentNumber value={groupsSectionNumber} />}{t("groupsTitle")}{mobileWorkspace && latestRefill && <span className="ml-auto text-xs font-normal text-neutral-500 dark:text-neutral-400">{t("actualRefillAt", { date: new Date(latestRefill.at).toLocaleString(locale, { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) })}</span>}</h2>
        )}
        {mobileWorkspace && groupFilters}
        {mobileWorkspace && visibleGroups.length === 0 && <p className="px-3 py-2 text-xs text-neutral-500">{t("noResults")}</p>}
        <div className={compactDesktop ? balanceStyles.groupContent : "contents"}>
      {(!compactDesktop || selectedGroup === LIKES_GROUP_ID) && (!mobileWorkspace || visibleGroups.some(group => group.id === LIKES_GROUP_ID)) && <GroupSection
        compactDesktop={compactDesktop}
        mobileWorkspace={mobileWorkspace}
        numberLabel={`${groupsSectionNumber}.1`}
        sectionKey={LIKES_GROUP_ID}
        title={t("likesName")}
        subtitle={t("likesSubtitle")}
        icon={<Heart className="w-4 h-4 text-rose-500" />}
        accent="rose"
        count={likedRows.length}
        rows={likedRows}
        isMaster={isMaster}
        tradingActive={false}
        hideTrading
        emptyText={t("likesEmpty")}
        collapsed={!compactDesktop && !expandedGroups.has(LIKES_GROUP_ID)}
        onToggleCollapse={() => toggleCollapse(LIKES_GROUP_ID)}
        picked={picked}
        onTogglePick={togglePick}
        onPickMany={pickMany}
        doTokenPlusOne={doTokenPlusOne}
        doTokenMinusOne={doTokenMinusOne}
        doTokenResetOne={doTokenResetOne}
        openDetail={openDetail}
        monthlyPerStock={monthlyPerStock}
      />}

      {realGroups.map((g, index) => (!compactDesktop || selectedGroup === g.id) && (!mobileWorkspace || visibleGroups.some(group => group.id === g.id)) && (
        <GroupSection
          compactDesktop={compactDesktop}
        mobileWorkspace={mobileWorkspace}
          actualRefill={refillLabel(g.id)}
          groupPlan={mobileWorkspace && expandedGroups.has(g.id) ? renderGroupPlan?.(g.id) : undefined}
          key={g.id}
          numberLabel={`${groupsSectionNumber}.${index + 2}`}
          sectionKey={g.id}
          title={g.name}
          icon={<FolderOpen className="w-4 h-4 text-neutral-900 dark:text-neutral-100" />}
          accent="green"
          count={(byGroup.get(g.id) ?? []).length}
          rows={byGroup.get(g.id) ?? []}
          isMaster={isMaster}
          tradingActive={g.is_trading_active !== false}
          onToggleTrading={isMaster && onToggleGroupTrading ? () => onToggleGroupTrading(g.id, !(g.is_trading_active !== false)) : undefined}
          conditionChips={g.rebalancing ? [t("cond.rebalance")] : g.is_trading_active !== false ? (g.dca || g.side === "sell" ? [t("cond.activeCap", { count: g.quant_rule?.active_count ?? quantRule?.active_count ?? 20 })] : formatConditions(t, { ...quantRule, ...g.quant_rule }).slice(0, 2)) : []}
          editing={editingGroupId === g.id}
          editingName={editingName}
          onEditNameChange={setEditingName}
          onStartRename={isMaster && onRenameGroup ? () => startRename(g) : undefined}
          onCommitRename={commitRename}
          onDelete={isMaster && onDeleteGroup ? () => {
            if (window.confirm(t("deleteGroupConfirm", { name: g.name }))) onDeleteGroup(g.id);
          } : undefined}
          emptyText={t("groupEmpty")}
          collapsed={!compactDesktop && !expandedGroups.has(g.id)}
          onToggleCollapse={() => toggleCollapse(g.id)}
          picked={picked}
          onTogglePick={togglePick}
          onPickMany={pickMany}
          doTokenPlusOne={doTokenPlusOne}
          doTokenMinusOne={doTokenMinusOne}
          doTokenResetOne={doTokenResetOne}
          openDetail={openDetail}
          monthlyPerStock={monthlyPerStock}
          accountQuantRule={quantRule}
          groupQuantRule={g.quant_rule}
          groupBudget={g.budget_krw}
          groupSide={g.side}
          groupDca={g.dca}
          groupRebalancing={g.rebalancing}
          onAction={onRebalancingAction ? (action, body) => onRebalancingAction(g.id, action, body) : undefined}
          currency={currency}
          onPreviewRebalancing={onPreviewRebalancing ? policy => onPreviewRebalancing(g.id, policy) : undefined}
          onDeleteStock={isMaster ? onDeleteStock : undefined}
          onSaveGroupSettings={isMaster && onSaveGroupSettings ? (settings) => onSaveGroupSettings(g.id, settings) : undefined}
          onDistributeBudget={isMaster && session?.user?.role === "admin" && onDistributeGroupBudget ? () => onDistributeGroupBudget(g.id) : undefined}
        />
      ))}

      {(!compactDesktop || selectedGroup === "__unassigned__") && (!mobileWorkspace || visibleGroups.some(group => group.id === "__unassigned__")) && <GroupSection
        compactDesktop={compactDesktop}
        mobileWorkspace={mobileWorkspace}
        numberLabel={`${groupsSectionNumber}.${realGroups.length + 2}`}
        sectionKey="__unassigned__"
        title={t("unassigned")}
        subtitle={t("unassignedSubtitle")}
        icon={<FolderOpen className="w-4 h-4 text-neutral-400" />}
        accent="neutral"
        count={unassigned.length}
        rows={unassigned}
        isMaster={isMaster}
        tradingActive={false}
        emptyText={t("unassignedEmpty")}
        collapsed={!compactDesktop && !expandedGroups.has("__unassigned__")}
        onToggleCollapse={() => toggleCollapse("__unassigned__")}
        picked={picked}
        onTogglePick={togglePick}
        onPickMany={pickMany}
        doTokenPlusOne={doTokenPlusOne}
        doTokenMinusOne={doTokenMinusOne}
        doTokenResetOne={doTokenResetOne}
        openDetail={openDetail}
        monthlyPerStock={monthlyPerStock}
        onDeleteStock={onDeleteStock}
      />}
        </div>
      </section>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300" onClick={closeModal} />
          <div className="relative w-full max-w-2xl overflow-hidden rounded-2xl bg-surface-card shadow-none dark:bg-surface-dark-card animate-in zoom-in-95 duration-300">
            <div className="flex items-center justify-between border-b border-neutral-100 p-4 dark:border-border-subtle-dark">
              <div className="flex items-center gap-2">
                <div className="rounded-lg bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 p-1.5 text-white">
                  <BarChart3 className="h-4 w-4" />
                </div>
                <h2 className="text-lg font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
                  Strategy Analysis: <span className="text-neutral-900 dark:text-neutral-100">{selectedDetail?.symbol}</span>
                </h2>
              </div>
              <button onClick={closeModal} className="rounded-xl p-2 text-neutral-400 hover:bg-surface-muted-hover dark:hover:bg-surface-dark-muted transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                <StatItem label={t("currentAssets")} value={eokText(Number(selectedDetail?.condition?.AssetsCurrent || 0), locale)} icon={<Box className="w-3.5 h-3.5" />} />
                <StatItem label={t("currentLiabilities")} value={eokText(Number(selectedDetail?.condition?.LiabilitiesCurrent || 0), locale)} icon={<ClipboardCheck className="w-3.5 h-3.5" />} />
                <StatItem label={t("netIncome")} value={eokText(Number(selectedDetail?.condition?.NetIncome || 0), locale)} icon={<Wallet className="w-3.5 h-3.5" />} />
                <StatItem label={t("lastPrice")} value={locale === "ko" ? `₩${Number(selectedDetail?.condition?.LastPrice || 0).toLocaleString()}` : krwText(Number(selectedDetail?.condition?.LastPrice || 0), locale)} icon={<TrendingUp className="w-3.5 h-3.5" />} />
              </div>
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-neutral-400">
                  <Info className="w-3 h-3" />
                  <span>Technical Metadata</span>
                </div>
                <div>
                  <pre className="max-h-[300px] overflow-auto rounded-xl border border-neutral-200 bg-[#fcfaf7] p-4 tabular-nums text-xs leading-relaxed dark:border-border-subtle-dark dark:bg-surface-dark-canvas dark:text-neutral-400">
                    {JSON.stringify(selectedDetail, null, 2)}
                  </pre>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 border-t border-neutral-100 bg-neutral-50/50 p-4 dark:border-border-subtle-dark dark:bg-surface-dark-card/50">
              <button onClick={closeModal} className="rounded-lg bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 px-8 py-2.5 text-sm font-bold text-white shadow-none hover:bg-neutral-900 dark:hover:bg-neutral-100 active:scale-95 transition-all">
                {t("confirm")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface GroupSectionProps {
  compactDesktop?: boolean;
  mobileWorkspace?: boolean;
  actualRefill?: { total: string; perStock?: string; at?: string };
  groupPlan?: React.ReactNode;
  numberLabel: string;
  sectionKey: string;
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  accent: "rose" | "green" | "neutral";
  count: number;
  rows: DisplayRow[];
  isMaster: boolean;
  tradingActive: boolean;
  onToggleTrading?: () => void;
  hideTrading?: boolean;
  conditionChips?: string[];
  editing?: boolean;
  editingName?: string;
  onEditNameChange?: (v: string) => void;
  onStartRename?: () => void;
  onCommitRename?: () => void;
  onDelete?: () => void;
  emptyText: string;
  collapsed: boolean;
  onToggleCollapse: () => void;
  picked: Set<string>;
  onTogglePick: (section: string, ticker: string) => void;
  onPickMany?: (section: string, tickers: string[], select: boolean) => void;
  doTokenPlusOne: (val: number, sym: string) => void;
  doTokenMinusOne: (val: number, sym: string) => void;
  doTokenResetOne?: (sym: string) => void;
  openDetail: (raw: any) => void;
  monthlyPerStock?: number;
  onDeleteStock?: (ticker: string) => void;
  accountQuantRule?: QuantRule;
  groupQuantRule?: QuantRule;
  groupBudget?: number;
  groupSide?: "buy" | "sell";
  groupDca?: boolean;
  groupRebalancing?: RebalancingPolicy | null;
  currency?: "KRW" | "USD";
  onAction?: RebalancingActionHandler;
  onPreviewRebalancing?: (policy: RebalancingPolicy) => Promise<RebalancingPreview>;
  onSaveGroupSettings?: (settings: GroupStrategySettings) => Promise<unknown>;
  onDistributeBudget?: () => Promise<void>;
}

function GroupSection({
  compactDesktop, mobileWorkspace, actualRefill, groupPlan, numberLabel, sectionKey, title, subtitle, accent, count, rows, isMaster, tradingActive, onToggleTrading, hideTrading,
  conditionChips, editing, editingName, onEditNameChange, onStartRename, onCommitRename, onDelete,
  emptyText, collapsed, onToggleCollapse, picked, onTogglePick, onPickMany,
  doTokenPlusOne, doTokenMinusOne, doTokenResetOne, openDetail, monthlyPerStock = 0, onDeleteStock,
  accountQuantRule, groupQuantRule, groupBudget, groupSide, groupDca, groupRebalancing, currency, onPreviewRebalancing, onAction, onSaveGroupSettings, onDistributeBudget,
}: GroupSectionProps) {
  const t = useTranslations("balanceStockList");
  const locale = useLocale() as Locale;
  const [distributing, setDistributing] = useState(false);
  const [distributionError, setDistributionError] = useState("");
  const [showRuleEditor, setShowRuleEditor] = useState(false);
  const showRefill = isMaster && rows.some(r => r.movable);
  const showCheck = isMaster && rows.length > 0;
  const selectableTickers = useMemo(() => rows.map(r => r.symbol), [rows]);
  const tokenTotal = useMemo(() => rows.reduce((s, r) => s + (r.movable ? (Number(r.token) || 0) : 0), 0), [rows]);
  const isPicked = (sym: string) => picked.has(pickKey(sectionKey, sym));
  const allChecked = selectableTickers.length > 0 && selectableTickers.every(isPicked);
  const someChecked = selectableTickers.some(isPicked);
  const baseCols = 6;
  const colSpan = baseCols + 1  + (showCheck ? 1 : 0) + (showRefill ? 1 : 0) + (onDeleteStock ? 1 : 0);

  const highlightTrading = !hideTrading && tradingActive;
  const containsCursor = rows.some(row => row.currentCursor);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const direction = accent === "green" && !groupRebalancing
    ? groupSide === "sell" ? (groupDca ? t("dirSell") : t("dirSellAll")) : t("dirBuy")
    : null;
  return (
    <section id={`trading-pool-${sectionKey}`} className="scroll-mt-36 overflow-hidden rounded-none border-0 border-b border-neutral-200 bg-white shadow-none dark:border-border-subtle-dark dark:bg-surface-dark-canvas">
      {compactDesktop ? (
        <header className={balanceStyles.groupHeading}>
          <h2>{title}</h2><span>{t("stocks", { count })}</span>
          {!hideTrading && <span>{t("poolState", { state: tradingActive ? "ON" : "OFF" })}</span>}
          {direction && <span>{direction} · {groupDca ? t("modeFixed") : t("modeQuant")}</span>}
          {groupRebalancing && <span>{t("targetWeight")}</span>}
          {containsCursor && <TradingCursorBadge />}
          {tokenTotal > 0 && <span>{t("accrued", { amount: krwText(tokenTotal, locale) })}</span>}
          {actualRefill != null && <span>{t("actualRefill")} · {actualRefill.total}{actualRefill.perStock && ` · ${actualRefill.perStock}`}{actualRefill.at && ` · ${actualRefill.at}`}</span>}
        </header>
      ) : <button type="button" onClick={onToggleCollapse} aria-expanded={!collapsed} aria-controls={`pool-content-${sectionKey}`} aria-label={`${title}${direction ? ` · ${direction}` : ""}${containsCursor ? ` · ${t("nextCursor")}` : ""} ${collapsed ? t("expand") : t("collapse")}`}
        className={cn("flex min-h-14 w-full items-center gap-2 px-2 py-3 text-left",
          containsCursor ? "bg-blue-50 shadow-[inset_3px_0_0_0] shadow-blue-600 hover:bg-blue-100 dark:bg-blue-950/50 dark:shadow-blue-400 dark:hover:bg-blue-950"
            : highlightTrading ? "bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/30 dark:hover:bg-emerald-950/50"
            : "bg-neutral-50 hover:bg-neutral-100 dark:bg-neutral-800/50 dark:hover:bg-neutral-800")}>
        {!mobileWorkspace && <ComponentNumber value={numberLabel} />}
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="min-w-0 break-words text-sm font-semibold text-neutral-900 dark:text-neutral-100">{title}</span>
            {direction && (
              <span className={cn("shrink-0 whitespace-nowrap rounded px-1.5 py-0.5 text-xs font-bold leading-tight",
                groupSide === "sell" ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200"
                  : "bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-200")}>
                {direction}
              </span>
            )}
            {containsCursor && <TradingCursorBadge />}
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-500 dark:text-neutral-400">
            <span>{t("stocks", { count })}</span>
            {!hideTrading && <span className={cn("inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-bold", highlightTrading ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300" : "text-neutral-500 dark:text-neutral-400")}><Power size={12} />{t("autoTrading", { state: tradingActive ? "ON" : "OFF" })}</span>}
            {accent === "green" && <span>{groupRebalancing ? t("targetWeight") : groupDca ? t("modeDcaFixed") : t("modeQuant")}</span>}
            {(!mobileWorkspace || !actualRefill) && tokenTotal > 0 && <span className="font-medium tabular-nums">{t("accrued", { amount: krwText(tokenTotal, locale) })}</span>}
          </span>
        </span>
        {actualRefill != null && <span className="shrink-0 text-right tabular-nums"><span className="block text-xs text-neutral-500 dark:text-neutral-400">{t("actualRefill")}</span><strong className="text-sm text-neutral-900 dark:text-neutral-100">{actualRefill.total}</strong>{actualRefill.perStock && <span className="block text-xs text-neutral-500 dark:text-neutral-400">{actualRefill.perStock}</span>}</span>}
        <span className="flex shrink-0 items-center gap-1 text-xs text-neutral-500 dark:text-neutral-400">{!mobileWorkspace && (collapsed ? t("expand") : t("collapse"))}<ChevronDown size={16} className={cn("transition-transform", !collapsed && "rotate-180")} /></span>
      </button>}
      <div id={`pool-content-${sectionKey}`} hidden={collapsed}>
      {!mobileWorkspace && <p data-group-caption className="flex items-center gap-2 px-2 pt-3 text-xs font-medium text-neutral-600 dark:text-neutral-300"><ComponentNumber value={`${numberLabel}.1`} />{t("toolsCaption")}</p>}
      {compactDesktop && <button type="button" className={balanceStyles.groupMobileToolsToggle} aria-label={t("toolsCaption")} title={t("toolsCaption")} aria-expanded={mobileToolsOpen} onClick={() => setMobileToolsOpen(open => !open)}>
        <SlidersHorizontal size={16} aria-hidden="true" />
      </button>}
      <div data-group-tools data-mobile-tools-open={mobileWorkspace || mobileToolsOpen} className={cn("flex items-center gap-2 border-b border-neutral-100 bg-white px-2 py-2 dark:border-border-subtle-dark dark:bg-surface-dark-canvas sm:gap-3 sm:py-3", hideTrading ? "flex-nowrap overflow-x-auto whitespace-nowrap [&>*]:shrink-0" : "flex-wrap")}>
        <div className={hideTrading ? "contents" : "grid w-full grid-cols-2 gap-2"}>
          {onSaveGroupSettings && (
            <button
              onClick={() => setShowRuleEditor(true)}
              title={t("settingsTitle")}
              aria-label={t("settingsAria", { title })}
              aria-expanded={showRuleEditor}
              className={cn(
                "min-h-11 min-w-11 sm:min-h-0 sm:min-w-0 flex items-center justify-center rounded-lg p-1.5 transition-colors",
                showRuleEditor
                  ? "bg-neutral-900/10 dark:bg-neutral-100/10 text-neutral-900 dark:text-neutral-100"
                  : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200 dark:bg-surface-dark-muted dark:text-neutral-200"
              )}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" /><span className="ml-1.5 text-xs font-medium">{t("settingsBtn")}</span>
            </button>
          )}
          {hideTrading ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-500 dark:bg-rose-900/20">
              <Heart className="w-3.5 h-3.5" /> {t("watchlist")}
            </span>
          ) : onToggleTrading ? (
            <button
              onClick={onToggleTrading}
              aria-pressed={tradingActive}
              className={cn(
                "min-h-11 sm:min-h-0 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors",
                tradingActive
                  ? "bg-emerald-700 text-white hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-700"
                  : "bg-neutral-200 text-neutral-500 hover:bg-neutral-300 dark:bg-surface-dark-muted dark:text-neutral-400"
              )}
            >
              <Power className="w-3.5 h-3.5" />
              {t("autoTrading", { state: tradingActive ? "ON" : "OFF" })}
            </button>
          ) : (
            <span className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold",
              tradingActive ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300" : "bg-neutral-100 text-neutral-400 dark:bg-surface-dark-muted"
            )}>
              <Power className="w-3.5 h-3.5" />
              {t("autoTrading", { state: tradingActive ? "ON" : "OFF" })}
            </span>
          )}
        </div>
        <div className="contents">
          {editing && (
            <input autoFocus value={editingName} onChange={e => onEditNameChange?.(e.target.value)} onBlur={onCommitRename}
              onKeyDown={e => { if (e.key === "Enter") onCommitRename?.(); }} aria-label={t("groupName")}
              className="min-h-11 w-full min-w-0 rounded-lg border border-neutral-300 bg-white px-2 text-base dark:border-surface-dark-elevated dark:bg-surface-dark-canvas sm:w-auto sm:text-sm" />
          )}
          {onStartRename && !editing && (
            <button onClick={onStartRename} aria-label={t("renameAria", { title })} className="flex min-h-11 items-center gap-1 text-xs text-neutral-500 dark:text-neutral-400 sm:min-h-0 hover:text-neutral-600 dark:hover:text-neutral-200">
              <Pencil className="w-3.5 h-3.5" />
              <span>{t("rename")}</span>
            </button>
          )}
          {showCheck && !collapsed && (
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-1 whitespace-nowrap text-xs font-bold text-neutral-500 dark:text-neutral-400 sm:min-h-0 sm:text-xs">
              <input
                type="checkbox"
                checked={allChecked}
                ref={(el) => { if (el) el.indeterminate = !allChecked && someChecked; }}
                onChange={() => onPickMany?.(sectionKey, selectableTickers, !allChecked)}
                className="h-3.5 w-3.5 rounded border-neutral-300 text-neutral-900 dark:text-neutral-100 focus:ring-neutral-500 dark:focus:ring-neutral-400"
              />
              {t("selectAll")}
            </label>
          )}
          {subtitle && <span className={cn("hidden text-xs text-neutral-400", !hideTrading && "sm:inline")}>{subtitle}</span>}
        </div>

        <div className="contents">
          {onDistributeBudget && (
            <button type="button" disabled={distributing || rows.length < 2 || tokenTotal <= 0}
              onClick={async () => {
                setDistributing(true);
                setDistributionError("");
                try { await onDistributeBudget(); }
                catch (error) { setDistributionError(error instanceof Error ? error.message : t("distributeFailed")); }
                finally { setDistributing(false); }
              }}
              title={t("distributeTitle")}
              className="inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-lg border border-neutral-200 px-2.5 text-xs font-bold text-neutral-600 disabled:opacity-40 dark:border-border-subtle-dark dark:text-neutral-300 sm:min-h-0 sm:py-1.5">
              <Equal size={14} />{distributing ? t("distributing") : t("distribute")}
            </button>
          )}
          {conditionChips && conditionChips.length > 0 && (
            <div className="hidden md:flex items-center gap-1">
              {conditionChips.map((c, i) => (
                <span key={i} className="rounded-full bg-neutral-900/10 dark:bg-neutral-100/10 px-2 py-0.5 text-xs tabular-nums text-neutral-900 dark:text-neutral-100">{c}</span>
              ))}
            </div>
          )}
          {onDelete && (
            <button onClick={onDelete} aria-label={t("deleteGroupAria", { title })} className="flex min-h-11 min-w-11 items-center justify-center rounded-lg p-1.5 text-neutral-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950 transition-colors sm:min-h-0 sm:min-w-0">
              <Trash2 className="w-4 h-4" /><span className="ml-1 text-xs">{t("deleteGroup")}</span>
            </button>
          )}
        </div>
      </div>

      {distributionError && <p role="alert" className="px-3 py-2 text-xs text-red-600 dark:text-red-400">{distributionError}</p>}
      {showRuleEditor && onSaveGroupSettings && (
        <GroupStrategyEditor
          mobile={mobileWorkspace}
          title={title}
          accountQuantRule={accountQuantRule}
          groupQuantRule={groupQuantRule}
          groupBudget={groupBudget}
          groupSide={groupSide}
          groupDca={groupDca}
          groupRebalancing={groupRebalancing}
          stocks={rows.map(row => ({ symbol: row.symbol, name: row.name }))}
          currency={currency}
          onPreview={onPreviewRebalancing}
          onAction={onAction}
          tradingActive={tradingActive}
          onApply={onSaveGroupSettings}
          onClose={() => setShowRuleEditor(false)}
        />
      )}

      {groupPlan && <details className="px-2"><summary className="min-h-11 cursor-pointer py-3 text-xs font-semibold">{t("groupPlanDetails")}</summary>{groupPlan}</details>}
      {!collapsed && (
        <>
        <p data-group-caption className="flex items-center gap-2 px-2 py-2 text-xs font-medium text-neutral-600 dark:text-neutral-300">{!mobileWorkspace && <ComponentNumber value={`${numberLabel}.${showRuleEditor && onSaveGroupSettings ? 3 : 2}`} />}{t("listCaption")}</p>
        <div className={cn("hidden relative overflow-x-auto", compactDesktop || mobileWorkspace ? "lg:block" : "md:block")}>
          <table data-group-stock-table className="w-full text-left text-[12px] border-collapse">
            <thead className="bg-neutral-50/80 text-neutral-500 dark:bg-surface-dark-card/50 dark:text-neutral-400">
              <tr>
                {showCheck && (
                  <th className="px-3 py-2.5 w-8">
                    <input
                      type="checkbox"
                      aria-label={t("selectGroupAll")}
                      title={t("selectGroupAll")}
                      checked={allChecked}
                      ref={(el) => { if (el) el.indeterminate = !allChecked && someChecked; }}
                      onChange={() => onPickMany?.(sectionKey, selectableTickers, !allChecked)}
                      className="h-4 w-4 rounded border-neutral-300 text-neutral-900 dark:text-neutral-100 focus:ring-neutral-500 dark:focus:ring-neutral-400"
                    />
                  </th>
                )}
                <th className="px-4 py-2.5 font-semibold uppercase tracking-wider">{t("colStock")}</th>
                <th className="px-4 py-2.5 font-semibold uppercase tracking-wider text-center">{t("colStatus")}</th>
                <th className="px-4 py-2.5 font-semibold uppercase tracking-wider text-center">PER / PBR</th>
                <th className="px-4 py-2.5 font-semibold uppercase tracking-wider">BPS / EPS</th>
                <th className="px-4 py-2.5 font-semibold uppercase tracking-wider">{t("colMarketCap")}</th>
                <th className="px-4 py-2.5 font-semibold uppercase tracking-wider text-center">{t("colNcav")}</th>
                <th className="px-4 py-2.5 font-semibold uppercase tracking-wider text-right">{t("colPoints")}</th>
                {showRefill && <th className="px-4 py-2.5 font-semibold uppercase tracking-wider text-right">{t("colRefill")}</th>}
                {onDeleteStock && <th className="px-4 py-2.5 w-10"></th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-border-subtle-dark">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={colSpan} className="py-12 text-center">
                    <div className="flex flex-col items-center gap-2 opacity-40">
                      <Search className="w-8 h-8" />
                      <p className="text-xs">{emptyText}</p>
                    </div>
                  </td>
                </tr>
              ) : (
                rows.map((row, idx) => (
                  <tr key={`${sectionKey}-${row.symbol}-${idx}`} className={cn(
                    "group transition-colors",
                    row.currentCursor ? "bg-blue-50 dark:bg-blue-950/50"
                    : isPicked(row.symbol) ? "bg-neutral-100 dark:bg-neutral-800/20" : "hover:bg-neutral-100/30 dark:hover:bg-neutral-800/10"
                  )}>
                    {showCheck && (
                      <td className="px-3 py-3">
                        <input
                          type="checkbox"
                          checked={isPicked(row.symbol)}
                          onChange={() => onTogglePick(sectionKey, row.symbol)}
                          className="h-4 w-4 rounded border-neutral-300 text-neutral-900 dark:text-neutral-100 focus:ring-neutral-500 dark:focus:ring-neutral-400"
                        />
                      </td>
                    )}
                    <td data-group-company className="px-4 py-3">
                      {row.currentCursor && <div className="mb-1"><TradingCursorBadge /></div>}
                      <button onClick={() => openDetail(row.raw)} title={compactDesktop ? row.name || row.symbol : undefined} className="flex items-center gap-2 group/btn min-w-0">
                        <div className="shrink-0 p-1.5 rounded-md bg-surface-canvas dark:bg-surface-dark-muted transition-all">
                          <TrendingUp className="w-3.5 h-3.5" />
                        </div>
                        <span className="flex min-w-0 flex-col items-start leading-tight">
                          {row.name ? (
                            <>
                              <span className="font-bold text-sm text-neutral-900 group-hover/btn:text-neutral-900 dark:text-neutral-100 transition-colors tracking-tight truncate max-w-[180px]">
                                {row.name}
                              </span>
                              <span className="text-xs text-neutral-400 tabular-nums tracking-wider">{row.symbol}</span>
                            </>
                          ) : (
                            <span className="font-bold text-sm text-neutral-900 group-hover/btn:text-neutral-900 dark:text-neutral-100 transition-colors tracking-tight">
                              {row.symbol}
                            </span>
                          )}
                        </span>
                        {row.isLiked && <Heart className="h-3.5 w-3.5 shrink-0 fill-current text-rose-500" role="img" aria-label={t("likedStock")} />}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <StatusBadge status={row.status} compact={compactDesktop} />
                      {!!row.groupNames?.length && (
                        <span className="mt-1 block text-xs font-semibold text-neutral-700 dark:text-neutral-300" aria-label={t("memberOf", { groups: row.groupNames.join(", ") })}>
                          {row.groupNames.join(" · ")}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div data-group-financial-pair className="flex flex-col items-center tabular-nums">
                        <span className="text-neutral-700 dark:text-neutral-300">{row.per ?? "-"}</span>
                        <span className="text-xs text-neutral-400">{row.pbr ?? "-"}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 tabular-nums leading-tight">
                      <div data-group-financial-pair className="flex flex-col">
                        <span className="font-bold text-neutral-700 dark:text-neutral-300">B: {row.bps?.toLocaleString() ?? "-"}</span>
                        <span className="text-xs text-neutral-400">E: {row.eps?.toLocaleString() ?? "-"}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-neutral-600 dark:text-neutral-400">
                      {eokText(row.marketCap || 0, locale, true)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={cn(
                        "inline-block px-2 py-0.5 rounded text-xs font-bold tabular-nums transition-colors",
                        Number(row.ncavRatio) > 1
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                          : "bg-surface-canvas text-neutral-500 dark:bg-surface-dark-muted dark:text-neutral-500"
                      )}>
                        {row.ncavRatio == null ? "-" : compactDesktop && Number.isFinite(Number(row.ncavRatio)) ? Number(row.ncavRatio).toFixed(2) : row.ncavRatio}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold text-neutral-900 dark:text-neutral-100">
                      {row.movable ? (
                        <div data-group-token-progress className="flex flex-col items-end gap-1">
                          <span>{row.token?.toLocaleString() ?? 0}</span>
                          {monthlyPerStock > 0 && (
                            <div className="w-16 h-1 rounded-full bg-neutral-100 dark:bg-surface-dark-muted overflow-hidden" title={t("budgetPct", { pct: Math.round(Math.min(1, (Number(row.token) || 0) / monthlyPerStock) * 100) })}>
                              <div className="h-full bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-full" style={{ width: `${Math.min(100, ((Number(row.token) || 0) / monthlyPerStock) * 100)}%` }} />
                            </div>
                          )}
                        </div>
                      ) : "-"}
                    </td>
                    {showRefill && (
                      <td className="px-4 py-3">
                        {row.movable ? (
                          <div data-group-token-actions className="flex justify-end gap-1.5 flex-wrap">
                            {tokenAmounts.map(amt => (
                              <div key={`indiv-${amt}`} className="flex items-center rounded-md border border-neutral-200 dark:border-border-subtle-dark bg-surface-card dark:bg-surface-dark-card overflow-hidden shadow-none">
                                <button onClick={() => doTokenPlusOne(amt, row.symbol)} aria-label={t("tokenAddAria", { name: row.name || row.symbol, amount: manText(amt, locale) })} className="px-2 py-1 hover:bg-[#f5f1eb] dark:hover:bg-surface-dark-muted text-xs font-bold border-r border-neutral-100 dark:border-border-subtle-dark">
                                  {manText(amt, locale)}
                                </button>
                                <button onClick={() => doTokenMinusOne(amt, row.symbol)} aria-label={t("tokenSubAria", { name: row.name || row.symbol, amount: manText(amt, locale) })} className="px-1.5 py-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950 transition-colors">
                                  <Minus className="w-3 h-3" />
                                </button>
                              </div>
                            ))}
                            {doTokenResetOne && Number(row.token) > 0 && (
                              <button onClick={() => doTokenResetOne(row.symbol)} title={t("tokenReset0")} className="flex items-center rounded-md border border-neutral-200 dark:border-border-subtle-dark bg-surface-card dark:bg-surface-dark-card px-1.5 py-1 text-neutral-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950 transition-colors">
                                <RotateCcw className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="block text-right text-neutral-300">-</span>
                        )}
                      </td>
                    )}
                    {onDeleteStock && (
                      <td className="px-2 py-3 text-right">
                        <button
                          onClick={() => { if (window.confirm(t("removeStockConfirm", { name: row.name || row.symbol }))) onDeleteStock(row.symbol); }}
                          data-group-remove
                          title={t("removeStock")}
                          aria-label={t("removeStockAria", { name: row.name || row.symbol })}
                          className="rounded-md p-1 text-neutral-300 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950 transition-colors"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div data-mobile-row-list data-mobile-selection-open={compactDesktop ? mobileToolsOpen : undefined} className={cn("divide-y divide-neutral-100/70 dark:divide-neutral-800/60", compactDesktop || mobileWorkspace ? "lg:hidden" : "md:hidden")}>
          {compactDesktop && rows.length > 0 && <div className={cn(balanceStyles.mobileStockColumns, balanceStyles.mobileColumns)}>
            {showCheck && <span data-mobile-select aria-hidden="true" className="w-11" />}
            <span>{t("mobileColStock")}</span><span>NCAV</span><span>{t("colPoints")}</span><span aria-hidden="true" />
          </div>}
          {rows.length === 0 ? (
            <div className="flex items-center gap-2 px-2.5 py-1.5 text-neutral-500 dark:text-neutral-400 sm:flex-col sm:py-10 sm:opacity-40">
              <Search className="hidden w-8 h-8 sm:block" />
              <p className="text-xs">{emptyText}</p>
            </div>
          ) : (
            rows.map((row, idx) => (
              <div
                key={`m-${sectionKey}-${row.symbol}-${idx}`}
                className={cn("flex items-start gap-1 px-2",
                  row.currentCursor ? "bg-blue-50 shadow-[inset_3px_0_0_0] shadow-blue-600 dark:bg-blue-950/50 dark:shadow-blue-400"
                    : isPicked(row.symbol) && "bg-neutral-100 dark:bg-neutral-800/20")}
              >
                {showCheck && <label data-mobile-select className="flex min-h-11 w-11 shrink-0 cursor-pointer items-center justify-center">
                  <input type="checkbox" aria-label={t("selectAria", { name: row.name || row.symbol })} checked={isPicked(row.symbol)} onChange={() => onTogglePick(sectionKey, row.symbol)} className="h-4 w-4 rounded border-neutral-300 text-neutral-900 dark:text-neutral-100 focus:ring-neutral-500 dark:focus:ring-neutral-400" />
                </label>}
                <details className="group/stock min-w-0 flex-1">
                  <summary className={balanceStyles.mobileStockRow}>
                    <span className={balanceStyles.mobileStockLabel}>
                      <span className="block text-sm font-bold">{row.name || row.symbol}</span>
                      <span className="block text-xs text-[var(--service-muted)]">
                        {row.name && row.name !== row.symbol && <>{row.symbol} · </>}
                        {row.currentCursor ? <b className="text-blue-700 dark:text-blue-300">{t("nextCursor")}</b> : row.status ? t(`status.${row.status.tone}.label`) : "—"}
                      </span>
                    </span>
                    <span className="text-right text-xs font-semibold">{row.ncavRatio != null && Number.isFinite(Number(row.ncavRatio)) ? Number(row.ncavRatio).toFixed(2) : "—"}</span>
                    <span className="text-right text-sm font-semibold">{row.movable ? Number(row.token ?? 0).toLocaleString("ko-KR") : "—"}</span>
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-neutral-400 transition-transform group-open/stock:rotate-180" aria-hidden="true" />
                  </summary>
                  <div className="pb-1.5 pt-1">
                    <div className="mb-2 flex items-start justify-between gap-2">
                      <button onClick={() => openDetail(row.raw)} className="min-w-0 text-left text-sm font-bold text-neutral-900 dark:text-neutral-100">
                        <span className="block break-words">{row.name || row.symbol}</span><span className="block text-xs font-normal text-neutral-500 dark:text-neutral-400">{t("viewDetail", { symbol: row.symbol })}</span>
                      </button>
                      <div className="flex shrink-0 items-center gap-1"><StatusBadge status={row.status} />
                        {onDeleteStock && <button onClick={() => { if (window.confirm(t("removeStockConfirm", { name: row.name || row.symbol }))) onDeleteStock(row.symbol); }} aria-label={t("removeStockAria", { name: row.name || row.symbol })} className="flex h-11 w-8 items-center justify-center rounded-md text-neutral-400 hover:text-red-500"><X className="h-3.5 w-3.5" /></button>}
                      </div>
                    </div>

                    {!!row.groupNames?.length && <p className="mb-1 text-xs text-[var(--service-muted)]">{t("memberOfLine", { groups: row.groupNames.join(" · ") })}</p>}
                    {row.isLiked && <p className="mb-1 text-xs text-[var(--service-muted)]">{t("likedStock")}</p>}
                    {row.status && <p className="mb-2 text-xs leading-relaxed text-neutral-600 dark:text-neutral-300">{t(`status.${row.status.tone}.description`)}</p>}

                <div className="mt-1.5 grid grid-cols-1 min-[480px]:grid-cols-2 gap-1">
                  <MiniStat label="PER/PBR" value={`${row.per ?? "-"} / ${row.pbr ?? "-"}`} />
                  <MiniStat label="BPS/EPS" value={`${row.bps?.toLocaleString() ?? "-"} / ${row.eps?.toLocaleString() ?? "-"}`} />
                  <MiniStat label={t("capShort")} value={(row.marketCap || 0).toLocaleString()} />
                  <MiniStat label="NCAV" value={row.ncavRatio ?? "-"} highlight={Number(row.ncavRatio) > 1} />
                </div>

                {row.movable && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1.5">
                    <span className="text-xs text-neutral-500 dark:text-neutral-400 flex items-center gap-2">
                      <span>{t("budget")} <b className="tabular-nums font-semibold text-neutral-900 dark:text-neutral-100">{row.token?.toLocaleString() ?? 0}</b></span>
                      {monthlyPerStock > 0 && (
                        <span className="w-14 h-1 rounded-full bg-neutral-100 dark:bg-surface-dark-muted overflow-hidden inline-block" title={t("budgetPct", { pct: Math.round(Math.min(1, (Number(row.token) || 0) / monthlyPerStock) * 100) })}>
                          <span className="block h-full bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-full" style={{ width: `${Math.min(100, ((Number(row.token) || 0) / monthlyPerStock) * 100)}%` }} />
                        </span>
                      )}
                    </span>
                    {showRefill && (
                      <div className="flex flex-wrap gap-1">
                        {tokenAmounts.map(amt => (
                          <div key={`m-indiv-${amt}`} className="flex items-center overflow-hidden rounded-md border border-neutral-200 dark:border-border-subtle-dark">
                            <button onClick={() => doTokenPlusOne(amt, row.symbol)} className="px-2.5 py-1.5 text-xs font-bold text-neutral-900 dark:text-neutral-100 active:bg-neutral-100 dark:active:bg-neutral-800/30">
                              +{manText(amt, locale)}
                            </button>
                            <button onClick={() => doTokenMinusOne(amt, row.symbol)} className="border-l border-neutral-200 px-2 py-1.5 text-red-500 active:bg-red-50 dark:border-border-subtle-dark dark:active:bg-red-950">
                              <Minus className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                        {doTokenResetOne && Number(row.token) > 0 && (
                          <button onClick={() => doTokenResetOne(row.symbol)} title={t("tokenReset")} className="flex items-center rounded-md border border-neutral-200 dark:border-border-subtle-dark bg-surface-card dark:bg-surface-dark-card px-2 py-1.5 text-neutral-400 active:text-red-500 active:bg-red-50 dark:active:bg-red-950">
                            <RotateCcw className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
                  </div>
                </details>
              </div>
            ))
          )}
        </div>
        </>
      )}
      </div>
    </section>
  );
}

function MiniStat({ label, value, highlight }: { label: string; value: React.ReactNode; highlight?: boolean }) {
  return (
    <div className="min-w-0 flex items-baseline justify-between gap-2 rounded-lg bg-surface-canvas px-2 py-1 dark:bg-surface-dark-card">
      <div className="shrink-0 text-xs font-semibold uppercase tracking-tight text-neutral-500 dark:text-neutral-400">{label}</div>
      <div className={cn("min-w-0 break-words text-right tabular-nums text-xs font-bold", highlight ? "text-emerald-600 dark:text-emerald-400" : "text-neutral-700 dark:text-neutral-300")}>
        {value}
      </div>
    </div>
  );
}

function StatItem({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 p-3 rounded-xl bg-[#fcfaf7] border border-neutral-100 dark:bg-surface-dark-card dark:border-border-subtle-dark">
      <div className="flex items-center gap-1.5 text-neutral-400 dark:text-neutral-500">
        {icon}
        <span className="text-xs font-semibold uppercase tracking-tight">{label}</span>
      </div>
      <p className="text-base tabular-nums font-semibold text-neutral-900 dark:text-neutral-100">{value}</p>
    </div>
  );
}

export default React.memo(StockListTable);
