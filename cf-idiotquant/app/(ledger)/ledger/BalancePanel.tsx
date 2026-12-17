"use client";


import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
    CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer,
    Tooltip, XAxis, YAxis,
} from "recharts";

import { cn } from "@/lib/utils";
import type { Locale } from "@/i18n/locales";
import { compactAxis, monthParams, wonIn } from "./format";
import {
    balancePoints, balanceItems, balanceTotals, carryChoices, mergeByName, netWorth, BALANCE_RANGES,
    type BalancePoint, type LedgerBalance, type BalanceItem, type CarryChoice,
} from "@/lib/features/ledger/balances";

const FIELD_LABEL_CLS =
    "text-[10px] font-black text-neutral-400 dark:text-neutral-500 uppercase tracking-widest";
const CARD_CLS =
    "bg-surface-card dark:bg-surface-dark-card border border-neutral-200 dark:border-border-subtle-dark rounded-2xl";

interface DraftItem {
    id: number;
    kind: BalanceItem["kind"];
    name: string;
    amount: string;
    rate: string;
}

type Translate = (key: string, values?: Record<string, string | number | ((chunks: React.ReactNode) => React.ReactNode)>) => string;

const monthTick = (t: Translate, m: string) =>
    (m.endsWith("-01") ? t("yearTick", monthParams(t, m)) : t("monthOnly", monthParams(t, m)));

const monthName = (t: Translate, m: string, from: string) =>
    (m.slice(0, 4) === from.slice(0, 4) ? t("monthOnly", monthParams(t, m)) : t("monthWithYear", monthParams(t, m)));

const SERIES = {
    assets: {
        key: "assets",
        cls: "text-[#2a78d6] dark:text-[#3987e5]", dot: "bg-[#2a78d6] dark:bg-[#3987e5]",
    },
    liabilities: {
        key: "liabilities",
        cls: "text-[#eb6834] dark:text-[#d95926]", dot: "bg-[#eb6834] dark:bg-[#d95926]",
    },
    net: {
        key: "net",
        cls: "text-[#1baf7a] dark:text-[#199e70]", dot: "bg-[#1baf7a] dark:bg-[#199e70]",
    },
} as const;

function seriesEndLabel(s: (typeof SERIES)[keyof typeof SERIES], lastIndex: number, offsetY: number | undefined, compact: (n: number) => string) {
    return function SeriesEndLabel(props: { x?: string | number; y?: string | number; index?: number; value?: string | number }) {
        const { x, y, index, value } = props;
        if (index !== lastIndex || x == null || y == null || value == null) return null;
        const nx = Number(x);
        const ny = Number(y);
        const ly = offsetY ?? ny;
        const nudged = Math.abs(ly - ny) > 2;
        return (
            <g className={s.cls}>
                <circle cx={nx} cy={ny} r={2.5} fill="currentColor" />
                {nudged && <line x1={nx + 3} y1={ny} x2={nx + 7} y2={ly} stroke="currentColor" strokeWidth={1} />}
                <text
                    data-end-label={s.key} data-natural-y={ny}
                    x={nx + (nudged ? 9 : 6)} y={ly} dy={4}
                    fill="currentColor" className="text-[10px] font-black tabular-nums"
                >
                    {compact(Number(value))}
                </text>
            </g>
        );
    };
}

function useEndLabelOffsets(ref: { current: HTMLDivElement | null }, points: BalancePoint[]) {
    const [offsets, setOffsets] = useState<Record<string, number>>({});
    useLayoutEffect(() => {
        const el = ref.current;
        if (!el) return;
        const MIN_GAP = 13;
        let raf = 0;
        const measure = () => {
            const items = Array.from(el.querySelectorAll<SVGTextElement>("text[data-end-label]"))
                .map(t => ({ key: t.dataset.endLabel!, y: Number(t.dataset.naturalY) }))
                .sort((a, b) => a.y - b.y);
            if (!items.length) return;
            for (let i = 1; i < items.length; i++) {
                if (items[i]!.y - items[i - 1]!.y < MIN_GAP) items[i]!.y = items[i - 1]!.y + MIN_GAP;
            }
            setOffsets((prev) => {
                if (items.every(it => prev[it.key] === it.y)) return prev;
                return Object.fromEntries(items.map(it => [it.key, it.y]));
            });
        };
        const scheduleMeasure = () => {
            cancelAnimationFrame(raf);
            raf = requestAnimationFrame(measure);
        };
        scheduleMeasure();
        const mo = new MutationObserver(scheduleMeasure);
        mo.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ["y"] });
        return () => { cancelAnimationFrame(raf); mo.disconnect(); };
    }, [ref, points]);
    return offsets;
}

