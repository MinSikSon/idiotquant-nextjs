"use client";

import { useState } from "react";
import { Heart } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { PAGE_WIDTH, PageHeader } from "@/components/pageHeader";
import { useMobileViewport } from "@/components/mobile-page-header";
import { ToastContainer, useToast } from "@/components/ui/toast";
import { scanDateLabel } from "@/lib/features/stockLikes/changes";
import { WATCHLIST_MARKETS, matchesWatchlistMarket, type WatchlistMarket } from "@/lib/features/stockLikes/markets";
import { priceGroups, scanDateRange, watchPriceMap, type MappedStock, type PriceBasis } from "@/lib/features/stockLikes/priceMap";
import { reqGetMyLikes, reqToggleLike, selectLikedList, selectLikesState, type LikedStockItem } from "@/lib/features/stockLikes/stockLikesSlice";
import { useLoadWatchlist } from "@/lib/features/stockLikes/useLoadWatchlist";
import { analysisHref } from "@/lib/investmentFlow";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { krStockCode, krStockDisplayName } from "@/lib/utils/krStockNames";
import { useUsStockDirectory, usStockDisplayName } from "@/lib/utils/usStockNames";
import { PriceMap } from "./PriceMap";
import { StockDetailPanel, StockDetailSheet, WIDE_VIEWPORT_QUERY } from "./StockDetail";
import styles from "./watchlist.module.css";

const UNDO_MS = 6000;
const LINK_CLS = "min-h-11 font-semibold text-brand-ink underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-ink";

const toggleRequest = (item: LikedStockItem) => ({ ticker: item.ticker, name: item.stock_name ?? undefined, isUs: !!item.is_us });

function useStockName(items: readonly LikedStockItem[]) {
    const locale = useLocale();
    const directory = useUsStockDirectory(items.some(item => item.is_us));
    return ({ item }: Pick<MappedStock, "item">) => {
        const name = item.stock_name ?? item.ticker;
        return item.is_us
            ? usStockDisplayName(directory?.get(item.ticker.toUpperCase()), name, locale)
            : krStockDisplayName(krStockCode(item.ticker) ?? item.ticker, name, locale);
    };
}

