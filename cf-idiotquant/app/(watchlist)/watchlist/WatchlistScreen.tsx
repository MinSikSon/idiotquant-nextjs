"use client";

import { useLoadWatchlist } from "@/lib/features/stockLikes/useLoadWatchlist";
import { useState } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import Link from "next/link";
import { ChartNoAxesCombined, ChevronRight, Grid2X2, Heart } from "lucide-react";
import { useTranslations } from "next-intl";
import { PAGE_WIDTH, PageHeader } from "@/components/pageHeader";
import { ToastContainer, useToast } from "@/components/ui/toast";
import { WatchlistPriceLegend, WatchlistStockRow } from "@/components/watchlist-stock-row";
import { WATCHLIST_MARKETS, matchesWatchlistMarket, type WatchlistMarket } from "@/lib/features/stockLikes/markets";
import { reqGetMyLikes, reqToggleLike, selectLikedList, selectLikesState, type LikedStockItem } from "@/lib/features/stockLikes/stockLikesSlice";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { analysisHref } from "@/lib/investmentFlow";
import { cn } from "@/lib/utils";
import { scanValuationSummary } from "@/lib/utils/valuationSummary";
// 위험 배지는 스크리너와 같은 기준·같은 모양이어야 한다 — 같은 종목이 두 화면에서
// 다르게 보이면 어느 쪽을 믿어야 할지 알 수 없다. 그래서 판정까지 한 모듈에서 가져온다.
import { LiquidityBadge, w52Position } from "@/app/(screener)/screener/components/LiquidityBadge";


const STRATEGY_BADGE: Record<string, string> = {
    ncav:           "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400",
    low_pbr:        "bg-sky-100 text-sky-700 dark:bg-sky-950/50 dark:text-sky-400",
    low_per:        "bg-orange-100 text-orange-700 dark:bg-orange-950/50 dark:text-orange-400",
    s_rim:          "bg-violet-100 text-violet-700 dark:bg-violet-950/50 dark:text-violet-400",
    graham_number:  "bg-teal-100 text-teal-700 dark:bg-teal-950/50 dark:text-teal-400",
    magic_formula:  "bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400",
    quality_value:  "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400",
    near_ncav:      "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-400",
    balanced_value: "bg-cyan-100 text-cyan-700 dark:bg-cyan-950/50 dark:text-cyan-400",
};
const WATCHLIST_SECTIONS = [
    { value: "watchlist", label: "sectionList", Icon: Grid2X2 },
    { value: "valuation", label: "sectionValuation", Icon: ChartNoAxesCombined },
] as const;