function CompareLegend() {
    const t = useTranslations("ledger.balance");
    return (
        <div className="flex items-center gap-3">
            {Object.values(SERIES).map(s => (
                <span key={s.key} className="inline-flex items-center gap-1 text-[11px] font-black">
                    <span className={cn("inline-block h-2 w-2 rounded-full", s.dot)} />
                    <span className="text-neutral-500 dark:text-neutral-400">{t(s.key)}</span>
                </span>
            ))}
        </div>
    );
}

function CompareTooltip({ active, payload }: { active?: boolean; payload?: { payload: BalancePoint }[] }) {
    const t = useTranslations("ledger.balance");
    const locale = useLocale() as Locale;
    if (!active || !payload?.length) return null;
    const p = payload[0]!.payload;
    return (
        <div className="rounded-xl border border-neutral-200 dark:border-border-subtle-dark bg-surface-card dark:bg-surface-dark-card px-3 py-2 shadow-lg">
            <div className="text-[11px] font-black text-neutral-500 dark:text-neutral-400">{p.month}</div>
            {([
                [SERIES.net, p.net],
                [SERIES.assets, p.assets],
                [SERIES.liabilities, p.liabilities],
            ] as const).map(([s, v]) => (
                <div key={s.key} className="mt-0.5 flex items-center gap-1.5 text-[12px] font-bold tabular-nums">
                    <span className={cn("inline-block h-2 w-2 rounded-full", s.dot)} />
                    <span className="text-neutral-500 dark:text-neutral-400">{t(s.key)}</span>
                    <span className="ml-auto text-neutral-800 dark:text-neutral-100">{wonIn(v, locale)}</span>
                </div>
            ))}
        </div>
    );
}

