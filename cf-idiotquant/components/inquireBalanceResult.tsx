"use client";

import { PageSearch } from "@/components/page-search";
import { DetailHelp } from "@/components/balance/detailHelp";
import { useClientQuery } from "@/lib/utils/clientQuery";
import React, { useCallback, useState, useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { formatKrw } from "@/i18n/money";
import type { Locale } from "@/i18n/locales";
import {
    Globe,
    Wallet, Percent, Layers, Banknote, BadgeDollarSign, Landmark, Building2,
    TrendingUp,
    RefreshCw,
    ChevronUp,
    ChevronDown,
    BarChart3,
    Send,
    ChevronsUpDown,
    X,
    Loader2,
    Bot,
    AlertCircle,
    ArrowDownRight,
} from "lucide-react";
import { useAppDispatch } from "@/lib/hooks";
import { useRouter } from "next/navigation";
import { useToast, ToastContainer, EmptyState, EmptyRow } from "@/components/balance/shared";
import type { StockGroup } from "@/lib/features/capital/capitalSlice";
import { balanceHoldingQuantity, balanceTickerKey } from "@/lib/features/algorithmTrade/portfolioStocks";
import {
    reqGetInquirePrice, reqPostOrderCash,
} from "@/lib/features/koreaInvestment/koreaInvestmentSlice";
import {
    reqGetQuotationsPriceDetail, reqPostOrderUs,
} from "@/lib/features/koreaInvestmentUsMarket/koreaInvestmentUsMarketSlice";

import nasdaq_tickers from '@/public/data/usStockSymbols/nasdaq_tickers.json';
import nyse_tickers from '@/public/data/usStockSymbols/nyse_tickers.json';
import amex_tickers from '@/public/data/usStockSymbols/amex_tickers.json';
import validCorpCode from '@/public/data/validCorpCode.json';

// const MARKET_STOCK_MASTER = [
//     ...KR_TICKER_MASTER,
//     ...US_TICKER_MASTER
// ];

const getFieldValue = (item: any, key: string) => {
    const map: any = {
        name: item.prdt_name || item.ovrs_item_name || item.itms_nm,
        price: item.prpr || item.ovrs_now_pric1 || 0,
        // US presentBalance: avg_unpr3 / KR balance: pchs_avg_pric
        avg_price: item.pchs_avg_pric || item.pchs_avg_pric1 || item.avg_unpr3 || 0,
        qty: balanceHoldingQuantity(item),
        evlu_amt: item.evlu_amt || item.frcr_evlu_amt2 || 0,
        profit_rt: item.evlu_pfls_rt || item.evlu_pfls_rt1 || 0,
        pchs_amt: item.pchs_amt || item.frcr_pchs_amt || 0,
    };
    return map[key];
};

function formatValue(value: number | string, type: "MONEY" | "QTY", locale: Locale = "ko") {
    const num = Number(value);
    if (isNaN(num)) return "0";

    if (type === "MONEY") {
        if (locale !== "ko") return formatKrw(Math.floor(num), locale);
        return `₩${Math.floor(num).toLocaleString()}`;
    }
    if (type === "QTY") {
        return num.toLocaleString(undefined, { maximumFractionDigits: 20 });
    }
    return num.toLocaleString();
}

type BalanceTradingGroup = {
    name: string;
    active: boolean;
    assigned: boolean;
    side?: StockGroup["side"];
};

interface InquireBalanceResultProps {
    compactDesktop?: boolean;
    mobileAssetDetails?: React.ReactNode;
    balanceKey: any;
    kiBalance: any;
    reqGetInquireBalance: any;
    reqGetInquireCcnl?: any;
    reqGetInquireNccs?: any;
    reqGetUsCapital?: any;
    kiOrderCash?: any;
    reqPostOrderCash: typeof reqPostOrderCash | typeof reqPostOrderUs;
    kakaoTotal?: any;
    kakaoMemberList?: any;
    capital?: any;
    countryTradingActive?: boolean | null;
    onOrderResult?: (status: "success" | "error", message: string) => void;
}

export default function InquireBalanceResult(props: InquireBalanceResultProps) {
    const t = useTranslations("balanceHoldings");
    const locale = useLocale() as Locale;
    const dispatch = useAppDispatch();
    const { toasts, addToast, removeToast } = useToast();

    const isUs = !!props.kiBalance?.output3 || !!props.kiBalance?.output1?.[0]?.ovrs_item_name;
    const exRate = Number(props.kiBalance?.output2?.[0]?.frst_bltn_exrt || 0);
    const balanceMessage = props.kiBalance.msg1;
    const balanceFailed = props.kiBalance.state === "rejected" ||
        (props.kiBalance.rt_cd != null && String(props.kiBalance.rt_cd) !== "0");
    const balanceSuccess = balanceMessage && !balanceFailed ? (
        <span data-holdings-result className="inline-flex items-center text-xs text-neutral-500 dark:text-neutral-400">
            {t("fetched")}<DetailHelp label={t("fetchedHelp")}>{balanceMessage}</DetailHelp>
        </span>
    ) : null;

    // 운용 종목(capital stock_list)의 ticker → 그룹 매핑 (잔고 종목에 그룹 배지 표시용)
    const groupByTicker = useMemo(() => {
        const map = new Map<string, BalanceTradingGroup>();
        const groups: StockGroup[] = props.capital?.groups ?? [];
        const gmap = new Map(groups.map(g => [g.id, g]));
        for (const s of (props.capital?.stock_list ?? [])) {
            if (s.group_id === "__likes__") continue;
            const g = s.group_id ? gmap.get(s.group_id) : null;
            if (g && g.id !== "__likes__") {
                map.set(balanceTickerKey(s.symbol, isUs), { name: g.name, active: g.is_trading_active !== false, assigned: true, side: g.side });
            } else {
                map.set(balanceTickerKey(s.symbol, isUs), { name: t("unassigned"), active: false, assigned: false });
            }
        }
        return map;
    }, [props.capital, isUs, t]);

    const evlu_smtl = Number(props.kiBalance?.output3?.evlu_amt_smtl ?? props.kiBalance?.output2?.[0]?.evlu_amt_smtl_amt ?? 0);
    const pchs_smtl = Number(props.kiBalance?.output3?.pchs_amt_smtl ?? props.kiBalance?.output2?.[0]?.pchs_amt_smtl_amt ?? 0);
    const cash = Number(props.kiBalance?.output3?.frcr_use_psbl_amt ?? props.kiBalance?.output2?.[0]?.dnca_tot_amt ?? 0);
    
    const totalProfitRate = pchs_smtl === 0 ? 0 : (evlu_smtl / pchs_smtl * 100 - 100);

    const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
    const [selectedStock, setSelectedStock] = useState<any>(null);
    const [orderInitialMode, setOrderInitialMode] = useState<"buy" | "sell">("buy");
    const [orderInitialQty, setOrderInitialQty] = useState<string>("1");

    // 시장에 맞는 종목 마스터만 구성 (국내/미국 분리)
    const MARKET_STOCK_MASTER = useMemo(() => {
        if (isUs) {
            const list: { pdno: string; prdt_name: string; ovrs_excg_cd: string }[] = [];
            nasdaq_tickers.forEach(t => list.push({ pdno: t, prdt_name: t, ovrs_excg_cd: "NASD" }));
            nyse_tickers.forEach(t => list.push({ pdno: t, prdt_name: t, ovrs_excg_cd: "NYSE" }));
            amex_tickers.forEach(t => list.push({ pdno: t, prdt_name: t, ovrs_excg_cd: "AMEX" }));
            return list;
        } else {
            return Object.entries(validCorpCode).map(([name, data]) => ({
                pdno: data.stock_code,
                prdt_name: name,
                ovrs_excg_cd: "",
            }));
        }
    }, [isUs]);

    const handleOrderResult = (status: "success" | "error", message: string) => {
        if (status === "success") setIsOrderModalOpen(false);
        if (props.onOrderResult) {
            props.onOrderResult(status, message);
            return;
        }
        addToast(status, message);
        if (status === "success") {
            dispatch(props.reqGetInquireBalance(props.balanceKey));
            if (props.reqGetInquireCcnl) dispatch(props.reqGetInquireCcnl(props.balanceKey));
            if (props.reqGetInquireNccs) dispatch(props.reqGetInquireNccs(props.balanceKey));
            if (props.reqGetUsCapital) dispatch(props.reqGetUsCapital(props.balanceKey));
        }
    };

    const handleOpenOrderModal = (stock: any, mode: "buy" | "sell" = "buy", qty?: string) => {
        setSelectedStock(stock);
        setOrderInitialMode(mode);
        setOrderInitialQty(qty ?? "1");
        setIsOrderModalOpen(true);
    };

    const searchOptions = useMemo(() => [...new Set(MARKET_STOCK_MASTER.flatMap(stock => [stock.prdt_name, stock.pdno]))], [MARKET_STOCK_MASTER]);

    return (
        <div data-holdings-body className="space-y-2 md:space-y-6">
            <ToastContainer toasts={toasts} onRemove={removeToast} />
            {/* 헤더 섹션 */}
            <div data-holdings-heading className="flex flex-col md:flex-row md:items-center justify-between gap-2 md:gap-4">
                <div className="flex items-center gap-3">
                    <div data-holdings-icon className="p-2.5 bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-xl text-white">
                        {isUs ? <Globe size={20} /> : <TrendingUp size={20} />}
                    </div>
                    <div>
                        <h1 className="text-lg font-semibold tracking-tight dark:text-white">
                            {isUs ? t("titleUs") : t("titleKr")}
                        </h1>
                        <p className="text-xs text-neutral-500 font-medium uppercase tracking-wider">Real-time Portfolio</p>
                    </div>
                    {props.compactDesktop && !props.mobileAssetDetails && balanceSuccess}
                </div>

                <div data-holdings-toolbar className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    {/* 🔍 실시간 신규 종목 검색 및 주문 컴포넌트 */}
                    <PageSearch purpose="balance" label={t("searchLabel")} market={isUs ? "US" : "KR"} options={searchOptions} requireSelection
                        onSelect={value => {
                            const stock = MARKET_STOCK_MASTER.find(item => item.pdno.toLowerCase() === value.toLowerCase() || item.prdt_name.toLowerCase() === value.toLowerCase());
                            if (stock) handleOpenOrderModal(stock);
                        }} />

                    <div className="flex items-center gap-2">
                        <span className="px-2 py-1 bg-neutral-200 dark:bg-surface-dark-muted rounded text-[10px] font-semibold text-neutral-600 dark:text-neutral-400 shrink-0">
                            {isUs ? t("krwFx") : "KRW"}
                        </span>
                        <button
                            data-holdings-refresh
                            disabled={props.kiBalance.state === "pending"}
                            onClick={() => {
                                dispatch(props.reqGetInquireBalance(props.balanceKey));
                                if (props.reqGetInquireCcnl) dispatch(props.reqGetInquireCcnl(props.balanceKey));
                                if (props.reqGetInquireNccs) dispatch(props.reqGetInquireNccs(props.balanceKey));
                            }}
                            className="flex items-center gap-2 px-4 py-2 bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 hover:bg-neutral-900 dark:hover:bg-neutral-100 disabled:bg-neutral-900 dark:disabled:bg-neutral-100 text-white rounded-xl text-sm font-bold transition-all shadow-none shrink-0"
                        >
                            <RefreshCw size={14} className={props.kiBalance.state === "pending" ? "animate-spin" : ""} />
                            {t("refresh")}
                        </button>
                    </div>
                </div>
            </div>

            {/* 메인 요약 카드 (계좌 선택기는 페이지 상단 AccountSelector로 이동됨) */}
            <details data-holdings-summary className="bg-surface-card dark:bg-surface-dark-card rounded-2xl border border-neutral-200 dark:border-border-subtle-dark overflow-hidden"><summary className="min-h-11 cursor-pointer px-4 py-3 text-xs font-bold text-neutral-500 dark:text-neutral-400">{props.mobileAssetDetails ? <>{t("metricsChart")} <ChevronDown size={14} aria-hidden="true" /></> : t("detailMetrics")}</summary>
                <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x border-neutral-100 dark:divide-border-subtle-dark">
                    <SummaryItem
                        icon={<Percent size={13} />}
                        label={t("holdReturn")}
                        value={`${totalProfitRate >= 0 ? "▲ +" : "▼ "}${totalProfitRate.toFixed(2)}%`}
                        subValue={t("pnlTotal", { amount: formatValue(evlu_smtl - pchs_smtl, "MONEY", locale) })}
                        colorClass={totalProfitRate >= 0 ? "text-rose-500" : "text-emerald-600 dark:text-emerald-400"}
                    />
                    <SummaryItem
                        icon={<BadgeDollarSign size={13} />}
                        label={t("holdValue")}
                        value={formatValue(evlu_smtl, "MONEY", locale)}
                        subValue={t("costTotal", { amount: formatValue(pchs_smtl, "MONEY", locale) })}
                    />
                    <SummaryItem
                        icon={<Landmark size={13} />}
                        label={t("stockPlusCash")}
                        value={formatValue(evlu_smtl + cash, "MONEY", locale)}
                        subValue={isUs && exRate ? t("estUsd", { amount: Math.round((evlu_smtl + cash) / exRate).toLocaleString() }) : t("cashLine", { amount: formatValue(cash, "MONEY", locale) })}
                        colorClass="text-indigo-500"
                    />
                </div>
                {props.mobileAssetDetails && <div className="space-y-3 border-t border-[var(--service-line)] p-2">
                    {balanceSuccess}
                    {props.mobileAssetDetails}
                </div>}
            </details>

            {balanceMessage && balanceFailed && (
                <div role="alert" className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-2.5 dark:border-red-900/50 dark:bg-red-950/30 md:gap-3 md:p-4">
                    <AlertCircle size={18} className="mt-0.5 shrink-0 text-red-500" />
                    <p className="text-sm font-medium leading-relaxed text-red-700 dark:text-red-300">
                        {balanceMessage}
                    </p>
                </div>
            )}
            {!props.compactDesktop && balanceSuccess && <div>{balanceSuccess}</div>}

            {/* 테이블 섹션 */}
            <div data-holdings-table className="overflow-hidden bg-surface-card dark:bg-surface-dark-card rounded-xl md:rounded-[2rem] border border-neutral-200 dark:border-border-subtle-dark shadow-none">
                <SortableBalanceTable
                    inventoryData={props.kiBalance.output1 || []}
                    isUs={isUs}
                    onOpenOrder={handleOpenOrderModal}
                    groupByTicker={groupByTicker}
                    countryTradingActive={props.countryTradingActive}
                    compactDesktop={props.compactDesktop}
                />
            </div>

            {/* 주문 처리 모달 컴포넌트 */}
            {isOrderModalOpen && selectedStock && (
                <OrderModal
                    isUs={isUs}
                    stock={selectedStock}
                    balanceKey={props.balanceKey}
                    kiOrderCash={props.kiOrderCash}
                    reqPostOrderCash={props.reqPostOrderCash}
                    exRate={exRate}
                    initialMode={orderInitialMode}
                    initialQty={orderInitialQty}
                    onClose={() => setIsOrderModalOpen(false)}
                    onResult={handleOrderResult}
                />
            )}
        </div>
    );
}

function SummaryItem({ icon, label, value, subValue, colorClass = "dark:text-white" }: any) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-2.5 py-1.5 md:block md:p-6 md:text-left">
            <span className="flex items-center gap-1.5 text-[10px] font-semibold text-neutral-400 uppercase tracking-wide md:tracking-[0.2em] md:mb-2"><span aria-hidden="true" className="shrink-0">{icon}</span>{label}<DetailHelp label={label}>{subValue}</DetailHelp></span>
            <div className={`min-w-0 break-words text-right text-base md:text-left md:text-2xl font-semibold tracking-tighter md:mb-1 ${colorClass}`}>{value}</div>
        </div>
    );
}

