"use client";

import { useClientQuery } from "@/lib/utils/clientQuery";
import { PageSearch } from "@/components/page-search";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useState, useCallback, useRef } from "react";
import {
  Plus, Trash2, RefreshCw, AlertCircle, BookOpen,
  ChevronLeft, ChevronRight, Edit3, Check, X, Filter,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { PageHeader, PAGE_WIDTH } from "@/components/pageHeader";
import {
  fetchTickerMap, upsertTickerMap, deleteTickerMap,
  type TickerRow, type TickerMapMeta,
} from "@/lib/features/algorithmTrade/tickerMapAPI";

const COUNTRY_OPTIONS = [
  { value: "KR", label: "kr" },
  { value: "US", label: "us" },
  { value: "all", label: "all" },
] as const;

const SOURCE_OPTIONS = [
  { value: "all", label: "all" },
  { value: "hardcoded", label: "hardcoded" },
  { value: "overrides", label: "overridesOnly" },
] as const;

const PAGE_LIMIT = 50;

export default function TickerMapPage() {
  const t = useTranslations("admin.tickerMap");
  const { data: session, status } = useSession();
  const isAdmin = (session?.user as any)?.role === "admin";

  const [country, setCountry] = useState("KR");
  const [source, setSource] = useState<"all" | "hardcoded" | "overrides">("all");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [addTicker, setAddTicker] = useState("");
  const [addName, setAddName] = useState("");
  const [addCountry, setAddCountry] = useState("KR");
  const [addLoading, setAddLoading] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  const [editingTicker, setEditingTicker] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editLoading, setEditLoading] = useState(false);

  const [deletingTicker, setDeletingTicker] = useState<string | null>(null);

  // US base list cached in ref (ticker → name map, loaded once)
  const usBaseRef = useRef<Map<string, string> | null>(null);
  const [usBaseLoading, setUsBaseLoading] = useState(false);

  const getUsBase = useCallback(async (): Promise<Map<string, string>> => {
    if (usBaseRef.current !== null) return usBaseRef.current;
    setUsBaseLoading(true);
    try {
      const [nasdaq, nyse, amex] = await Promise.all([
        fetch("/data/usStockSymbols/nasdaq_full_tickers.json").then(r => r.json()),
        fetch("/data/usStockSymbols/nyse_full_tickers.json").then(r => r.json()),
        fetch("/data/usStockSymbols/amex_full_tickers.json").then(r => r.json()),
      ]);
      const map = new Map<string, string>();
      for (const arr of [nasdaq, nyse, amex]) {
        for (const item of arr) {
          if (item.symbol && item.name) map.set(item.symbol, item.name);
        }
      }
      usBaseRef.current = map;
      return map;
    } catch {
      usBaseRef.current = new Map();
      return usBaseRef.current;
    } finally {
      setUsBaseLoading(false);
    }
  }, []);

  const load = useCallback(async () => {
    if (country === "US") {
      // Client-side: merge JSON base list + D1 overrides
      const [baseMap, overridesRes] = await Promise.all([
        getUsBase(),
        fetchTickerMap({ country: "US", source: "overrides", limit: 500, page: 1 }),
      ]);
      const overrideMap = new Map(overridesRes.data.map((o: TickerRow) => [o.ticker, o]));

      let items: TickerRow[] = [];

      if (source === "all" || source === "hardcoded") {
        for (const [ticker, name] of baseMap) {
          const override = overrideMap.get(ticker);
          items.push({
            ticker,
            name: override ? override.name : name,
            country: "US",
            source: "hardcoded",
            has_override: !!override,
          });
        }
      }

      if (source === "all" || source === "overrides") {
        for (const override of overridesRes.data) {
          if (!baseMap.has(override.ticker)) {
            items.push(override);
          }
        }
      }

      const lq = q.trim().toLowerCase();
      if (lq) {
        items = items.filter(
          item => item.ticker.toLowerCase().includes(lq) || item.name.toLowerCase().includes(lq)
        );
      }

      const total = items.length;
      const offset = (page - 1) * PAGE_LIMIT;
      return {
        data: items.slice(offset, offset + PAGE_LIMIT),
        meta: { total, page, limit: PAGE_LIMIT, pages: Math.ceil(total / PAGE_LIMIT) || 1 },
      };
    }
    return fetchTickerMap({ country, q: q || undefined, page, limit: PAGE_LIMIT, source });
  }, [country, q, source, page, getUsBase]);

  const enabled = status !== "loading" && isAdmin;
  const { result } = useClientQuery(enabled ? load : null, refresh);
  const [lastResult, setLastResult] = useState<{ data: TickerRow[]; meta: TickerMapMeta }>();
  if (result?.data && lastResult !== result.data) setLastResult(result.data);
  const rows = lastResult?.data ?? [];
  const meta = lastResult?.meta ?? { total: 0, page: 1, limit: PAGE_LIMIT, pages: 1 };
  const loading = enabled && !result;
  const error = actionError ?? (result?.error ? (result.error instanceof Error ? result.error.message : t("loadFailed")) : null);

  const reload = () => {
    setActionError(null);
    setRefresh(value => value + 1);
  };
  const handleSearch = (value: string) => {
    setQ(value);
    setPage(1);
    reload();
  };

  const handleAdd = async () => {
    if (!addTicker.trim() || !addName.trim()) {
      setAddError(t("addRequired"));
      return;
    }
    setAddLoading(true);
    setAddError(null);
    try {
      await upsertTickerMap(addTicker.trim().toUpperCase(), addName.trim(), addCountry);
      setAddTicker("");
      setAddName("");
      setShowAddForm(false);
      reload();
    } catch (e: any) {
      setAddError(e.message);
    } finally {
      setAddLoading(false);
    }
  };

  const handleEditSave = async (ticker: string) => {
    if (!editName.trim()) return;
    setEditLoading(true);
    try {
      const row = rows.find(r => r.ticker === ticker);
      await upsertTickerMap(ticker, editName.trim(), row?.country ?? "KR");
      setEditingTicker(null);
      reload();
    } catch (e: any) {
      setActionError(e.message);
    } finally {
      setEditLoading(false);
    }
  };

  const handleDelete = async (ticker: string) => {
    try {
      await deleteTickerMap(ticker);
      setDeletingTicker(null);
      reload();
    } catch (e: any) {
      setActionError(e.message);
    }
  };

  function changePage(value: number) {
    setActionError(null);
    setPage(value);
  }

  if (status === "loading") {
    return <div className="flex items-center justify-center min-h-[60vh] text-sm text-neutral-600 dark:text-neutral-300">{t("checkingAccess")}</div>;
  }

  const isClientPaginated = country === "US";

  return (
    <div className="min-h-screen bg-surface-canvas dark:bg-surface-dark-canvas">
      <PageHeader
        width="content"
        icon={<BookOpen size={18} />}
        title={t("title")}
        mobileTitleInNavigation
        meta={t("meta")}
        primaryAction={isAdmin && (
          <button
            onClick={() => { setShowAddForm(v => !v); setAddError(null); }}
            aria-label={t("addOverride")}
            className="flex min-h-11 items-center gap-1.5 px-3.5 py-2 bg-brand text-brand-on rounded-[var(--radius-control)] text-sm font-semibold hover:bg-brand-hover transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink"
          >
            <Plus size={14} /><span className="hidden sm:inline">{t("add")}</span>
          </button>
        )}
      />
      <main className={cn(PAGE_WIDTH.data, "service-content flex flex-col gap-5")}>

        {isAdmin && showAddForm && (
          <div className="bg-surface-card dark:bg-surface-dark-card border border-brand/30 rounded-2xl p-4 space-y-3">
            <p className="text-xs font-black text-neutral-500 uppercase tracking-wider">{t("addNew")}</p>
            <div className="flex flex-wrap gap-2">
              <input
                value={addTicker}
                onChange={e => setAddTicker(e.target.value.toUpperCase())}
                placeholder={t("tickerPlaceholder")}
                className="min-h-11 flex-1 min-w-[120px] px-3 py-2 bg-surface-canvas dark:bg-surface-dark-canvas border border-neutral-200 dark:border-border-subtle-dark rounded-[var(--radius-control)] text-base font-mono focus:outline-none focus:ring-2 focus:ring-brand-ink dark:text-white"
              />
              <input
                value={addName}
                onChange={e => setAddName(e.target.value)}
                placeholder={t("namePlaceholder")}
                className="min-h-11 flex-1 min-w-[160px] px-3 py-2 bg-surface-canvas dark:bg-surface-dark-canvas border border-neutral-200 dark:border-border-subtle-dark rounded-[var(--radius-control)] text-base focus:outline-none focus:ring-2 focus:ring-brand-ink dark:text-white"
              />
              <select
                value={addCountry}
                onChange={e => setAddCountry(e.target.value)}
                className="min-h-11 px-3 py-2 bg-surface-canvas dark:bg-surface-dark-canvas border border-neutral-200 dark:border-border-subtle-dark rounded-[var(--radius-control)] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-ink dark:text-white"
              >
                <option value="KR">{t("country.kr")}</option>
                <option value="US">{t("country.us")}</option>
              </select>
              <button
                onClick={handleAdd}
                disabled={addLoading}
                className="flex min-h-11 items-center gap-1 px-3 py-2 bg-brand text-brand-on rounded-[var(--radius-control)] text-sm font-semibold hover:bg-brand-hover disabled:opacity-50 transition-colors"
              >
                {addLoading ? <RefreshCw size={12} className="animate-spin" /> : <Check size={12} />} {t("save")}
              </button>
              <button
                onClick={() => { setShowAddForm(false); setAddError(null); }}
                aria-label={t("closeAddForm")}
                className="flex min-h-11 min-w-11 items-center justify-center px-3 py-2 bg-neutral-100 dark:bg-surface-dark-muted text-neutral-600 dark:text-neutral-300 rounded-[var(--radius-control)] text-sm font-semibold hover:bg-neutral-200 dark:hover:bg-surface-dark-elevated transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-ink"
              >
                <X size={12} />
              </button>
            </div>
            {addError && <p className="text-xs text-rose-500 font-bold">{addError}</p>}
          </div>
        )}

        <div className="flex flex-wrap gap-2 items-center">
          <div className="flex rounded-xl border border-neutral-200 dark:border-border-subtle-dark overflow-hidden">
            {COUNTRY_OPTIONS.map(opt => (
              <button
                key={opt.value}
                onClick={() => {
                  if (opt.value !== country && (opt.value === "KR" || opt.value === "US")) {
                    setAddCountry(opt.value);
                  }
                  setCountry(opt.value);
                  changePage(1);
                }}
                className={cn(
                  "min-h-[44px] min-w-[44px] flex-1 px-3 py-1.5 text-xs font-black transition-colors",
                  country === opt.value
                    ? "bg-brand text-brand-on"
                    : "bg-surface-card dark:bg-surface-dark-card text-neutral-500 hover:bg-neutral-50 dark:hover:bg-surface-dark-muted"
                )}
              >{t(`country.${opt.label}`)}</button>
            ))}
          </div>

          <div className="flex items-center gap-1 text-xs text-neutral-600 dark:text-neutral-300">
            <Filter size={11} />
            {SOURCE_OPTIONS.map(opt => (
              <button
                key={opt.value}
                onClick={() => { setSource(opt.value); changePage(1); }}
                className={cn(
                  "min-h-[44px] min-w-[44px] flex-1 px-2.5 py-1 rounded-[var(--radius-control)] text-sm font-semibold transition-colors",
                  source === opt.value
                    ? "bg-neutral-900 dark:bg-white text-white dark:text-neutral-900"
                    : "bg-neutral-100 dark:bg-surface-dark-muted text-neutral-500 hover:bg-neutral-200 dark:hover:bg-surface-dark-elevated"
                )}
              >{t(`source.${opt.label}`)}</button>
            ))}
          </div>

          <PageSearch purpose="ticker-map" label={t("searchLabel")} market={country === "KR" || country === "US" ? country : undefined} onSelect={handleSearch} />
          {q && <button type="button" onClick={() => handleSearch("")} className="min-h-11 px-2 text-xs text-neutral-500">{t("clearSearch", { query: q })}</button>}

          <button
            onClick={reload}
            disabled={loading}
            aria-label={t("refreshList")}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius-control)] bg-neutral-100 dark:bg-surface-dark-muted text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-surface-dark-elevated transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-ink"
          >
            <RefreshCw size={13} className={(loading || usBaseLoading) ? "animate-spin" : ""} />
          </button>

          <span className="text-xs font-mono text-neutral-600 dark:text-neutral-300 ml-auto">
            {usBaseLoading ? t("loadingUs") : t("total", { count: meta.total.toLocaleString() })}
            {isClientPaginated && !usBaseLoading && (
              <span className="ml-1 text-neutral-300 dark:text-neutral-600">{t("clientFilter")}</span>
            )}
          </span>
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800 rounded-xl text-xs text-rose-600 dark:text-rose-400">
            <AlertCircle size={13} /> {error}
          </div>
        )}

        <div className="bg-surface-card dark:bg-surface-dark-card border border-neutral-200 dark:border-border-subtle-dark rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-neutral-100 dark:border-border-subtle-dark">
                  <th className="px-4 py-3 text-left text-xs font-semibold text-neutral-600 dark:text-neutral-300 uppercase tracking-wide">{t("colTicker")}</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-neutral-600 dark:text-neutral-300 uppercase tracking-wide">{t("colName")}</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-neutral-600 dark:text-neutral-300 uppercase tracking-wide">{t("colCountry")}</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-neutral-600 dark:text-neutral-300 uppercase tracking-wide">{t("colSource")}</th>
                  {isAdmin && <th className="px-4 py-3 text-center text-xs font-semibold text-neutral-600 dark:text-neutral-300 uppercase tracking-wide">{t("colAction")}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-50 dark:divide-border-subtle-dark/40">
                {(loading || usBaseLoading) && rows.length === 0 && (
                  <tr><td colSpan={isAdmin ? 5 : 4} className="py-12 text-center text-xs text-neutral-600 dark:text-neutral-300">
                    {usBaseLoading ? t("loadingUsFirst") : t("loading")}
                  </td></tr>
                )}
                {!loading && !usBaseLoading && rows.length === 0 && (
                  <tr><td colSpan={isAdmin ? 5 : 4} className="py-12 text-center text-xs text-neutral-600 dark:text-neutral-300">{t("noResults")}</td></tr>
                )}
                {rows.map(row => (
                  <tr key={row.ticker} className="hover:bg-surface-muted-hover dark:hover:bg-[#2a2825] transition-colors group">
                    <td className="px-4 py-3">
                        <span className="font-mono font-semibold text-sm text-neutral-900 dark:text-white">{row.ticker}</span>
                    </td>
                    <td className="px-4 py-3">
                      {editingTicker === row.ticker ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            autoFocus
                            value={editName}
                            onChange={e => setEditName(e.target.value)}
                            onKeyDown={e => { if (e.key === "Enter") handleEditSave(row.ticker); if (e.key === "Escape") setEditingTicker(null); }}
                            className="min-h-11 flex-1 px-2 py-1 text-base border border-brand rounded-[var(--radius-control)] bg-surface-canvas dark:bg-surface-dark-canvas focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-ink dark:text-white"
                          />
                          <button aria-label={t("saveName", { ticker: row.ticker })} onClick={() => handleEditSave(row.ticker)} disabled={editLoading} className="flex min-h-11 min-w-11 items-center justify-center text-brand-ink hover:bg-brand-light rounded-[var(--radius-control)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-ink">
                            {editLoading ? <RefreshCw size={12} className="animate-spin" /> : <Check size={12} />}
                          </button>
                          <button aria-label={t("cancelEdit", { ticker: row.ticker })} onClick={() => setEditingTicker(null)} className="flex min-h-11 min-w-11 items-center justify-center text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-surface-dark-muted rounded-[var(--radius-control)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-ink">
                            <X size={12} />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-neutral-800 dark:text-neutral-100">{row.name}</span>
                          {row.has_override && (
                            <span className="text-xs px-1.5 py-0.5 bg-amber-50 dark:bg-amber-950/20 text-amber-600 dark:text-amber-400 rounded-full font-black">{t("override")}</span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn(
                        "text-xs font-black px-2 py-0.5 rounded-full",
                        row.country === "KR"
                          ? "bg-blue-50 dark:bg-blue-950/20 text-blue-600 dark:text-blue-400"
                          : "bg-indigo-50 dark:bg-indigo-950/20 text-indigo-600 dark:text-indigo-400"
                      )}>{row.country}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn(
                        "text-xs font-black px-2 py-0.5 rounded-full",
                        row.source === "hardcoded"
                          ? "bg-neutral-100 dark:bg-surface-dark-muted text-neutral-500"
                          : "bg-brand-light dark:bg-brand-muted/30 text-brand-ink"
                      )}>{row.source === "hardcoded" ? t("sourceDefault") : t("override")}</span>
                    </td>
                    {isAdmin && (
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
                          {editingTicker !== row.ticker && (
                            <button
                              onClick={() => { setEditingTicker(row.ticker); setEditName(row.name); }}
                              aria-label={t("editName", { ticker: row.ticker })}
                              className="flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius-control)] hover:bg-neutral-100 dark:hover:bg-surface-dark-muted text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-ink"
                              title={t("editNameTitle")}
                            >
                              <Edit3 size={13} />
                            </button>
                          )}
                          {row.has_override && (
                            deletingTicker === row.ticker ? (
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() => handleDelete(row.ticker)}
                                  className="min-h-11 px-3 py-1 rounded-[var(--radius-control)] bg-rose-500 text-white text-sm font-semibold hover:bg-rose-600 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700"
                                >{t("confirm")}</button>
                                <button
                                  onClick={() => setDeletingTicker(null)}
                                  className="min-h-11 px-3 py-1 rounded-[var(--radius-control)] bg-neutral-100 dark:bg-surface-dark-muted text-neutral-700 dark:text-neutral-200 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-ink"
                                >{t("cancel")}</button>
                              </div>
                            ) : (
                              <button
                                onClick={() => setDeletingTicker(row.ticker)}
                                aria-label={t("deleteOverride", { ticker: row.ticker })}
                                className="flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius-control)] hover:bg-rose-50 dark:hover:bg-rose-950/20 text-neutral-600 dark:text-neutral-300 hover:text-rose-500 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-600"
                                title={t("deleteOverrideTitle")}
                              >
                                <Trash2 size={13} />
                              </button>
                            )
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {meta.pages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-neutral-100 dark:border-border-subtle-dark">
              <span className="text-xs text-neutral-600 dark:text-neutral-300 font-mono">
                {((meta.page - 1) * meta.limit) + 1}–{Math.min(meta.page * meta.limit, meta.total)} / {meta.total.toLocaleString()}
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => changePage(meta.page - 1)}
                  disabled={meta.page <= 1 || loading}
                  aria-label={t("prevPage")}
                  className="flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius-control)] bg-neutral-100 dark:bg-surface-dark-muted text-neutral-600 dark:text-neutral-300 disabled:opacity-40 hover:bg-neutral-200 dark:hover:bg-surface-dark-elevated transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-ink"
                >
                  <ChevronLeft size={13} />
                </button>
                <span className="text-xs font-mono text-neutral-500 px-2">
                  {meta.page} / {meta.pages}
                </span>
                <button
                  onClick={() => changePage(meta.page + 1)}
                  disabled={meta.page >= meta.pages || loading}
                  aria-label={t("nextPage")}
                  className="flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius-control)] bg-neutral-100 dark:bg-surface-dark-muted text-neutral-600 dark:text-neutral-300 disabled:opacity-40 hover:bg-neutral-200 dark:hover:bg-surface-dark-elevated transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-ink"
                >
                  <ChevronRight size={13} />
                </button>
              </div>
            </div>
          )}
        </div>

      </main>
    </div>
  );
}
