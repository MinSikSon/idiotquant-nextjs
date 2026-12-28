"use client";

import { metricNumber, useBalanceCapitalResults, useBalanceLikeMetrics, useBalanceResources } from "./useBalanceResources";
import { useBalanceAutoRefresh } from "./useBalanceAutoRefresh";
import { postRebalancingPreview, requestRebalancingAction } from "@/lib/features/capital/capitalAPI";
import type { RebalancingPolicy, RebalancingAction } from "@/lib/features/capital/rebalancing";
import type { BalanceTabs } from "./balanceTabs";
import { useState, useCallback, useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/i18n/locales";
import { useRoundedWon } from "./money";
import {
  ChevronRight, RefreshCw, AlertCircle, PieChart, ArrowDownToLine, ArrowUpFromLine, ArrowLeftRight, Landmark, Banknote, Layers, Coins,
} from "lucide-react";
import BrokerOrdersTable, { brokerOrderSide, type BrokerOrder } from "@/components/balance/brokerOrdersTable";
import TradingAccountManager from "@/components/balance/tradingAccountManager";
import { useSession } from "next-auth/react";
import { useBalanceAccount } from "@/components/balance/useBalanceAccount";
import { representativePortfolioUserId } from "@/lib/features/algorithmTrade/representativePortfolio";

import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import {
  reqFetchTradingStatus,
  reqSetTradingActive,
  selectTradingStatus,
} from "@/lib/features/algorithmTrade/algorithmTradeSlice";
import {
  reqGetOverseasStockTradingInquirePresentBalance,
  getKoreaInvestmentUsMaretPresentBalance,
  reqPostOrderUs,
  getKoreaInvestmentUsOrder,
  getKoreaInvestmentUsMaretNccs,
  reqGetOverseasStockTradingInquireNccs,
  getKoreaInvestmentUsMaretCcnl,
  reqGetOverseasStockTradingInquireCcnl,
  KoreaInvestmentOverseasCcnl,
  KoreaInvestmentOverseasNccs,
  KoreaInvestmentUsOrder
} from "@/lib/features/koreaInvestmentUsMarket/koreaInvestmentUsMarketSlice";
import {
  KakaoTotal,
  selectKakaoMemberList, selectKakaoTotal
} from "@/lib/features/kakao/kakaoSlice";
import {
  KrUsCapitalType, QuantRule, reqGetUsCapital,
  reqPostUsCapitalTokenPlusAll, reqPostUsCapitalTokenPlusOne,
  reqPostUsCapitalTokenMinusAll, reqPostUsCapitalTokenMinusOne,
  selectUsCapital, selectUsCapitalTokenMinusAll,
  selectUsCapitalTokenPlusAll, selectUsCapitalTokenPlusOne,
  selectUsCapitalTokenMinusOne,
  reqPostUsCapitalTokenResetAll, reqPostUsCapitalTokenResetOne,
  selectUsCapitalTokenResetAll, selectUsCapitalTokenResetOne,
  reqPostUsCapitalGroupCreate, reqPostUsCapitalGroupUpdate,
  reqPostUsCapitalGroupDelete, reqPostUsCapitalStockGroup, reqPostUsCapitalStocksGroup, reqPostUsCapitalLikesCopy,
  reqPostUsCapitalStockRemove, reqPostUsCapitalStocksRemove,
  selectUsGroupOp,
  reqGetUsQuantRule, reqPostUsQuantRule, selectUsQuantRule,
  reqGetUsTradingActivity, selectUsActivity,
} from "@/lib/features/capital/capitalSlice";
import { selectLikedList } from "@/lib/features/stockLikes/stockLikesSlice";
import { createPausedGroup } from "@/lib/features/capital/stockList";
import { getQuotationsPriceDetail } from "@/lib/features/koreaInvestmentUsMarket/koreaInvestmentUsMarketAPI";

import { accruedPoints, buildPortfolioRows } from "@/lib/features/capital/portfolioRows";
import InquireBalanceResult from "@/components/inquireBalanceResult";
import AssetHistoryCard from "@/components/balance/assetHistoryCard";
import { usAssetTotal } from "@/lib/features/capital/assetHistory";
import PortfolioStocks, { PortfolioKpis, type GroupEdit, type Kpi } from "@/components/balance/portfolioStocks";
import PortfolioSettings, { FoldPanel } from "@/components/balance/portfolioSettings";
import TradingFundingPanel from "@/components/balance/tradingFundingPanel";
import { tradingCash } from "@/lib/features/capital/fundingInsights";
import TradingOrderReviewBanner from "@/components/balance/tradingOrderReviewBanner";
import TradingCyclePanel from "@/components/balance/tradingCyclePanel";
import TradingFlowSummary from "@/components/balance/tradingFlowSummary";
import TradingActivityPanel from "@/components/balance/tradingActivityPanel";
import StockListTable, { type GroupSelection } from "@/components/balance/stockListTable";
import { postCapitalGroupDistributeBudget } from "@/lib/features/capital/capitalAPI";
import dynamic from "next/dynamic";
import { ChartSectionSkeleton } from "@/components/balance/shared";
const PortfolioChartSection = dynamic(
  () => import("@/components/balance/portfolioChart").then(m => ({ default: m.PortfolioChartSection })),
  { ssr: false, loading: () => <ChartSectionSkeleton /> }
);
import { BalanceShell } from "@/components/balance/balanceShell";
import {
  useToast,
  SectionPanel, AccountSelector, TradingLoadError,
  MetricChip,
  fmtUsd, fmtKrw, formatTime,
} from "@/components/balance/shared";

export function BalanceUsView({ tabs, countryToggle, mobile }: { tabs: BalanceTabs; countryToggle: React.ReactNode; mobile: boolean }) {
  const t = useTranslations("balanceView");
  const tp = useTranslations("portfolio");
  const tb = useTranslations("balance");
  const locale = useLocale() as Locale;
  const { data: session, status } = useSession();
  const wonAmount = useRoundedWon();
  const dispatch = useAppDispatch();
  const [balanceKey, setBalanceKey, syncDefaultKey] = useBalanceAccount(session?.user?.id);

  const kiBalance = useAppSelector(state => getKoreaInvestmentUsMaretPresentBalance(state, balanceKey));
  const kiCcnl = useAppSelector(getKoreaInvestmentUsMaretCcnl) as KoreaInvestmentOverseasCcnl;
  const kiNccs = useAppSelector(getKoreaInvestmentUsMaretNccs) as KoreaInvestmentOverseasNccs;
  const kiUsOrder = useAppSelector(getKoreaInvestmentUsOrder) as KoreaInvestmentUsOrder;
  const kakaoTotal = useAppSelector(selectKakaoTotal) as KakaoTotal;
  const kakaoMemberList = useAppSelector(selectKakaoMemberList);
  const usCapital = useAppSelector(selectUsCapital) as KrUsCapitalType;
  const usActivity = useAppSelector(selectUsActivity);
  const usCapitalPlusAll = useAppSelector(selectUsCapitalTokenPlusAll);
  const usCapitalPlusOne = useAppSelector(selectUsCapitalTokenPlusOne);
  const usCapitalMinusAll = useAppSelector(selectUsCapitalTokenMinusAll);
  const usCapitalMinusOne = useAppSelector(selectUsCapitalTokenMinusOne);
  const usCapitalResetAll = useAppSelector(selectUsCapitalTokenResetAll);
  const usCapitalResetOne = useAppSelector(selectUsCapitalTokenResetOne);
  const usGroupOp = useAppSelector(selectUsGroupOp);
  const usQuantRule = useAppSelector(selectUsQuantRule);
  const likedListAll = useAppSelector(selectLikedList);
  const usLikedList = useMemo(() => (likedListAll ?? []).filter((l: any) => !!l.is_us), [likedListAll]);
  const portfolioUserId = representativePortfolioUserId(session?.user);
  const isMaster = !!portfolioUserId;

  const likedTickers = useMemo(() => {
    const tickers = new Set<string>();
    for (const item of usLikedList) if (item?.ticker) tickers.add(String(item.ticker));
    for (const stock of usCapital?.stock_list ?? []) {
      if (stock?.group_id === "__likes__" && stock.symbol) tickers.add(String(stock.symbol));
    }
    return tickers;
  }, [usLikedList, usCapital]);
  const readLikeMetrics = useCallback(async (ticker: string) => {
    const response = await getQuotationsPriceDetail(ticker);
    const output = response?.output ?? {};
    return { per: metricNumber(output.perx), pbr: metricNumber(output.pbrx), eps: metricNumber(output.epsx), bps: metricNumber(output.bpsx) };
  }, []);
  const usLikeMetrics = useBalanceLikeMetrics(likedTickers, readLikeMetrics);

  const tradingStatus = useAppSelector(selectTradingStatus);

  const [groupEdit, setGroupEdit] = useState<GroupEdit | null>(null);
  const [managing, setManaging] = useState(false);
  const [receiptsOpen, setReceiptsOpen] = useState(false);
  const [plansOpen, setPlansOpen] = useState(false);
  const [requestedGroup, setRequestedGroup] = useState<GroupSelection>(null);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const { toasts, addToast, removeToast } = useToast();

  const fetchAll = useCallback((key: string) => {
    if (!key || key === "undefined") return;
    dispatch(reqGetOverseasStockTradingInquirePresentBalance(key));
    dispatch(reqGetOverseasStockTradingInquireCcnl(key));
    dispatch(reqGetOverseasStockTradingInquireNccs(key));
    dispatch(reqGetUsCapital(key));
    dispatch(reqGetUsTradingActivity(key));
  }, [dispatch]);

  const handleRefresh = useCallback(() => {
    fetchAll(balanceKey);
  }, [balanceKey, fetchAll]);

  const handleToggleTrading = useCallback(async () => {
    if (tradingStatus.state === "pending" || tradingStatus.US === null) return;
    const next = !tradingStatus.US;
    try {
      await dispatch(reqSetTradingActive({ country: "US", isActive: next, key: balanceKey })).unwrap();
      addToast("success", t("usToggled", { state: next ? t("enabled") : t("disabled") }));
    } catch {
      addToast("error", t("toggleFailed"));
    }
  }, [tradingStatus, dispatch, addToast, balanceKey]);

  const handleOrderResult = useCallback((status: "success" | "error", message: string) => {
    addToast(status, message);
    if (status === "success") {
      dispatch(reqGetOverseasStockTradingInquirePresentBalance(balanceKey));
      dispatch(reqGetOverseasStockTradingInquireCcnl(balanceKey));
      dispatch(reqGetOverseasStockTradingInquireNccs(balanceKey));
    }
  }, [balanceKey, dispatch, addToast]);


  const loadAccount = useCallback((key: string) => {
    dispatch(reqGetUsQuantRule(key));
    dispatch(reqFetchTradingStatus({ country: "US", key: key }));
    fetchAll(key);
  }, [dispatch, fetchAll]);
  useBalanceResources("US", session, status, balanceKey, loadAccount, syncDefaultKey);

  const reloadCapital = useCallback(() => { dispatch(reqGetUsCapital(balanceKey)); }, [balanceKey, dispatch]);
  useBalanceCapitalResults(
    [usCapitalPlusAll?.state, usCapitalPlusOne?.state, usCapitalMinusAll?.state, usCapitalMinusOne?.state, usCapitalResetAll?.state, usCapitalResetOne?.state],
    usGroupOp, reloadCapital, addToast,
  );

  const refreshBalance = useCallback(async () => {
    if (balanceKey) {
      await Promise.all([
        dispatch(reqGetOverseasStockTradingInquirePresentBalance(balanceKey)),
        dispatch(reqGetUsCapital(balanceKey)),
      ]);
    }
  }, [balanceKey, dispatch]);
  useBalanceAutoRefresh(autoRefresh, refreshBalance);

  const doTokenPlusAll = useCallback((num: number) => dispatch(reqPostUsCapitalTokenPlusAll({ key: balanceKey, num })), [dispatch, balanceKey]);
  const doTokenPlusOne = useCallback((num: number, ticker: string) => { if (ticker) dispatch(reqPostUsCapitalTokenPlusOne({ key: balanceKey, num, ticker })); }, [dispatch, balanceKey]);
  const doTokenMinusAll = useCallback((num: number) => dispatch(reqPostUsCapitalTokenMinusAll({ key: balanceKey, num })), [dispatch, balanceKey]);
  const doTokenMinusOne = useCallback((num: number, ticker: string) => { if (ticker) dispatch(reqPostUsCapitalTokenMinusOne({ key: balanceKey, num, ticker })); }, [dispatch, balanceKey]);
  const doTokenResetAll = useCallback(() => dispatch(reqPostUsCapitalTokenResetAll({ key: balanceKey })), [dispatch, balanceKey]);
  const doTokenResetOne = useCallback((ticker: string) => { if (ticker) dispatch(reqPostUsCapitalTokenResetOne({ key: balanceKey, ticker })); }, [dispatch, balanceKey]);

  const doCreateGroup = useCallback((name: string, tickers?: string[]) => dispatch(reqPostUsCapitalGroupCreate({ key: balanceKey, name, tickers })).unwrap(), [dispatch, balanceKey]);
  const doRenameGroup = useCallback((groupId: string, name: string) => dispatch(reqPostUsCapitalGroupUpdate({ key: balanceKey, groupId, updates: { name } })), [dispatch, balanceKey]);
  const doToggleGroupTrading = useCallback((groupId: string, isActive: boolean) => dispatch(reqPostUsCapitalGroupUpdate({ key: balanceKey, groupId, updates: { is_trading_active: isActive } })), [dispatch, balanceKey]);
  const doDistributeGroupBudget = useCallback(async (groupId: string) => {
    await postCapitalGroupDistributeBudget("US", balanceKey, groupId);
    dispatch(reqGetUsCapital(balanceKey));
    addToast("success", t("distributed"));
  }, [dispatch, balanceKey, addToast]);
  const doDeleteGroup = useCallback((groupId: string) => dispatch(reqPostUsCapitalGroupDelete({ key: balanceKey, groupId })), [dispatch, balanceKey]);
  const doMoveStock = useCallback((ticker: string, groupId: string | null) => dispatch(reqPostUsCapitalStockGroup({ key: balanceKey, ticker, groupId })).unwrap(), [dispatch, balanceKey]);
  const doBulkMove = useCallback((tickers: string[], groupId: string | null) => dispatch(reqPostUsCapitalStocksGroup({ key: balanceKey, tickers, groupId })).unwrap(), [dispatch, balanceKey]);
  const doCopyLikes = useCallback((tickers: string[], groupId: string | null) => dispatch(reqPostUsCapitalLikesCopy({ key: balanceKey, tickers, groupId })).unwrap(), [dispatch, balanceKey]);
  const doCreateStockGroup = (name: string, tickers: string[]) => createPausedGroup({
    create: () => doCreateGroup(name),
    pause: groupId => dispatch(reqPostUsCapitalGroupUpdate({ key: balanceKey, groupId, updates: { is_trading_active: false } })).unwrap(),
    fill: groupId => doCopyLikes(tickers, groupId),
  }, usCapital.groups ?? []);
  const doDeleteStock = useCallback((ticker: string) => dispatch(reqPostUsCapitalStockRemove({ key: balanceKey, ticker })), [dispatch, balanceKey]);
  const doBulkRemove = useCallback((tickers: string[]) => dispatch(reqPostUsCapitalStocksRemove({ key: balanceKey, tickers })).unwrap(), [dispatch, balanceKey]);
  const doRebalancingAction = useCallback((groupId: string, action: RebalancingAction, body?: Record<string, unknown>) => requestRebalancingAction("US", balanceKey, groupId, action, body), [balanceKey]);
  const doPreviewRebalancing = useCallback((groupId: string, policy: RebalancingPolicy) => postRebalancingPreview("US", balanceKey, groupId, policy), [balanceKey]);
  const doSaveGroupSettings = useCallback((groupId: string, settings: { quant_rule: QuantRule | null; budget_krw: number | null; side?: "buy" | "sell"; dca?: boolean; rebalancing?: RebalancingPolicy | null }) => dispatch(reqPostUsCapitalGroupUpdate({ key: balanceKey, groupId, updates: settings })).unwrap(), [dispatch, balanceKey]);
  const doSaveGroupBudget = (groupId: string, budget_krw: number | null) => dispatch(reqPostUsCapitalGroupUpdate({ key: balanceKey, groupId, updates: { budget_krw } })).unwrap();
  const doSaveQuantRule = async (rule: QuantRule) => {
    const result = await dispatch(reqPostUsQuantRule({ key: balanceKey, rule })).unwrap();
    if (result?.success === false) throw new Error(t("ruleSaveFailed"));
  };
  const manageGroup = (groupId: string) => {
    setRequestedGroup(groupId);
    setManaging(true);
    tabs.setTab("settings");
  };

  const out2 = kiBalance?.output2?.[0];
  const out3 = kiBalance?.output3;
  const exRate = Number(out2?.frst_bltn_exrt || 0);
  const totalAssetKrw = Number(out3?.tot_asst_amt || 0);
  const totalAssetUsd = exRate > 0 ? totalAssetKrw / exRate : 0;
  const depositUsd = Number(out2?.frcr_dncl_amt_2 || out2?.frcr_drwg_psbl_amt_1 || 0);
  const depositKrw = depositUsd * exRate;
  const stockEvalKrw = Number(out3?.evlu_amt_smtl_amt || Math.max(0, totalAssetKrw - depositKrw));
  const stockEvalUsd = exRate > 0 ? stockEvalKrw / exRate : 0;
  const totalPnlKrw = Number(out3?.tot_evlu_pfls_amt || 0);
  const totalPnlRate = Number(out3?.evlu_erng_rt1 || 0);
  const isPnlPositive = totalPnlKrw >= 0;
  const isLoading = kiBalance.state === "pending";
  const isFirstLoad = !out3?.tot_asst_amt;
  const hasCapital = usCapital.state !== "rejected";

  const pchsAmtKrw = Number(out3?.pchs_amt_smtl_amt || 0);
  const pchsAmtUsd = exRate > 0 ? pchsAmtKrw / exRate : 0;
  const wdrwPsblKrw = Number(out3?.wdrw_psbl_tot_amt || 0);
  const wdrwPsblUsd = exRate > 0 ? wdrwPsblKrw / exRate : 0;
  const frcr_buy_smtl = Number(out2?.frcr_buy_amt_smtl || 0);
  const frcr_sll_smtl = Number(out2?.frcr_sll_amt_smtl || 0);
  const nxdyFrcrDrwg = Number(out2?.nxdy_frcr_drwg_psbl_amt || 0);
  const totLoanAmtUs = Number(out3?.tot_loan_amt || 0);
  const cmaEvluAmtUs = Number(out3?.cma_evlu_amt || 0);

  const positions = kiBalance.output1 || [];
  const stockWeight = totalAssetKrw > 0 ? (stockEvalKrw / totalAssetKrw) * 100 : 0;

  const balanceFailed = kiBalance.state === "rejected";
  const balanceForbidden = kiBalance.failure === "forbidden";

  const filledOrders = kiCcnl.orderQuery?.accountKey === balanceKey ? kiCcnl.output ?? [] : [];
  const pendingOrders = kiNccs.orderQuery?.accountKey === balanceKey ? kiNccs.output ?? [] : [];
  const funding = <TradingFundingPanel country="US" capital={usCapital} cash={tradingCash("US", kiBalance)} tradingActive={tradingStatus.US} live={autoRefresh} />;
  const plan = <>
              <TradingFlowSummary
                country="US"
                tradingActive={tradingStatus.US}
                groups={usCapital.groups ?? []}
                stockList={usCapital.stock_list ?? []}
                quantRule={usQuantRule?.rule}
                className="mb-2 md:mb-5"
              />
              <TradingCyclePanel country="US" tradingActive={tradingStatus.US} capital={usCapital} activity={usActivity} />
  </>;
  const assetMetrics = !isFirstLoad && (
    <details className="group/metrics mt-2">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-xs font-bold text-neutral-500 dark:text-neutral-400 [&::-webkit-details-marker]:hidden">
        {t("assetDetail")}
        <ChevronRight size={14} aria-hidden="true" className="transition-transform group-open/metrics:rotate-90" />
      </summary>
      <div className="flex flex-wrap gap-2 pb-0.5">
        <MetricChip
          icon={<Banknote size={13} />}
          label={t("us.principal")}
          value={fmtUsd(pchsAmtUsd)}
          valueClass="text-neutral-700 dark:text-neutral-300"
        />
        <MetricChip
          icon={<ArrowUpFromLine size={13} />}
          label={t("us.withdrawable")}
          value={fmtUsd(wdrwPsblUsd)}
          valueClass="text-emerald-500"
        />
        <MetricChip
          icon={<ArrowDownToLine size={13} />}
          label={t("us.buyUsd")}
          value={fmtUsd(frcr_buy_smtl)}
          valueClass="text-rose-400"
        />
        <MetricChip
          icon={<ArrowUpFromLine size={13} />}
          label={t("us.sellUsd")}
          value={fmtUsd(frcr_sll_smtl)}
          valueClass="text-neutral-900 dark:text-neutral-100"
        />
        <MetricChip
          icon={<ArrowLeftRight size={13} />}
          label={t("kr.todayNet")}
          value={fmtUsd(frcr_buy_smtl - frcr_sll_smtl)}
          valueClass={(frcr_buy_smtl - frcr_sll_smtl) >= 0 ? "text-rose-500" : "text-emerald-600 dark:text-emerald-400"}
        />
        {cmaEvluAmtUs > 0 && (
          <MetricChip
            icon={<Coins size={13} />}
            label={t("us.cmaEval")}
            value={fmtKrw(cmaEvluAmtUs, locale)}
            valueClass="text-neutral-700 dark:text-neutral-300"
          />
        )}
        {positions.length > 0 && (
          <MetricChip
            icon={<Layers size={13} />}
            label={t("us.holdingsCount")}
            value={t("us.statsCount", { count: positions.length })}
            valueClass="text-neutral-700 dark:text-neutral-300"
          />
        )}
        {positions.length > 0 && totalAssetKrw > 0 && (
          <MetricChip
            icon={<PieChart size={13} />}
            label={t("us.stockWeight")}
            value={`${stockWeight.toFixed(1)}%`}
            valueClass="text-neutral-700 dark:text-neutral-300"
          />
        )}
        {totLoanAmtUs > 0 && (
          <MetricChip
            icon={<Landmark size={13} />}
            label={t("us.loanKrw")}
            value={fmtKrw(totLoanAmtUs, locale)}
            valueClass="text-orange-500"
          />
        )}
        <p className="w-full text-xs text-[var(--service-muted)]">{t("us.stockTotal")} {fmtUsd(stockEvalUsd)} ({fmtKrw(stockEvalKrw, locale)}) · {t("us.nextDayWithdraw")} {fmtUsd(nxdyFrcrDrwg)}</p>
      </div>
    </details>
  );
  const portfolioChart = (
    <PortfolioChartSection
      output1={kiBalance.output1 || []}
      isUs={true}
      isLoading={isFirstLoad}
    />
  );

  const refreshOrders = () => {
    dispatch(reqGetOverseasStockTradingInquireCcnl(balanceKey));
    dispatch(reqGetOverseasStockTradingInquireNccs(balanceKey));
  };
  const toOrder = (item: any, pending: boolean): BrokerOrder => ({
    id: item.odno, code: item.pdno, name: item.prdt_name,
    side: brokerOrderSide(item.sll_buy_dvsn_cd, item.sll_buy_dvsn_cd_name), sideLabel: item.sll_buy_dvsn_cd_name,
    time: formatTime(item.ord_tmd, tb("originalOrder")), market: item.tr_mket_name || item.tr_crcy_cd,
    orderPrice: Number(item.ft_ord_unpr3) > 0 ? fmtUsd(item.ft_ord_unpr3) : "—",
    orderQuantity: item.ft_ord_qty, fillQuantity: item.ft_ccld_qty,
    fillPrice: Number(item.ft_ccld_unpr3) > 0 ? fmtUsd(item.ft_ccld_unpr3) : "—",
    fillAmount: Number(item.ft_ccld_amt3) > 0 ? fmtUsd(item.ft_ccld_amt3) : "—",
    remaining: item.nccs_qty || "0",
    status: item.prcs_stat_name || (!pending ? "—" : Number(item.ft_ccld_qty) > 0 ? t("partialFill") : t("orderWaiting")),
  });
  const balanceReady = !balanceFailed && !isFirstLoad;
  const capitalReady = usCapital.state === "fulfilled" || (usCapital.state === "pending" && !!usCapital.groups);
  const pending = pendingOrders.map(item => toOrder(item, true));
  const rows = buildPortfolioRows({
    holdings: balanceReady ? kiBalance.output1 ?? [] : [],
    capital: capitalReady ? usCapital : { stock_list: [] },
    pending, tradingActive: tradingStatus.US, isUs: true, exchangeRate: exRate, totalAssetWon: totalAssetKrw,
    nameOf: () => undefined,
  });
  const kpiValue = (value: string) => balanceFailed ? "—" : isFirstLoad ? null : value;
  const monthlyBudget = usCapital.refill_plan?.account_monthly_krw;
  const kpis: Kpi[] = [
    { label: t("us.totalUsd"), value: kpiValue(fmtUsd(totalAssetUsd)), note: `${fmtKrw(totalAssetKrw, locale)} · ${t("rateWon", { rate: exRate.toLocaleString() })}` },
    { label: tp("pnl"), value: kpiValue(`${isPnlPositive ? "+" : ""}${fmtUsd(exRate > 0 ? totalPnlKrw / exRate : 0)}`), note: `${totalPnlRate > 0 ? "+" : ""}${totalPnlRate.toFixed(2)}%`, tone: isPnlPositive ? "up" : "down" },
    { label: t("us.fxDeposit"), value: kpiValue(fmtUsd(depositUsd)) },
    { label: tp("budgetAccrued"), value: capitalReady ? wonAmount(accruedPoints(usCapital.stock_list ?? [])) : hasCapital ? null : "—", note: monthlyBudget == null ? undefined : tp("monthly", { amount: wonAmount(monthlyBudget) }) },
  ];

  return (
    <BalanceShell
      tabs={tabs}
      mobile={mobile}
      pendingCount={pending.length}
      toasts={toasts}
      onRemoveToast={removeToast}
      countryToggle={countryToggle}
      scrollLabel={isMaster ? t("scrollUsWith", { name: (Array.isArray(kakaoMemberList?.list)
        ? kakaoMemberList.list.find((item: { key: string | number; value?: { nickname?: string } }) => String(item.key) === balanceKey)?.value?.nickname
        : undefined) || balanceKey }) : t("scrollUs")}
      trading={{ active: tradingStatus.US, pending: tradingStatus.state === "pending", onToggle: handleToggleTrading }}
      autoRefresh={autoRefresh}
      onToggleAutoRefresh={() => setAutoRefresh(v => !v)}
      isLoading={isLoading}
      onRefresh={handleRefresh}
      navigationInfo={exRate > 0 && (
        <div data-balance-fx-rate className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-[var(--radius-control)] border border-neutral-200 bg-surface-card px-3 py-1.5 dark:border-border-subtle-dark dark:bg-surface-dark-card">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-neutral-500 dark:text-neutral-400"><ArrowLeftRight size={12} aria-hidden="true" />{t("fxRate")}</span>
          <span className="text-sm tabular-nums font-semibold text-neutral-900 dark:text-neutral-100">
            {t("rateWon", { rate: exRate.toLocaleString() })}
          </span>
        </div>
      )}
      accountSelector={
        <AccountSelector
          country="US"
          balanceKey={balanceKey}
          setBalanceKey={key => {
            setBalanceKey(key);
            setRequestedGroup(null);
            setGroupEdit(null);
          }}
          kakaoMemberList={kakaoMemberList}
          isMaster={isMaster}
          userId={portfolioUserId}
          mobile={mobile}
          compactDesktop
        />
      }
      orderNotice={session?.user?.id && balanceKey && (
        <TradingOrderReviewBanner
          key={`${session.user.id}:${isMaster}:${balanceKey}`}
          country="US"
          account={balanceKey}
          adminView={isMaster && balanceKey !== String(session.user.id)}
        />
      )}
      panels={{
        stocks: <>
          <PortfolioKpis items={kpis} label={t("investStatus")} />
          <AssetHistoryCard key={balanceKey} country="US" account={balanceKey} total={balanceReady ? usAssetTotal(kiBalance?.output2, out3) : null} mobile={mobile} members={Array.isArray(kakaoMemberList?.list) ? kakaoMemberList.list : undefined} />
            {balanceFailed && <div className="mb-2 flex flex-wrap items-center gap-3 rounded-md border border-[var(--service-line)] bg-[var(--service-panel)] p-3">
              <div role="status" className="flex flex-1 items-start gap-2">
                <AlertCircle size={16} className="mt-0.5 shrink-0 text-red-500" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold">{t(balanceForbidden ? "us.deniedTitle" : "us.balanceLoadFailed")}</p>
                  {balanceForbidden && <p className="text-xs text-[var(--service-muted)]">{t("us.deniedBody")}</p>}
                </div>
              </div>
              <button type="button" onClick={() => dispatch(reqGetOverseasStockTradingInquirePresentBalance(balanceKey))}
                className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-xs font-semibold">
                <RefreshCw size={13} aria-hidden="true" /> {t("retry")}
              </button>
            </div>}
          {!hasCapital && <TradingLoadError onRetry={reloadCapital} />}
          <InquireBalanceResult
            balanceKey={balanceKey}
            kiBalance={kiBalance as any}
            isUs={true}
            reqPostOrderCash={reqPostOrderUs}
            kiOrderCash={kiUsOrder}
            onOrderResult={handleOrderResult}
          >
            {openOrder => <PortfolioStocks
              key={balanceKey}
              country="US"
              capital={usCapital}
              capitalReady={capitalReady}
              balanceReady={balanceReady}
              rows={rows}
              exchangeRate={exRate}
              tradingActive={tradingStatus.US}
              autoRefresh={autoRefresh}
              onToggleAutoRefresh={() => setAutoRefresh(v => !v)}
              onToggleGroup={isMaster ? doToggleGroupTrading : undefined}
              onMoveStock={isMaster ? doMoveStock : undefined}
              onOpenOrder={openOrder}
              edit={groupEdit}
              onEdit={isMaster ? setGroupEdit : undefined}
              onManage={manageGroup}
              quantRule={usQuantRule.rule}
              onSaveGroup={doSaveGroupSettings}
              onPreviewRebalancing={doPreviewRebalancing}
              onRebalancingAction={doRebalancingAction}
            />}
          </InquireBalanceResult>
          {balanceReady && <SectionPanel id="section-portfolio" summary={t("portfolioSummary")}>
            {assetMetrics}
            {portfolioChart}
          </SectionPanel>}
        </>,
        orders: (
          <SectionPanel id="section-orders">
            <BrokerOrdersTable
              overseas
              pending={pending}
              filled={filledOrders.map(item => toOrder(item, false))}
              loading={kiCcnl.state === "pending" || kiNccs.state === "pending"}
              failed={kiCcnl.state === "rejected" || kiNccs.state === "rejected"}
              orderQuery={kiNccs.orderQuery?.accountKey === balanceKey ? kiNccs.orderQuery : undefined}
              onRefresh={refreshOrders}
            />
            {hasCapital && <FoldPanel label={tp("receipts")} note={tp("receiptCount", { count: usActivity.logs?.length ?? 0 })} open={receiptsOpen} onToggle={setReceiptsOpen}>
              <TradingActivityPanel country="US" capital={usCapital} activity={usActivity} mobile={mobile}
                onRefresh={() => { dispatch(reqGetUsTradingActivity(balanceKey)); reloadCapital(); }} />
            </FoldPanel>}
          </SectionPanel>
        ),
        settings: <>
          <PortfolioSettings
            key={balanceKey}
            country="US"
            capital={usCapital}
            capitalReady={capitalReady}
            quantRule={usQuantRule}
            isMaster={isMaster}
            onToggleGroup={doToggleGroupTrading}
            onCreateGroup={doCreateGroup}
            onCreateStockGroup={doCreateStockGroup}
            onSaveGroupBudget={doSaveGroupBudget}
            onSaveRule={doSaveQuantRule}
          />
          <SectionPanel id="section-account">
            <h2 className="mb-1 text-[.9375rem] font-bold">{tp("broker")}</h2>
            <TradingAccountManager
              compactDesktop
              country="US"
              balanceKey={balanceKey}
              onChanged={() => {
                handleRefresh();
                dispatch(reqFetchTradingStatus({ country: "US", key: balanceKey }));
              }}
            />
          </SectionPanel>
          {hasCapital && <>
            <FoldPanel id="section-stocks" label={tp("manage")} note={tp("manageNote")} open={managing} onToggle={setManaging}>
              <StockListTable key={balanceKey} compactDesktop requestedGroup={requestedGroup} onSelectGroup={setRequestedGroup} currency="USD" onPreviewRebalancing={doPreviewRebalancing} onRebalancingAction={doRebalancingAction}
                data={usCapital}
                kakaoTotal={kakaoTotal}
                doTokenPlusAll={doTokenPlusAll}
                doTokenPlusOne={doTokenPlusOne}
                doTokenMinusAll={doTokenMinusAll}
                doTokenMinusOne={doTokenMinusOne}
                doTokenResetAll={doTokenResetAll}
                doTokenResetOne={doTokenResetOne}
                session={session}
                onCreateGroup={doCreateGroup}
                onRenameGroup={doRenameGroup}
                onToggleGroupTrading={doToggleGroupTrading}
                onDeleteGroup={doDeleteGroup}
                onDistributeGroupBudget={doDistributeGroupBudget}
                onMoveStock={doMoveStock}
                onBulkMove={doBulkMove}
                onCopyLikes={doCopyLikes}
                onDeleteStock={doDeleteStock}
                onBulkRemove={doBulkRemove}
                onSaveGroupSettings={doSaveGroupSettings}
                likedList={usLikedList}
                countryTradingActive={tradingStatus.US === true}
                quantRule={usQuantRule.rule}
                metricsOverride={usLikeMetrics}
              />
            </FoldPanel>
            <FoldPanel label={tp("plans")} open={plansOpen} onToggle={setPlansOpen}>
              <div className="p-2" onClick={event => {
                const link = (event.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#trading-pool-"]');
                if (!link) return;
                event.preventDefault();
                manageGroup(decodeURIComponent(link.hash.slice("#trading-pool-".length)));
              }}>
                {funding}
                {plan}
              </div>
            </FoldPanel>
          </>}
        </>,
      }}
    />
  );
}