export default function WatchlistScreen() {
    const t = useTranslations("home");
    const w = useTranslations("watchlist");
    const nav = useTranslations("nav");
    const analysis = useTranslations("analysis");
    const dispatch = useAppDispatch();
    const likedList = useAppSelector(selectLikedList);
    const likesState = useAppSelector(selectLikesState);
    const [view, setView] = useState("watchlist");
    const [market, setMarket] = useState<WatchlistMarket>("all");
    const { toasts, addToast, removeToast } = useToast();
    const loading = likesState === "pending" || likesState === "init";
    const isNewUser = likesState === "fulfilled" && likedList.length === 0;
    const filteredLikedList = likedList.filter(item => matchesWatchlistMarket(item, market));
    useLoadWatchlist();

    async function removeStock(item: LikedStockItem) {
        const result = await dispatch(reqToggleLike({
            ticker: item.ticker,
            name: item.stock_name ?? undefined,
            isUs: !!item.is_us,
        }));
        if (reqToggleLike.rejected.match(result)) {
            addToast("error", analysis("removeFailed"));
            void dispatch(reqGetMyLikes());
        }
    }

    return (
        <div className="landing-style-page min-h-screen bg-surface-canvas dark:bg-surface-dark-canvas">
            <PageHeader title={nav("watchlist")} icon={<Heart size={18} aria-hidden="true" />} mobileTitleInNavigation mobileTitleOnScroll />
            <ToastContainer toasts={toasts} onRemove={removeToast} />
            <div className={cn(PAGE_WIDTH.data, "pt-3 pb-10 sm:pt-5")}>
                {loading ? (
                    <div role="status" className="flex items-center gap-3 py-5 text-sm text-neutral-600 dark:text-neutral-300">
                        <div aria-hidden="true" className="size-5 rounded-full border-2 border-neutral-300 border-t-brand motion-safe:animate-spin" />
                        {w("screenLoading")}
                    </div>
                ) : likesState === "rejected" ? (
                    <div role="alert" className="py-5 text-sm text-neutral-600 dark:text-neutral-300">
                        {w("screenFailed")}
                        <button type="button" onClick={() => dispatch(reqGetMyLikes())} className="ml-2 min-h-11 font-semibold text-brand-ink underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-ink">{w("reload")}</button>
                    </div>
                ) : (
                    <Tabs.Root value={view} onValueChange={setView}>
                        <Tabs.List aria-label={w("viewAria")} className="grid grid-cols-2 border-y border-neutral-200 dark:border-border-subtle-dark">
                            {WATCHLIST_SECTIONS.map(({ value, label, Icon }) => (
                                <Tabs.Trigger key={value} value={value} className="flex min-h-11 items-center justify-center gap-1.5 border-b-2 border-transparent px-1 py-2 text-sm font-semibold text-neutral-600 hover:bg-neutral-100 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-ink data-[state=active]:border-brand data-[state=active]:text-brand-ink dark:text-neutral-300 dark:hover:bg-surface-dark-hover">
                                    <Icon size={16} aria-hidden="true" className="hidden shrink-0 min-[360px]:block" />
                                    {w(label)}
                                </Tabs.Trigger>
                            ))}
                        </Tabs.List>
                        {(["watchlist", "valuation"] as const).map(panel => (
                            <Tabs.Content key={panel} value={panel} className="pt-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-ink">
                                {isNewUser ? (
                                    <section className="space-y-3 py-5">
                                        <h2 className="text-lg font-semibold">{w("emptyTitle")}</h2>
                                        <p className="text-sm text-neutral-600 dark:text-neutral-300">{w("emptyHint")}</p>
                                    </section>
                                ) : (
                                    <>
                                        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                                            <select aria-label={w("marketFilterAria")} value={market} onChange={event => setMarket(event.target.value as WatchlistMarket)} className="min-h-11 max-w-full rounded border border-neutral-400 bg-surface-card px-2 text-base font-medium text-neutral-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink dark:border-neutral-500 dark:bg-surface-dark-card dark:text-neutral-100 dark:[color-scheme:dark]">
                                                {WATCHLIST_MARKETS.map(option => {
                                                    const count = likedList.filter(item => matchesWatchlistMarket(item, option.value)).length;
                                                    if (option.value === "unknown" && count === 0 && market !== option.value) return null;
                                                    return <option key={option.value} value={option.value}>{w(`markets.${option.value}`)} ({count})</option>;
                                                })}
                                            </select>
                                            <span role="status" className="text-xs text-neutral-600 dark:text-neutral-300 tabular-nums">
                                                {market !== "all" && w("filteredCount", { total: likedList.length, count: filteredLikedList.length })}
                                            </span>
                                        </div>
                                        {filteredLikedList.length === 0 ? (
                                            <div className="py-5 text-sm text-neutral-600 dark:text-neutral-300">
                                                <p>{w("noneInMarket")}</p>
                                                <button type="button" onClick={() => setMarket("all")} className="min-h-11 font-semibold text-brand-ink underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-ink">{w("showAll")}</button>
                                            </div>
                                        ) : (
                                            <>
                                                {panel === "valuation" && <div className="mb-3"><WatchlistPriceLegend /></div>}
                                                <ul className={cn("grid gap-2", panel === "valuation" ? "lg:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3")}>
                                                    {filteredLikedList.map(item => (
                                                        <li key={item.ticker} className="flex min-w-0 items-center gap-1 rounded-lg border border-neutral-200 bg-surface-card py-2 pl-3 pr-1 dark:border-border-subtle-dark dark:bg-surface-dark-card">
                                                            {panel === "valuation" ? (
                                                                <div className="min-w-0 flex-1">
                                                                    <WatchlistStockRow ticker={item.ticker} name={item.stock_name ?? item.ticker} isUs={!!item.is_us} scanDate={item.scan_date}
                                                                        reference={item.scan_date ? { price: item.last_price != null && item.last_price > 0 ? item.last_price : null, label: "스캔 기준가" /* i18n-ignore 조회 키 */ } : null}
                                                                        models={item.scan_date ? scanValuationSummary(item) : []} emptyMessage={t(item.scan_date ? "valuationMissing" : "scanMissing")}
                                                                    />
                                                                </div>
                                                            ) : <StockSummary item={item} />}
                                                            <button type="button" onClick={() => void removeStock(item)} aria-label={w("unwatchAria", { name: item.stock_name ?? item.ticker })} title={w("unwatch")}
                                                                className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded text-rose-600 hover:bg-rose-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-ink dark:text-rose-400 dark:hover:bg-rose-950/20">
                                                                <Heart size={16} fill="currentColor" aria-hidden="true" />
                                                            </button>
                                                        </li>
                                                    ))}
                                                </ul>
                                            </>
                                        )}
                                    </>
                                )}
                            </Tabs.Content>
                        ))}
                    </Tabs.Root>
                )}
            </div>
        </div>
    );
}

