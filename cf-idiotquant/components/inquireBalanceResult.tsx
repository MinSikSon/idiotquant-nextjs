"use client";

import { PageSearch } from "@/components/page-search";
import type { OpenOrder } from "@/components/balance/portfolioStocks";
import { useClientQuery } from "@/lib/utils/clientQuery";
import React, { useCallback, useState, useMemo } from "react";
import { useTranslations } from "next-intl";
import { AlertCircle, Loader2, Send, X } from "lucide-react";
import { useAppDispatch } from "@/lib/hooks";
import { balanceStockOptions, buildBalanceStockMaster } from "@/lib/utils/balanceStockMaster";
import { holdingField } from "@/lib/features/capital/portfolioRows";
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


interface InquireBalanceResultProps {
    balanceKey: any;
    kiBalance: any;
    isUs: boolean;
    kiOrderCash?: any;
    reqPostOrderCash: typeof reqPostOrderCash | typeof reqPostOrderUs;
    onOrderResult: (status: "success" | "error", message: string) => void;
    children: (openOrder: OpenOrder) => React.ReactNode;
}

export default function InquireBalanceResult({ balanceKey, kiBalance, isUs, kiOrderCash, reqPostOrderCash, onOrderResult, children }: InquireBalanceResultProps) {
    const t = useTranslations("balanceHoldings");
    const exRate = Number(kiBalance?.output2?.[0]?.frst_bltn_exrt || 0);
    const balanceFailed = kiBalance.state === "rejected" ||
        (kiBalance.rt_cd != null && String(kiBalance.rt_cd) !== "0");
    const [order, setOrder] = useState<{ stock: any; mode: "buy" | "sell"; qty: string } | null>(null);

    const stockMaster = useMemo(() => buildBalanceStockMaster(isUs ? 'US' : 'KR',
        validCorpCode, [nasdaq_tickers, nyse_tickers, amex_tickers]), [isUs]);
    const searchOptions = useMemo(() => balanceStockOptions(stockMaster), [stockMaster]);

    const openOrder: OpenOrder = (stock, mode = "buy", qty = "1") => {
        const listed = isUs && !stock.ovrs_excg_cd && stockMaster.find(item => item.pdno === (stock.pdno || stock.ovrs_pdno));
        setOrder({ stock: listed ? { ...stock, ovrs_excg_cd: listed.ovrs_excg_cd } : stock, mode, qty });
    };
    const handleOrderResult = (status: "success" | "error", message: string) => {
        if (status === "success") setOrder(null);
        onOrderResult(status, message);
    };

    return (
        <>
            <PageSearch purpose="balance" label={t("searchLabel")} market={isUs ? "US" : "KR"} options={searchOptions} requireSelection useBalanceStockIndex
                onSelect={value => {
                    const stock = stockMaster.find(item => item.pdno.toLowerCase() === value.toLowerCase() || item.prdt_name.toLowerCase() === value.toLowerCase());
                    if (stock) openOrder(stock);
                }} />
            {kiBalance.msg1 && balanceFailed && (
                <div role="alert" className="flex items-start gap-2 rounded-[var(--radius-panel)] border border-red-200 bg-red-50 p-2.5 dark:border-red-900/50 dark:bg-red-950/30">
                    <AlertCircle size={18} className="mt-0.5 shrink-0 text-red-500" />
                    <p className="text-sm font-medium leading-relaxed text-red-700 dark:text-red-300">{kiBalance.msg1}</p>
                </div>
            )}
            {children(openOrder)}
            {order && (
                <OrderModal
                    isUs={isUs}
                    stock={order.stock}
                    balanceKey={balanceKey}
                    kiOrderCash={kiOrderCash}
                    reqPostOrderCash={reqPostOrderCash}
                    exRate={exRate}
                    initialMode={order.mode}
                    initialQty={order.qty}
                    onClose={() => setOrder(null)}
                    onResult={handleOrderResult}
                />
            )}
        </>
    );
}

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
    onResult: InquireBalanceResultProps["onOrderResult"];
}

function OrderModal({ isUs, stock, balanceKey, kiOrderCash, reqPostOrderCash, exRate, initialMode = "buy", initialQty = "1", onClose, onResult }: OrderModalProps) {
    const t = useTranslations("balanceHoldings");
    const dispatch = useAppDispatch();

    const pdno = stock.pdno || stock.ovrs_pdno;
    const name = holdingField(stock, "name");
    const excgCd = stock.ovrs_excg_cd || (isUs ? "NASD" : "");

    const rawPrice = Number(holdingField(stock, "price")) || 0;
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
    const heldQty = holdingField(stock, "quantity");
    const [priceError, setPriceError] = useState("");
    const [qtyError, setQtyError] = useState("");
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
                                className={`w-full bg-[#fcfaf7] dark:bg-surface-dark-muted/50 border pl-8 pr-4 py-3 rounded-xl tabular-nums font-bold text-base sm:text-sm focus:outline-none focus:border-neutral-300 dark:focus:border-neutral-600 dark:text-white ${priceError ? "border-rose-500 dark:border-rose-500" : "border-neutral-200 dark:border-border-subtle-dark"}`}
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
                                    {t("sellAllQty", { qty: Number(heldQty).toLocaleString(undefined, { maximumFractionDigits: 20 }) })}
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
                                className="flex-1 bg-[#fcfaf7] dark:bg-surface-dark-muted/50 text-center tabular-nums font-bold text-base sm:text-sm focus:outline-none dark:text-white py-3 min-w-0"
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