export default function WatchlistScreen() {
    const w = useTranslations("watchlist");
    const nav = useTranslations("nav");
    const analysis = useTranslations("analysis");
    const mobile = useMobileViewport();
    const dispatch = useAppDispatch();
    const likedList = useAppSelector(selectLikedList);
    const likesState = useAppSelector(selectLikesState);
    const [market, setMarket] = useState<WatchlistMarket>("all");
    const [basis, setBasis] = useState<PriceBasis>("median");
    const [selected, setSelected] = useState<string | null>(null);
    const [sheetOpen, setSheetOpen] = useState(false);
    const [removed, setRemoved] = useState<LikedStockItem | null>(null);
    const { toasts, addToast, removeToast } = useToast();
    const nameOf = useStockName(likedList);
    useLoadWatchlist();

    const loading = likesState === "init" || (likesState === "pending" && likedList.length === 0);
    const filtered = likedList.filter(item => matchesWatchlistMarket(item, market));
    const map = watchPriceMap(filtered, basis);
    const stocks = [...map.cheap, ...map.expensive, ...map.unvalued];
    const active = stocks.find(stock => stock.item.ticker === selected) ?? stocks[0];
    const scanned = scanDateRange(filtered);
    const asOf = scanned && w("asOf", { date: [...new Set([scanned.from, scanned.to])].map(date => scanDateLabel(date).slice(5)).join("~") });

    function selectStock(ticker: string) {
        setSelected(ticker);
        setSheetOpen(!window.matchMedia(WIDE_VIEWPORT_QUERY).matches);
    }

    async function removeStock(item: LikedStockItem) {
        setSheetOpen(false);
        setSelected(null);
        setRemoved(null);
        const result = await dispatch(reqToggleLike(toggleRequest(item)));
        if (reqToggleLike.rejected.match(result)) {
            addToast("error", analysis("removeFailed"));
            void dispatch(reqGetMyLikes());
        } else setRemoved(item);
    }

    const detail = (stock: MappedStock) => ({
        stock, name: nameOf(stock),
        action: { label: w("unwatch"), onClick: () => void removeStock(stock.item) },
        analysis: { href: analysisHref(stock.item.ticker) },
    });

    async function restoreStock(item: LikedStockItem) {
        setRemoved(null);
        const result = await dispatch(reqToggleLike(toggleRequest(item)));
        if (reqToggleLike.rejected.match(result)) addToast("error", w("undoFailed"));
        else setSelected(item.ticker);
        void dispatch(reqGetMyLikes());
    }

    return (
        <div className="landing-style-page bg-surface-canvas dark:bg-surface-dark-canvas">
            <PageHeader title={nav("watchlist")} icon={!mobile && <Heart size={18} aria-hidden="true" />} mobileTitleInNavigation mobileTitleOnScroll
                primaryAction={likedList.length > 0 && (
                    <select aria-label={w("marketFilterAria")} className={styles.marketSelect} value={market} onChange={event => setMarket(event.target.value as WatchlistMarket)}>
                        {WATCHLIST_MARKETS.map(value => (
                            <option key={value} value={value}>{w(`markets.${value}`)} {likedList.filter(item => matchesWatchlistMarket(item, value)).length}</option>
                        ))}
                    </select>
                )} />
            <ToastContainer toasts={toasts} onRemove={removeToast} />
            <div className={cn(PAGE_WIDTH.data, "pt-2 pb-10 sm:pt-5")}>
                {loading ? (
                    <div role="status" className="flex items-center gap-3 py-5 text-sm text-neutral-600 dark:text-neutral-300">
                        <div aria-hidden="true" className="size-5 rounded-full border-2 border-neutral-300 border-t-brand motion-safe:animate-spin" />
                        {w("screenLoading")}
                    </div>
                ) : likesState === "rejected" ? (
                    <div role="alert" className="py-5 text-sm text-neutral-600 dark:text-neutral-300">
                        {w("screenFailed")}
                        <button type="button" onClick={() => dispatch(reqGetMyLikes())} className={cn("ml-2", LINK_CLS)}>{w("reload")}</button>
                    </div>
                ) : likedList.length === 0 ? (
                    <section className="space-y-3 py-5">
                        <h2 className="text-lg font-semibold">{w("emptyTitle")}</h2>
                        <p className="text-sm text-neutral-600 dark:text-neutral-300">{w("emptyHint")}</p>
                    </section>
                ) : <>
                    {active ? (
                        <div className={styles.layout}>
                            <PriceMap label={w("mapAria")} groups={priceGroups(map)} basis={basis} onBasisChange={setBasis} asOf={asOf} selected={active.item.ticker} nameOf={nameOf} onSelect={selectStock} />
                            <StockDetailPanel {...detail(active)} />
                        </div>
                    ) : (
                        <div className="py-5 text-sm text-neutral-600 dark:text-neutral-300">
                            <p>{w("noneInMarket")}</p>
                            <button type="button" onClick={() => setMarket("all")} className={LINK_CLS}>{w("showAll")}</button>
                        </div>
                    )}
                    {active && sheetOpen && (
                        <StockDetailSheet {...detail(active)} onClose={() => setSheetOpen(false)} />
                    )}
                </>}
            </div>
            {removed && (
                <div key={removed.ticker} role="status" className={cn("expire", styles.undo)} style={{ "--expire-ms": `${UNDO_MS}ms` } as React.CSSProperties}
                    onAnimationEnd={event => { if (event.animationName === "expire") setRemoved(null); }}>
                    <span>{w("removed", { name: nameOf({ item: removed }) })}</span>
                    <button type="button" className="service-button-quiet" onClick={() => void restoreStock(removed)}>{w("undo")}</button>
                </div>
            )}
        </div>
    );
}