function StockSummary({ item }: { item: LikedStockItem }) {
    const w = useTranslations("watchlist");
    const strategies = useTranslations("strategies");
    const position = w52Position(item);

    return (
        <Link href={analysisHref(item.stock_name ?? item.ticker)} aria-label={w("viewAnalysisAria", { name: item.stock_name ?? item.ticker })}
            className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded p-1 hover:bg-brand-light focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-ink dark:hover:bg-brand-muted/30">
            <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-semibold leading-tight tracking-tight text-neutral-800 dark:text-neutral-200 [overflow-wrap:anywhere]">
                        {item.stock_name ?? item.ticker}
                    </span>
                    {!!item.is_us && (
                        <span className="text-xs font-semibold px-1 py-0.5 rounded bg-brand-light text-brand-ink shrink-0">
                            US
                        </span>
                    )}
                    {/* 담아두고 잊은 사이 상태가 바뀐 종목을 여기서 알린다.
                        정상 종목에는 아무것도 붙지 않는다. */}
                    <LiquidityBadge item={item} />
                </div>
                {/* 지표 요약 — 항목이 늘어 좁은 화면에서는 줄바꿈시킨다 */}
                <div className="flex items-center gap-x-2.5 gap-y-0.5 flex-wrap mt-0.5">
                    {item.ncav_ratio != null && item.ncav_ratio > 0 && (
                        <span className={cn(
                            "text-xs font-mono tabular-nums font-semibold",
                            item.ncav_ratio >= 1 ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-400"
                        )}>
                            NCAV {item.ncav_ratio.toFixed(2)}x
                        </span>
                    )}
                    {item.pbr != null && item.pbr > 0 && (
                        <span className="text-xs font-mono text-neutral-600 dark:text-neutral-400 tabular-nums">PBR {item.pbr.toFixed(2)}</span>
                    )}
                    {item.per != null && item.per > 0 && (
                        <span className="text-xs font-mono text-neutral-600 dark:text-neutral-400 tabular-nums">PER {item.per.toFixed(1)}</span>
                    )}
                    {/* 52주 구간에서 현재가가 선 위치. 0=저점, 100=고점.
                        "싸다"의 근거는 아니지만, 담아둔 뒤 얼마나 움직였는지가 한눈에 보인다. */}
                    {position !== null && (
                        <span className="text-xs font-mono text-neutral-600 dark:text-neutral-400 tabular-nums"
                            title={w("week52Hint", { position: position.toFixed(0) })}>
                            {w("week52", { position: position.toFixed(0) })}
                        </span>
                    )}
                    {item.sector && (
                        <span className="text-xs text-neutral-600 dark:text-neutral-400">{item.sector}</span>
                    )}
                </div>
                {item.strategies.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                        {item.strategies.map(s => (
                            <span
                                key={s}
                                className={cn(
                                    "text-xs font-semibold px-1.5 py-0.5 rounded-md",
                                    STRATEGY_BADGE[s] ?? "bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400"
                                )}
                            >
                                {s in STRATEGY_BADGE ? strategies(`${s as "ncav"}.label`) : s}
                            </span>
                        ))}
                    </div>
                )}
            </div>
            <ChevronRight size={14} aria-hidden="true" className="shrink-0 text-neutral-500 dark:text-neutral-400" />
        </Link>
    );
}