export function BalancePanel({
    month, thisMonthKst, balances, mutating, range, onRange, onMonth, onSave, onClear,
}: {
    month: string;
    thisMonthKst: string;
    balances: LedgerBalance[];
    mutating: boolean;
    range: number;
    onRange: (months: number) => void;
    onMonth: (month: string) => void;
    onSave: (assets: number, liabilities: number, items: BalanceItem[]) => Promise<string | null>;
    onClear: () => void;
}) {
    const tl = useTranslations("ledger");
    const t = useTranslations("ledger.balance");
    const locale = useLocale() as Locale;
    const tx = tl as never as Translate;
    const won = (n: number) => wonIn(n, locale);
    const compact = (n: number) => compactAxis(n, locale);
    const points = useMemo(() => balancePoints(balances), [balances]);
    const thisMonth = balances.find(b => b.month === month) ?? null;
    const here = points.find(p => p.month === month) ?? null;
    const chartWrapRef = useRef<HTMLDivElement>(null);
    const labelOffsets = useEndLabelOffsets(chartWrapRef, points);

    const [open, setOpen] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);
    const nextId = useRef(0);
    const [previous, setPrevious] = useState({ month, thisMonth });
    const digits = (s: string) => s.replace(/[^\d]/g, "").slice(0, 15);
    const fmt = (s: string) => (s ? Number(s).toLocaleString("ko-KR") : "");
    const numOf = (s: string) => Number(s.replace(/[^\d]/g, "") || "0");
    const savedDraft = (): DraftItem[] => balanceItems(thisMonth).map((item, index) => ({
        ...item, id: index, amount: fmt(String(item.amount)),
        rate: item.rate == null ? "" : String(item.rate),
    }));
    const [draft, setDraft] = useState(savedDraft);
    const totals = balanceTotals(draft.map(item => ({ ...item, amount: numOf(item.amount), rate: null })));
    const updateItem = (id: number, patch: Partial<DraftItem>) =>
        setDraft(prev => prev.map(item => item.id === id ? { ...item, ...patch } : item));
    const resetDraft = () => {
        setDraft(savedDraft());
        setSaveError(null);
        setCarried(null);
    };
    const startEdit = () => {
        resetDraft();
        setOpen(true);
    };

    const source = balances.filter(b => b.month < month).sort((a, b) => b.month.localeCompare(a.month))[0] ?? null;
    const sourceItems = balanceItems(source);
    const sourceName = source ? monthName(tx, source.month, month) : "";
    const [pick, setPick] = useState<{ choices: CarryChoice[]; same: BalanceItem[]; on: Set<number> } | null>(null);
    const [carried, setCarried] = useState<number | null>(null);
    const [pickDragY, setPickDragY] = useState(0);
    const pickDragStart = useRef<number | null>(null);
    const draftItems = (rows: DraftItem[]): BalanceItem[] => rows.map(item => ({
        kind: item.kind, name: item.name, amount: numOf(item.amount),
        rate: item.rate.trim() === "" ? null : Number(item.rate),
    }));
    const openPick = (rows: DraftItem[]) => {
        const { choices, same } = carryChoices(sourceItems, draftItems(rows));
        setPick({ choices, same, on: new Set(choices.map((_, i) => i)) });
        setPickDragY(0);
    };
    const closePick = () => { setPick(null); setPickDragY(0); pickDragStart.current = null; };
    const applyPick = () => {
        if (!pick) return;
        const rows: DraftItem[] = pick.choices.filter((_, i) => pick.on.has(i)).map(({ item }) => ({
            id: --nextId.current, kind: item.kind, name: item.name,
            amount: fmt(String(item.amount)), rate: item.rate == null ? "" : String(item.rate),
        }));
        setDraft(prev => mergeByName(prev, rows));
        setCarried(rows.length);
        closePick();
    };
    useEffect(() => {
        if (!pick) return;
        const onKey = (ev: KeyboardEvent) => { if (ev.key === "Escape") closePick(); };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [pick]);

    if (previous.month !== month || previous.thisMonth !== thisMonth) {
        setPrevious({ month, thisMonth });
        resetDraft();
    }

    const save = async () => {
        setSaveError(null);
        const items: BalanceItem[] = [];
        for (const item of draft) {
            const rate = item.rate.trim() === "" ? null : Number(item.rate);
            if (!item.name.trim() || !item.amount.trim()) {
                setSaveError(t("errItems"));
                return;
            }
            if (rate !== null && (!Number.isFinite(rate) ||
                !/^-?\d+(\.\d+)?$/.test(item.rate) || (item.kind === "liability" && rate < 0))) {
                setSaveError(t("errRate"));
                return;
            }
            items.push({ kind: item.kind, name: item.name.trim(), amount: numOf(item.amount), rate });
        }
        if (totals.assets > 1e15 || totals.liabilities > 1e15) {
            setSaveError(t("errMax"));
            return;
        }
        const failed = await onSave(totals.assets, totals.liabilities, items);
        if (failed === null) setOpen(false);
        else setSaveError(failed);
    };

    return (
        <section className={CARD_CLS}>
            <div className="flex items-center justify-between px-4 pt-3 pb-2.5 border-b border-neutral-100 dark:border-border-subtle-dark">
                <h2 className={FIELD_LABEL_CLS}>{t("heading")}</h2>
                {!open && (
                    <button
                        type="button"
                        disabled={mutating}
                        onClick={() => {
                            startEdit();
                            if (!thisMonth && sourceItems.length) openPick([]);
                        }}
                        className="min-h-[34px] px-3 rounded-lg border border-neutral-200 dark:border-border-subtle-dark text-[11px] font-black text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-surface-dark-muted transition-colors"
                    >
                        {thisMonth ? t("edit") : sourceItems.length ? t("continueFrom", { source: sourceName }) : t("writeThis")}
                    </button>
                )}
            </div>

            {open ? (
                <div className="px-4 py-3.5 flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                        <label htmlFor="bal-month" className={FIELD_LABEL_CLS}>{t("whichMonth")}</label>
                        <input
                            id="bal-month" type="month"
                            value={month}
                            max={thisMonthKst}
                            disabled={mutating}
                            onChange={(e) => { if (e.target.value) onMonth(e.target.value); }}
                            className="px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-border-subtle-dark bg-surface-canvas dark:bg-surface-dark-canvas text-[13px] font-bold tabular-nums text-neutral-800 dark:text-neutral-100"
                        />
                    </div>
                    {sourceItems.length > 0 && (
                        <div className="flex items-center justify-between gap-2">
                            <p className="text-[11px] text-neutral-500 dark:text-neutral-400" aria-live="polite">
                                {carried === null
                                    ? <>{t("carryHint", { source: sourceName })}</>
                                    : <>{t.rich("carried", { source: sourceName, count: carried, b: (chunks) => <b className="font-black">{chunks}</b> })}</>}
                            </p>
                            <button
                                type="button" disabled={mutating} onClick={() => openPick(draft)}
                                className="shrink-0 min-h-[36px] px-3 rounded-lg border-2 border-brand text-xs font-black text-brand-ink disabled:opacity-40"
                            >
                                {t("applySource", { source: sourceName })}
                            </button>
                        </div>
                    )}
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                        {t.rich("endOfMonth", { b: (chunks) => <b className="font-black">{chunks}</b> })}
                    </p>
                    <fieldset disabled={mutating} className="flex flex-col gap-4 disabled:opacity-60">
                        {(["asset", "liability"] as const).map(kind => {
                            const label = kind === "asset" ? t("assets") : t("liabilities");
                            const rateLabel = kind === "asset" ? t("rateAsset") : t("rateLiability");
                            return (
                                <div key={kind} className="flex flex-col gap-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <h3 className={FIELD_LABEL_CLS}>{label} · {won(kind === "asset" ? totals.assets : totals.liabilities)}</h3>
                                        <button type="button" disabled={draft.length >= 200}
                                            onClick={() => {
                                                const id = --nextId.current;
                                                setDraft(prev => [...prev, { id, kind, name: "", amount: "", rate: "" }]);
                                            }}
                                            className="min-h-[36px] px-3 rounded-lg border border-neutral-200 dark:border-border-subtle-dark text-xs font-bold text-brand-ink">
                                            {t("addItem", { label })}
                                        </button>
                                    </div>
                                    {draft.filter(item => item.kind === kind).map((item, index) => (
                                        <div key={item.id} className="grid grid-cols-2 gap-2 rounded-xl border border-neutral-200 dark:border-border-subtle-dark bg-surface-canvas dark:bg-surface-dark-canvas p-3">
                                            <label className="col-span-2 text-[11px] font-bold text-neutral-500">
                                                {t("itemName", { label })}
                                                <input type="text" maxLength={80} value={item.name}
                                                    placeholder={kind === "asset" ? t("placeholderAsset") : t("placeholderLiability")}
                                                    onChange={e => updateItem(item.id, { name: e.target.value })}
                                                    className="mt-1 w-full min-w-0 rounded-lg border border-neutral-200 dark:border-border-subtle-dark bg-surface-card dark:bg-surface-dark-card p-2 text-sm text-neutral-900 dark:text-white" />
                                            </label>
                                            <label className="min-w-0 text-[11px] font-bold text-neutral-500">
                                                {t("amountWon")}
                                                <input type="text" inputMode="numeric" autoComplete="off" placeholder="0" value={item.amount}
                                                    onChange={e => updateItem(item.id, { amount: fmt(digits(e.target.value)) })}
                                                    onFocus={e => e.currentTarget.select()}
                                                    className="mt-1 w-full min-w-0 rounded-lg border border-neutral-200 dark:border-border-subtle-dark bg-surface-card dark:bg-surface-dark-card p-2 text-right text-sm tabular-nums text-neutral-900 dark:text-white" />
                                            </label>
                                            <label className="min-w-0 text-[11px] font-bold text-neutral-500">
                                                {rateLabel}
                                                <input type="text" inputMode={kind === "asset" ? "text" : "decimal"} autoComplete="off" placeholder={t("optional")} value={item.rate}
                                                    onChange={e => updateItem(item.id, { rate: e.target.value })}
                                                    className="mt-1 w-full min-w-0 rounded-lg border border-neutral-200 dark:border-border-subtle-dark bg-surface-card dark:bg-surface-dark-card p-2 text-right text-sm tabular-nums text-neutral-900 dark:text-white" />
                                            </label>
                                            <button type="button" aria-label={t("deleteAria", { label, index: index + 1, name: item.name })}
                                                onClick={() => setDraft(prev => prev.filter(row => row.id !== item.id))}
                                                className="col-span-2 min-h-[36px] justify-self-end px-2 text-xs font-bold text-red-600 dark:text-red-400">{t("deleteItem")}</button>
                                        </div>
                                    ))}
                                    {!draft.some(item => item.kind === kind) && <p className="text-xs text-neutral-400">{t("addPrompt", { label })}</p>}
                                </div>
                            );
                        })}
                    </fieldset>
                    <p className="text-[11px] text-neutral-500">{t("rateNote")}</p>
                    <div className="flex items-baseline justify-between px-1">
                        <span className={FIELD_LABEL_CLS}>{t("net")}</span>
                        <span className={cn(
                            "text-[17px] font-black tabular-nums",
                            netWorth(totals) < 0 ? "text-red-600 dark:text-red-400" : "text-brand-ink",
                        )}>
                            {won(netWorth(totals))}
                        </span>
                    </div>
                    {saveError && (
                        <p role="alert" className="text-xs font-bold text-red-600 dark:text-red-400">
                            {t("saveFailed", { error: saveError })}
                        </p>
                    )}
                    <div className="flex gap-2">
                        <button
                            type="button" disabled={mutating} onClick={() => { setOpen(false); setSaveError(null); }}
                            className="min-h-[44px] px-4 rounded-xl border border-neutral-200 dark:border-border-subtle-dark text-[13px] font-black text-neutral-500"
                        >
                            {t("giveUp")}
                        </button>
                        {thisMonth && (
                            <button
                                type="button"
                                onClick={() => { onClear(); setOpen(false); }}
                                disabled={mutating}
                                className="min-h-[44px] px-4 rounded-xl border border-neutral-200 dark:border-border-subtle-dark text-[13px] font-black text-red-600 disabled:opacity-40"
                            >
                                {t("erase")}
                            </button>
                        )}
                        <button
                            type="button" onClick={save} disabled={mutating}
                            className="service-button flex-1 min-h-[44px] bg-brand text-brand-on text-[13px] font-black disabled:opacity-40"
                        >
                            {mutating ? tl("saving") : tl("save")}
                        </button>
                    </div>
                </div>
            ) : thisMonth ? (
                <div className="px-4 pt-3.5 pb-3 text-center border-b border-neutral-100 dark:border-border-subtle-dark">
                    <div className={FIELD_LABEL_CLS}>{t("net")}</div>
                    <div className={cn(
                        "mt-0.5 text-[27px] font-black tracking-[-0.03em] tabular-nums",
                        netWorth(thisMonth) < 0 ? "text-red-600 dark:text-red-400" : "text-brand-ink",
                    )}>
                        {won(netWorth(thisMonth))}
                    </div>
                    <div className="mt-1 text-[11px] font-bold text-neutral-400 dark:text-neutral-500 tabular-nums">
                        {t("summary", { assets: compact(thisMonth.assets), liabilities: compact(thisMonth.liabilities) })}
                        {here?.delta != null && (
                            <>{t.rich("vsPrev", {
                                delta: `${here.delta > 0 ? "+" : here.delta < 0 ? "−" : ""}${compact(Math.abs(here.delta))}`,
                                b: (chunks) => <b className={cn(
                                    "font-black",
                                    here.delta! < 0 ? "text-red-600 dark:text-red-400" : "text-brand-ink",
                                )}>{chunks}</b>,
                            })}</>
                        )}
                    </div>
                    {balanceItems(thisMonth).length > 0 && (
                        <ul className="mt-3 space-y-2 text-left text-xs">
                            {balanceItems(thisMonth).map((item, index) => (
                                <li key={index} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-neutral-100 dark:border-border-subtle-dark pt-2">
                                    <span className="min-w-0 break-all text-neutral-600 dark:text-neutral-300">{t("itemKind", { kind: item.kind === "asset" ? t("assets") : t("liabilities"), name: item.name })}</span>
                                    <span className="tabular-nums text-neutral-800 dark:text-neutral-100">
                                        {t("itemLine", { amount: won(item.amount), rateLabel: item.kind === "asset" ? t("rateAssetShort") : t("rateLiabilityShort"), rate: item.rate == null ? t("notEntered") : `${item.rate}%` })}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            ) : (
                <div className="px-4 py-5 text-center text-xs text-neutral-400 dark:text-neutral-500">
                    {t("emptyMonth")}
                </div>
            )}

            {points.length >= 2 && (
                <div className="px-2 pt-3 pb-2">
                    <div className="px-2 pb-1 flex items-center justify-between gap-2">
                        <h3 className={FIELD_LABEL_CLS}>{t("chartTitle")}</h3>
                        <div className="flex rounded-lg border border-neutral-200 dark:border-border-subtle-dark overflow-hidden">
                            {BALANCE_RANGES.map(r => (
                                <button
                                    key={r.months}
                                    type="button"
                                    onClick={() => onRange(r.months)}
                                    aria-pressed={range === r.months}
                                    className={cn(
                                        "px-2.5 min-h-[30px] text-[11px] font-black transition-colors",
                                        range === r.months
                                            ? "bg-brand text-brand-on"
                                            : "bg-surface-card dark:bg-surface-dark-card text-neutral-500 hover:bg-neutral-50 dark:hover:bg-surface-dark-muted",
                                    )}
                                >
                                    {t(`range.m${r.months}` as "range.m12")}
                                </button>
                            ))}
                        </div>
                    </div>
                    <div ref={chartWrapRef}>
                        <ResponsiveContainer width="100%" height={192}>
                            <LineChart data={points} margin={{ top: 6, right: 44, bottom: 0, left: 8 }}>
                                <CartesianGrid vertical={false} stroke="currentColor"
                                    className="text-neutral-200 dark:text-neutral-700" />
                                <XAxis
                                    dataKey="month" tickFormatter={(m: string) => monthTick(tx, m)}
                                    tickLine={false} axisLine={false} interval="preserveStartEnd"
                                    tick={{ fontSize: 10, fontWeight: 600 }}
                                    className="text-neutral-400 dark:text-neutral-500"
                                />
                                <YAxis
                                    tickFormatter={compact} width={44}
                                    tickLine={false} axisLine={false}
                                    tick={{ fontSize: 10, fontWeight: 600 }}
                                    className="text-neutral-400 dark:text-neutral-500"
                                />
                                <ReferenceLine y={0} stroke="currentColor"
                                    className="text-neutral-300 dark:text-neutral-600" />
                                <Tooltip content={<CompareTooltip />} />
                                <Legend verticalAlign="top" align="right" height={24} content={<CompareLegend />} />
                                {(Object.values(SERIES)).map(s => (
                                    <Line
                                        key={s.key}
                                        dataKey={s.key}
                                        stroke="currentColor" className={s.cls}
                                        strokeWidth={2} dot={false} isAnimationActive={false}
                                        label={seriesEndLabel(s, points.length - 1, labelOffsets[s.key], compact)}
                                    />
                                ))}
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            )}

            {pick && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
                    <div
                        className="absolute inset-0 bg-neutral-900/45" aria-hidden onClick={closePick}
                        style={pickDragY ? { opacity: Math.max(0, 1 - pickDragY / 260) } : undefined}
                    />
                    <div
                        role="dialog" aria-modal="true" aria-labelledby="carry-title"
                        style={pickDragY ? { transform: `translateY(${pickDragY}px)`, transition: "none" } : undefined}
                        className="relative w-full sm:max-w-md max-h-[92dvh] sm:max-h-[80dvh] flex flex-col bg-surface-card dark:bg-surface-dark-card border-t sm:border border-neutral-200 dark:border-border-subtle-dark rounded-t-3xl sm:rounded-2xl shadow-2xl transition-transform duration-200"
                    >
                        <div
                            className="px-4 pt-2 touch-none select-none sm:touch-auto"
                            onPointerDown={(e) => {
                                if (window.matchMedia("(min-width: 640px)").matches) return;
                                pickDragStart.current = e.clientY;
                                e.currentTarget.setPointerCapture(e.pointerId);
                            }}
                            onPointerMove={(e) => {
                                if (pickDragStart.current !== null) setPickDragY(Math.max(0, e.clientY - pickDragStart.current));
                            }}
                            onPointerUp={() => {
                                if (pickDragStart.current === null) return;
                                pickDragStart.current = null;
                                if (pickDragY > 90) closePick();
                                else setPickDragY(0);
                            }}
                            onPointerCancel={() => { pickDragStart.current = null; setPickDragY(0); }}
                        >
                            <div className="sm:hidden w-9 h-1 rounded-full bg-neutral-200 dark:bg-surface-dark-muted mx-auto mt-1 mb-3" aria-hidden />
                            <div className="flex items-baseline justify-between gap-3 pb-2">
                                <h2 id="carry-title" className="text-[15px] font-black tracking-[-0.02em] text-neutral-900 dark:text-white">
                                    {t("applySource", { source: sourceName })}
                                </h2>
                                <span className="text-xs text-neutral-500 dark:text-neutral-400">{t("pickTitle", monthParams(tx, month))}</span>
                            </div>
                        </div>
                        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4">
                            {pick.choices.length === 0 && (
                                <p className="py-6 text-center text-xs text-neutral-500">{t("allSame", { source: sourceName })}</p>
                            )}
                            {(["asset", "liability"] as const).map((kind, k) => {
                                const rows = pick.choices.map((c, i) => [c, i] as const).filter(([c]) => c.item.kind === kind);
                                if (!rows.length) return null;
                                const allOn = pick.on.size === pick.choices.length;
                                return (
                                    <div key={kind}>
                                        <div className="flex items-center justify-between pt-2.5 pb-1">
                                            <h3 className={FIELD_LABEL_CLS}>{kind === "asset" ? t("assets") : t("liabilities")}</h3>
                                            {k === 0 || !pick.choices.some(c => c.item.kind === "asset") ? (
                                                <button
                                                    type="button"
                                                    onClick={() => setPick({ ...pick, on: allOn ? new Set() : new Set(pick.choices.map((_, i) => i)) })}
                                                    className="min-h-[32px] text-xs font-black text-brand-ink"
                                                >
                                                    {allOn ? t("deselectAll") : t("selectAll")}
                                                </button>
                                            ) : null}
                                        </div>
                                        {rows.map(([c, i]) => (
                                            <label key={i} className="flex items-center gap-3 min-h-[52px] py-1.5 border-t border-neutral-100 dark:border-border-subtle-dark cursor-pointer">
                                                <input
                                                    type="checkbox" checked={pick.on.has(i)}
                                                    onChange={() => {
                                                        const on = new Set(pick.on);
                                                        if (on.has(i)) on.delete(i); else on.add(i);
                                                        setPick({ ...pick, on });
                                                    }}
                                                    className="h-5 w-5 shrink-0 accent-brand"
                                                />
                                                <span className="flex-1 min-w-0">
                                                    <span className="block break-all text-sm text-neutral-800 dark:text-neutral-100">{c.item.name}</span>
                                                    <span className="block text-[11px] font-bold text-neutral-400">
                                                        {c.current ? t("differs") : t("newItem")}
                                                        {c.item.rate != null && ` · ${kind === "asset" ? t("rateAssetShort") : t("rateLiabilityShort")} ${c.item.rate}%`}
                                                    </span>
                                                </span>
                                                <span className="text-right tabular-nums">
                                                    <span className="block text-sm font-black text-neutral-900 dark:text-white">{c.item.amount.toLocaleString("ko-KR")}</span>
                                                    {c.current && (
                                                        <span className="block text-[11px] font-bold text-neutral-400">{t("current", { amount: c.current.amount.toLocaleString("ko-KR") })}</span>
                                                    )}
                                                </span>
                                            </label>
                                        ))}
                                    </div>
                                );
                            })}
                            {pick.same.length > 0 && (
                                <p className="pt-2 pb-3 text-[11px] text-neutral-400">
                                    {t("sameItems", { source: sourceName, count: pick.same.length, names: pick.same.map(s => s.name).join(", ") })}
                                </p>
                            )}
                        </div>
                        <div className="flex gap-2 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-4 border-t border-neutral-100 dark:border-border-subtle-dark">
                            <button
                                type="button" onClick={closePick}
                                className="min-h-[48px] px-4 rounded-xl border border-neutral-200 dark:border-border-subtle-dark text-[13px] font-black text-neutral-500"
                            >
                                {tl("close")}
                            </button>
                            <button
                                type="button" onClick={applyPick} disabled={pick.on.size === 0}
                                className="service-button flex-1 min-h-[48px] bg-brand text-brand-on text-[13px] font-black disabled:opacity-40"
                            >
                                {t("applySelected", { count: pick.on.size })}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </section>
    );
}