function SortableBalanceTable({ inventoryData, isUs, onOpenOrder, groupByTicker, countryTradingActive, compactDesktop }: {
    inventoryData: any[];
    isUs: boolean;
    onOpenOrder: (stock: any, mode?: "buy" | "sell", qty?: string) => void;
    groupByTicker?: Map<string, BalanceTradingGroup>;
    countryTradingActive?: boolean | null;
    compactDesktop?: boolean;
}) {
    const [sortConfig, setSortConfig] = useState<any>({ key: "evlu_amt", direction: "desc" });
    const t = useTranslations("balanceHoldings");
    const locale = useLocale() as Locale;
    const router = useRouter();

    const renderGroupBadge = (item: any) => {
        const ticker = balanceTickerKey(item.pdno || item.ovrs_pdno, isUs);
        const g = groupByTicker?.get(ticker);
        if (!g) return null; // 운용 풀에 없는(자동매매 비대상) 보유 종목
        const label = !g.active || !g.assigned ? t("excluded") : countryTradingActive === false ? t("tradingOff") : t("trading");
        const isSell = g.side === "sell";
        const description = g.assigned ? t("badgeAssigned", { label, side: isSell ? t("sellWord") : t("buyWord"), group: g.name }) : t("badgeUnassigned", { label, group: g.name });
        const color = g.assigned && g.active && countryTradingActive === true
            ? (isSell ? "text-rose-600 dark:text-rose-400" : "text-brand-ink")
            : "text-neutral-500 dark:text-neutral-400";
        return (
            <span role="img" title={description} aria-label={description} className={`inline-flex shrink-0 items-center ${color}`}>
                <Bot className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
        );
    };
    const goAnalyze = (item: any) => {
        // 종목명 변경과 무관하게 조회할 수 있도록 보유 종목코드를 우선한다.
        const ticker = isUs
            ? (item.pdno || item.ovrs_pdno)
            : (item.pdno || item.prdt_name || item.ovrs_item_name);
        if (ticker) router.push(`/analyze?ticker=${encodeURIComponent(ticker)}`);
    };

    const sortedItems = useMemo(() => {
        let items = [...inventoryData];
        items.sort((a, b) => {
            const aVal = Number(getFieldValue(a, sortConfig.key));
            const bVal = Number(getFieldValue(b, sortConfig.key));
            return sortConfig.direction === "asc" ? aVal - bVal : bVal - aVal;
        });
        return items;
    }, [inventoryData, sortConfig]);

    const handleSort = (key: string) => {
        setSortConfig({ key, direction: sortConfig.key === key && sortConfig.direction === "desc" ? "asc" : "desc" });
    };

    // 모바일 카드 뷰
    const MobileCardList = () => (
        <div data-mobile-row-list className="divide-y divide-neutral-100 dark:divide-border-subtle-dark">
            {sortedItems.length > 0 && (
                <div className="grid grid-cols-[minmax(0,1fr)_minmax(5rem,auto)_minmax(3.5rem,auto)_0.875rem] gap-1.5 px-2 bg-[var(--service-panel-alt)] text-xs font-bold text-neutral-500 dark:text-neutral-400">
                    <span className="self-center">{t("colStock")}</span>
                    {([{ key: "evlu_amt", label: t("colValueKrw") }, { key: "profit_rt", label: t("colReturn") }]).map(({ key, label }) => {
                        const isActive = sortConfig.key === key;
                        const SortIcon = isActive ? (sortConfig.direction === "asc" ? ChevronUp : ChevronDown) : ChevronsUpDown;
                        const nextDirection = isActive && sortConfig.direction === "desc" ? t("asc") : t("desc");
                        return (
                            <button
                                key={key}
                                type="button"
                                onClick={() => handleSort(key)}
                                aria-label={t("sortAria", { label, direction: nextDirection })}
                                title={isActive ? t("sortActive", { label, direction: sortConfig.direction === "asc" ? t("asc") : t("desc") }) : undefined}
                                className={`flex service-button-quiet min-h-7 items-center justify-end gap-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-ink ${isActive ? "text-brand-ink" : "hover:text-brand-ink"}`}
                            >
                                {label}<SortIcon size={11} aria-hidden="true" />
                            </button>
                        );
                    })}
                    <span aria-hidden />
                </div>
            )}
            {sortedItems.length === 0 && (
                <EmptyState message={t("emptyHoldings")} />
            )}
            {sortedItems.map((item, idx) => {
                const profitRt = Number(getFieldValue(item, "profit_rt"));
                const price = Number(getFieldValue(item, "price"));
                const qty = getFieldValue(item, "qty");
                const evalAmount = getFieldValue(item, "evlu_amt");
                const isPositive = profitRt >= 0;

                return (
                    <details key={`${item.pdno || item.ovrs_pdno}-${item.ovrs_excg_cd ?? ""}-${item.crcy_cd ?? ""}-${idx}`} className="group">
                        <summary className="grid min-h-11 grid-cols-[minmax(0,1fr)_minmax(5rem,auto)_minmax(3.5rem,auto)_0.875rem] items-center gap-1.5 px-2 py-0.5 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                            <span className="min-w-0">
                                <span className="flex items-center gap-1">
                                    <span className="min-w-0 break-words text-sm font-bold">{getFieldValue(item, "name") || item.pdno || item.ovrs_pdno}</span>
                                    {renderGroupBadge(item)}
                                </span>
                                <span className="block break-words text-xs text-[var(--service-muted)]">{item.pdno || item.ovrs_pdno}</span>
                            </span>
                            <span className="text-right text-sm font-semibold tabular-nums">{Math.floor(Number(evalAmount) || 0).toLocaleString("ko-KR")}</span>
                            <span className={`whitespace-nowrap text-right text-xs font-bold tabular-nums ${isPositive ? "text-rose-700 dark:text-rose-300" : "text-emerald-700 dark:text-emerald-300"}`}>
                                <span aria-hidden="true">{isPositive ? "▲ " : "▼ "}</span>{isPositive ? "+" : ""}{profitRt.toFixed(2)}%
                            </span>
                            <ChevronDown size={13} className="text-neutral-400 transition-transform group-open:rotate-180" aria-hidden />
                        </summary>
                        <div className="px-3 pb-2.5 space-y-2 border-t border-neutral-100 dark:border-border-subtle-dark">
                            <div className="flex items-center gap-2 pt-2 text-[11px] font-mono text-neutral-500 dark:text-neutral-400">
                                <span>{item.pdno || item.ovrs_pdno}</span>
                                {groupByTicker?.get(balanceTickerKey(item.pdno || item.ovrs_pdno, isUs))?.name}
                            </div>
                        {/* 항목명과 값을 한 줄에 배치 */}
                        <div className="grid grid-cols-1 min-[480px]:grid-cols-2 gap-x-4 gap-y-1 text-xs">
                            <div className="flex items-baseline justify-between gap-2">
                                <span className="shrink-0 flex items-center gap-1.5 text-neutral-500 dark:text-neutral-400 font-bold"><Layers size={12} aria-hidden="true" />{t("qty")}</span>
                                <span className="min-w-0 text-right tabular-nums font-bold dark:text-neutral-300">{formatValue(qty, "QTY")}</span>
                            </div>
                            <div className="flex items-baseline justify-between gap-2">
                                <span className="shrink-0 flex items-center gap-1.5 text-neutral-500 dark:text-neutral-400 font-bold"><Banknote size={12} aria-hidden="true" />{t("price")}</span>
                                <span className="min-w-0 text-right tabular-nums font-bold dark:text-neutral-300">{formatValue(price, "MONEY", locale)}</span>
                            </div>
                            <div className="flex items-baseline justify-between gap-2">
                                <span className="shrink-0 text-neutral-500 dark:text-neutral-400 font-bold">{t("avgPrice")}</span>
                                <span className="min-w-0 text-right tabular-nums font-bold">{formatValue(getFieldValue(item, "avg_price"), "MONEY", locale)}</span>
                            </div>
                            <div className="flex items-baseline justify-between gap-2">
                                <span className="shrink-0 flex items-center gap-1.5 text-neutral-500 dark:text-neutral-400 font-bold"><Wallet size={12} aria-hidden="true" />{t("cost")}</span>
                                <span className="min-w-0 text-right tabular-nums font-bold dark:text-neutral-400">{formatValue(getFieldValue(item, "pchs_amt"), "MONEY", locale)}</span>
                            </div>
                            <div className="flex items-baseline justify-between gap-2">
                                <span className="shrink-0 flex items-center gap-1.5 text-neutral-500 dark:text-neutral-400 font-bold"><BadgeDollarSign size={12} aria-hidden="true" />{t("value")}</span>
                                <span className="min-w-0 text-right tabular-nums font-semibold dark:text-white">{formatValue(evalAmount, "MONEY", locale)}</span>
                            </div>
                        </div>
                        {/* 액션 */}
                        <div className="flex gap-1.5 flex-wrap [&>button]:min-h-11">
                            <button
                                onClick={() => goAnalyze(item)}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-neutral-100 dark:bg-surface-dark-muted text-neutral-600 dark:text-neutral-300 rounded-lg text-xs font-semibold transition-colors hover:bg-neutral-200 dark:hover:bg-surface-dark-elevated"
                            >
                                <BarChart3 size={12} /> {t("analyze")}
                            </button>
                            <button
                                onClick={() => onOpenOrder(item)}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-neutral-100 dark:bg-neutral-800/20 text-neutral-900 dark:text-neutral-100 rounded-lg text-xs font-semibold transition-colors hover:bg-neutral-100 dark:hover:bg-neutral-800/40"
                            >
                                <Send size={12} /> {t("order")}
                            </button>
                            {Number(qty) > 0 && (
                                <button
                                    onClick={() => onOpenOrder(item, "sell", String(qty))}
                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 dark:bg-red-950/20 text-red-500 rounded-lg text-xs font-semibold transition-colors hover:bg-red-100 dark:hover:bg-red-950/40"
                                >
                                    <ArrowDownRight size={12} /> {t("sellAll")}
                                </button>
                            )}
                        </div>
                        </div>
                    </details>
                );
            })}
        </div>
    );

    return (
        <>
            {/* 모바일: 카드 뷰 */}
            <div className={compactDesktop ? "lg:hidden" : "md:hidden"}>
                {MobileCardList()}
            </div>

            {/* 데스크탑: 테이블 뷰 */}
            <div className={`hidden overflow-x-auto ${compactDesktop ? "lg:block" : "md:block"}`}>
                <table className="w-full text-left border-collapse min-w-[900px]">
                    <thead>
                        <tr className="bg-[#fcfaf7] dark:bg-surface-dark-muted/50 border-b border-neutral-100 dark:border-border-subtle-dark">
                            <th className="p-4 text-center w-16 text-[10px] font-semibold text-neutral-400 uppercase">#</th>
                            <TableHeader label={t("colName")} icon={<Building2 size={12} />} sortKey="name" currentConfig={sortConfig} onSort={handleSort} />
                            <TableHeader label={t("qty")} icon={<Layers size={12} />} sortKey="qty" align="right" currentConfig={sortConfig} onSort={handleSort} />
                            <TableHeader label={compactDesktop ? t("price") : isUs ? t("colPriceUs") : t("colPriceKr")} icon={<Banknote size={12} />} sortKey="price" align="right" currentConfig={sortConfig} onSort={handleSort} />
                            {compactDesktop && <TableHeader label={t("avgPrice")} sortKey="avg_price" align="right" currentConfig={sortConfig} onSort={handleSort} />}
                            <TableHeader label={t("colReturn")} icon={<Percent size={12} />} sortKey="profit_rt" align="right" currentConfig={sortConfig} onSort={handleSort} />
                            <TableHeader label={t("cost")} icon={<Wallet size={12} />} sortKey="pchs_amt" align="right" currentConfig={sortConfig} onSort={handleSort} />
                            <TableHeader label={t("value")} icon={<BadgeDollarSign size={12} />} sortKey="evlu_amt" align="right" currentConfig={sortConfig} onSort={handleSort} />
                            <th className="p-4 text-center text-[10px] font-semibold text-neutral-400 uppercase">Action</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 dark:divide-border-subtle-dark">
                        {sortedItems.length === 0 && (
                            <EmptyRow colSpan={compactDesktop ? 9 : 8} message={t("emptyHoldings")} />
                        )}
                        {sortedItems.map((item, idx) => {
                            const profitRt = Number(getFieldValue(item, "profit_rt"));
                            const price = Number(getFieldValue(item, "price"));
                            const avgPrice = Number(getFieldValue(item, "avg_price"));
                            const qty = getFieldValue(item, "qty");
                            const isPositive = profitRt >= 0;

                            return (
                                <tr key={idx} className="group hover:bg-[#f5f1eb] dark:hover:bg-surface-dark-muted/30 transition-colors">
                                    <td className="p-4 text-center tabular-nums text-xs text-neutral-400">{idx + 1}</td>
                                    <td className="p-4">
                                        <div data-holding-name className="flex flex-col">
                                            <span className="font-semibold text-sm dark:text-neutral-100 leading-none mb-1 group-hover:text-neutral-900 dark:group-hover:text-neutral-100 transition-colors">
                                                {getFieldValue(item, "name")}
                                            </span>
                                            <span className="text-[10px] tabular-nums text-neutral-500">{item.pdno || item.ovrs_pdno}</span>
                                            {renderGroupBadge(item)}
                                        </div>
                                    </td>
                                    <td className="p-4 text-right tabular-nums text-sm font-bold dark:text-neutral-300">
                                        {formatValue(qty, "QTY")}
                                    </td>
                                    <td className="p-4 text-right tabular-nums text-sm"><div className="space-y-0.5">
                                        <div className="font-semibold dark:text-neutral-200">
                                            {formatValue(price, "MONEY", locale)}
                                        </div>
                                        {!compactDesktop && <div className="text-[11px] text-neutral-400 font-medium">
                                            {formatValue(avgPrice, "MONEY", locale)}
                                        </div>}
                                    </div></td>
                                    {compactDesktop && <td className="whitespace-nowrap p-4 text-right text-sm tabular-nums text-neutral-500 dark:text-neutral-400">{formatValue(avgPrice, "MONEY", locale)}</td>}
                                    <td className={`p-4 text-right tabular-nums text-sm font-semibold ${isPositive ? "text-rose-500" : "text-emerald-600 dark:text-emerald-400"}`}>
                                        {isPositive ? "▲ +" : "▼ "}{profitRt.toFixed(2)}%
                                    </td>
                                    <td className="p-4 text-right tabular-nums text-sm font-bold text-neutral-600 dark:text-neutral-400">
                                        {formatValue(getFieldValue(item, "pchs_amt"), "MONEY", locale)}
                                    </td>
                                    <td className="p-4 text-right tabular-nums text-sm font-semibold dark:text-white">
                                        {formatValue(getFieldValue(item, "evlu_amt"), "MONEY", locale)}
                                    </td>
                                    <td className="p-4 text-center">
                                        <div data-holding-actions className="flex items-center justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <button
                                                onClick={() => goAnalyze(item)}
                                                className="p-1.5 hover:bg-neutral-200 dark:hover:bg-surface-dark-elevated rounded-lg text-neutral-500 transition-colors"
                                                title={t("analyzeStock")}
                                            >
                                                <BarChart3 size={16} />
                                            </button>
                                            <button
                                                onClick={() => onOpenOrder(item)}
                                                className="p-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800/30 rounded-lg text-neutral-900 dark:text-neutral-100 transition-colors"
                                                title={t("order")}
                                            >
                                                <Send size={16} />
                                            </button>
                                            {Number(qty) > 0 && (
                                                <button
                                                    onClick={() => onOpenOrder(item, "sell", String(qty))}
                                                    className="flex items-center gap-1 px-2 py-1.5 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg text-red-500 transition-colors text-[11px] font-semibold"
                                                    title={t("sellAll")}
                                                >
                                                    <ArrowDownRight size={13} /> {t("sellAllShort")}
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </>
    );
}

function TableHeader({ label, icon, sortKey, align = "left", currentConfig, onSort }: any) {
    const isActive = currentConfig.key === sortKey;
    return (
        <th
            className={`p-4 cursor-pointer select-none transition-colors hover:bg-surface-muted-hover dark:hover:bg-surface-dark-muted ${align === "right" ? "text-right" : "text-left"}`}
            onClick={() => onSort(sortKey)}
        >
            <div className={`flex items-center gap-1.5 ${align === "right" ? "justify-end" : "justify-start"}`}>
                {icon && <span aria-hidden="true" className="shrink-0 text-neutral-400">{icon}</span>}
                <span className={`text-[10px] font-semibold uppercase tracking-widest ${isActive ? "text-neutral-900 dark:text-neutral-100" : "text-neutral-400"}`}>
                    {label}
                </span>
                <div className="text-neutral-300 dark:text-neutral-500">
                    {isActive ? (
                        currentConfig.direction === "asc" ? <ChevronUp size={14} className="text-neutral-900 dark:text-neutral-100" /> : <ChevronDown size={14} className="text-neutral-900 dark:text-neutral-100" />
                    ) : (
                        <ChevronsUpDown size={14} />
                    )}
                </div>
            </div>
        </th>
    );
}

// --- 수동 주문 모달 서브 컴포넌트 ---
interface OrderModalProps {
    isUs: boolean;
    stock: any;
    balanceKey: string;
    kiOrderCash: any;
    reqPostOrderCash: typeof reqPostOrderCash | typeof reqPostOrderUs;
    exRate: number;
    initialMode?: "buy" | "sell";
    initialQty?: string;
    onClose: () => void;
    onResult: NonNullable<InquireBalanceResultProps["onOrderResult"]>;
}

function OrderModal({ isUs, stock, balanceKey, kiOrderCash, reqPostOrderCash, exRate, initialMode = "buy", initialQty = "1", onClose, onResult }: OrderModalProps) {
    const t = useTranslations("balanceHoldings");
    const dispatch = useAppDispatch();

    const pdno = stock.pdno || stock.ovrs_pdno;
    const name = getFieldValue(stock, "name");
    const excgCd = stock.ovrs_excg_cd || (isUs ? "NASD" : "");

    const rawPrice = Number(getFieldValue(stock, "price")) || 0;
    // isUs인 경우 원화 기준 가격을 환율로 나눠 달러로 변환
    const initialPrice = isUs && exRate > 0 && rawPrice > 0
        ? parseFloat((rawPrice / exRate).toFixed(2))
        : rawPrice;

    const [buyOrSell, setBuyOrSell] = useState<"buy" | "sell">(initialMode);
    const [priceDraft, setPrice] = useState<string>();
    const [startingQuote, setStartingQuote] = useState({ ticker: pdno, isUs, price: initialPrice });
    if (startingQuote.ticker !== pdno || startingQuote.isUs !== isUs) {
        setStartingQuote({ ticker: pdno, isUs, price: initialPrice });
        setPrice(undefined);
    }
    const [qty, setQty] = useState(initialQty);
    const heldQty = getFieldValue(stock, "qty");
    const [priceError, setPriceError] = useState("");
    const [qtyError, setQtyError] = useState("");
    // 이 주문창에서 시작한 조회의 결과만 가격에 반영한다.
    const loadQuote = useCallback(async () => {
        const input = { PDNO: pdno };
        if (isUs) {
            const result = await dispatch(reqGetQuotationsPriceDetail(input)).unwrap();
            const last = Number(result?.output?.last);
            return result?.rt_cd === "0" && last > 0 ? last.toFixed(2) : null;
        }
        const result = await dispatch(reqGetInquirePrice(input)).unwrap();
        const last = Number(result?.output?.stck_prpr);
        return last > 0 ? String(last) : null;
    }, [pdno, isUs, dispatch]);
    const needsPrice = startingQuote.price === 0 && Boolean(pdno);
    const { result: quote } = useClientQuery(needsPrice ? loadQuote : null);
    const isFetchingPrice = needsPrice && !quote;
    const price = priceDraft ?? quote?.data ?? (startingQuote.price > 0 ? String(startingQuote.price) : "");

    const isPending = kiOrderCash?.state === "pending";
    const handleSubmitOrder = async () => {
        if (isPending) return;
        let hasError = false;
        if (!price || Number(price) <= 0) {
            setPriceError(t("priceError"));
            hasError = true;
        } else {
            setPriceError("");
        }
        if (!qty || Number(qty) <= 0) {
            setQtyError(t("qtyError"));
            hasError = true;
        } else {
            setQtyError("");
        }
        if (hasError) return;

        const pathname = window.location.pathname;
        const action = await dispatch(reqPostOrderCash({
            kakaoId: balanceKey,
            PDNO: pdno,
            buyOrSell,
            excg_cd: excgCd,
            price: String(price),
            qty: String(qty),
        }));
        // A completed order may refresh the account that submitted it while its view is still selected.
        const activeParams = new URLSearchParams(window.location.search);
        const activeAccount = activeParams.get("key");
        const activeIsUs = activeParams.get("country") === "us";
        if (window.location.pathname !== pathname || activeIsUs !== isUs || (activeAccount && activeAccount !== balanceKey)) return;
        if (action.meta.requestStatus === "fulfilled") {
            const response = action.payload;
            const data = response?.data ?? response;
            if (reqPostOrderCash === reqPostOrderUs && response?.rt_cd !== "0") {
                onResult("error", t("orderFailed", { message: data?.rt_msg || data?.msg1 || t("brokerRejected") }));
                return;
            }
            onResult("success", t("orderDone", { message: data?.msg1 || data?.rt_msg || t("orderRequested") }));
        } else {
            const response = action.payload;
            const message = typeof response === "string" ? response
                : response?.rt_msg || response?.msg1 || ("error" in action ? action.error.message : undefined);
            onResult("error", t("orderFailed", { message: message || t("unknownError") }));
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="w-full max-w-md bg-surface-card dark:bg-surface-dark-card border border-neutral-200 dark:border-border-subtle-dark rounded-[2rem] p-6 shadow-none space-y-6 relative mx-4">
                
                <div className="flex items-center justify-between">
                    <div>
                        <span className="text-[10px] font-semibold text-neutral-900 dark:text-neutral-100 uppercase tracking-widest">Manual Trading</span>
                        <h3 className="text-xl font-semibold dark:text-white mt-0.5">{name}</h3>
                        <p className="text-xs text-neutral-400 tabular-nums">
                            {pdno} • {isUs ? t("marketUs", { code: excgCd }) : t("marketKr")}
                        </p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-surface-muted-hover dark:hover:bg-surface-dark-muted rounded-xl text-neutral-400 transition-colors">
                        <X size={20} />
                    </button>
                </div>

                <div className="grid grid-cols-2 p-1 bg-surface-canvas dark:bg-surface-dark-muted rounded-xl">
                    <button
                        onClick={() => setBuyOrSell("buy")}
                        className={`py-2.5 text-sm font-semibold rounded-lg transition-all ${buyOrSell === "buy" ? "bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 shadow-none" : "text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"}`}
                    >
                        {t("buyBtn")}
                    </button>
                    <button
                        onClick={() => setBuyOrSell("sell")}
                        className={`py-2.5 text-sm font-semibold rounded-lg transition-all ${buyOrSell === "sell" ? "bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 text-white shadow-none" : "text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"}`}
                    >
                        {t("sellBtn")}
                    </button>
                </div>

                <div className="space-y-4">
                    <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-neutral-400 uppercase tracking-wider">
                          {isUs ? t("priceUsd") : t("priceKrw")}
                        </label>
                        <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-neutral-400">{isUs ? "$" : "₩"}</span>
                            <input
                                type="number"
                                step={isUs ? "0.01" : "1"}
                                min={isUs ? "0.01" : "1"}
                                value={price}
                                onChange={(e) => { setPrice(e.target.value); if (priceError) setPriceError(""); }}
                                className={`w-full bg-[#fcfaf7] dark:bg-surface-dark-muted/50 border pl-8 pr-4 py-3 rounded-xl tabular-nums font-bold text-sm focus:outline-none focus:border-neutral-300 dark:focus:border-neutral-600 dark:text-white ${priceError ? "border-rose-500 dark:border-rose-500" : "border-neutral-200 dark:border-border-subtle-dark"}`}
                                placeholder={isUs ? "0.00" : "0"}
                            />
                        </div>
                        {priceError && <p className="text-xs text-rose-500 font-medium">{priceError}</p>}
                    </div>

                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                            <label className="text-xs font-semibold text-neutral-400 uppercase tracking-wider">{t("qtyLabel")}</label>
                            {buyOrSell === "sell" && Number(heldQty) > 0 && (
                                <button
                                    type="button"
                                    onClick={() => { setQty(String(heldQty)); if (qtyError) setQtyError(""); }}
                                    className="text-[11px] font-semibold text-neutral-900 dark:text-neutral-100 hover:underline"
                                >
                                    {t("sellAllQty", { qty: formatValue(heldQty, "QTY") })}
                                </button>
                            )}
                        </div>
                        <div className={`flex items-center border rounded-xl overflow-hidden ${qtyError ? "border-rose-500 dark:border-rose-500" : "border-neutral-200 dark:border-border-subtle-dark"}`}>
                            <button
                                type="button"
                                onClick={() => {
                                    const v = Math.max(1, (Number(qty) || 1) - 1);
                                    setQty(String(v));
                                    if (qtyError) setQtyError("");
                                }}
                                className="px-4 py-3 text-lg font-semibold text-neutral-500 hover:bg-surface-muted-hover dark:hover:bg-surface-dark-muted transition-colors select-none"
                            >−</button>
                            <input
                                type="number"
                                value={qty}
                                onChange={(e) => { setQty(e.target.value); if (qtyError) setQtyError(""); }}
                                className="flex-1 bg-[#fcfaf7] dark:bg-surface-dark-muted/50 text-center tabular-nums font-bold text-sm focus:outline-none dark:text-white py-3 min-w-0"
                                placeholder="1"
                                min="1"
                            />
                            <button
                                type="button"
                                onClick={() => {
                                    const v = (Number(qty) || 0) + 1;
                                    setQty(String(v));
                                    if (qtyError) setQtyError("");
                                }}
                                className="px-4 py-3 text-lg font-semibold text-neutral-500 hover:bg-surface-muted-hover dark:hover:bg-surface-dark-muted transition-colors select-none"
                            >+</button>
                        </div>
                        {qtyError && <p className="text-xs text-rose-500 font-medium">{qtyError}</p>}
                    </div>
                </div>

                <div className="p-4 bg-[#fcfaf7] dark:bg-surface-dark-muted/40 border border-neutral-100 dark:border-border-subtle-dark rounded-2xl flex justify-between items-center text-sm">
                    <span className="font-bold text-neutral-400">{t("estTotal")}</span>
                    <span className="tabular-nums font-semibold dark:text-white">
                        {isUs
                            ? `$${((Number(price) || 0) * (Number(qty) || 0)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                            : `₩${((Number(price) || 0) * (Number(qty) || 0)).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
                        }
                    </span>
                </div>

                <button
                    disabled={isPending}
                    onClick={handleSubmitOrder}
                    className={`w-full py-3.5 rounded-xl text-white text-sm font-semibold transition-all flex items-center justify-center gap-2 shadow-none ${buyOrSell === "buy" ? "bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 hover:bg-neutral-800 dark:hover:bg-neutral-200" : "bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 hover:bg-neutral-900 dark:hover:bg-neutral-100"} disabled:bg-neutral-300 dark:disabled:bg-surface-dark-elevated`}
                >
                    {isPending ? (
                        <>
                            <Loader2 size={16} className="animate-spin" />
                            {t("processing")}
                        </>
                    ) : (
                        <>
                            <Send size={16} />
                            {buyOrSell === "buy" ? t("submitBuy") : t("submitSell")}
                        </>
                    )}
                </button>
            </div>
        </div>
    );
}
