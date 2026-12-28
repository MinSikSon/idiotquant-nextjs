"use client";

import { metricNumber, useBalanceCapitalResults, useBalanceLikeMetrics, useBalanceResources } from "./useBalanceResources";
import { useBalanceAutoRefresh } from "./useBalanceAutoRefresh";
import { postRebalancingPreview, requestRebalancingAction } from "@/lib/features/capital/capitalAPI";
import type { RebalancingPolicy, RebalancingAction } from "@/lib/features/capital/rebalancing";
import type { BalanceTabs } from "./balanceTabs";
import { useState, useCallback, useMemo } from "react";
import { useTranslations } from "next-intl";
import { useRoundedWon, useWonUnit } from "./money";
import validCorpCode from "@/public/data/validCorpCode.json";
import {
  ChevronRight, ArrowDownToLine, ArrowUpFromLine, ArrowLeftRight, Landmark,
} from "lucide-react";
import BrokerOrdersTable, { brokerOrderSide, type BrokerOrder } from "@/components/balance/brokerOrdersTable";
import TradingAccountManager from "@/components/balance/tradingAccountManager";
import { useSession } from "next-auth/react";
import { useBalanceAccount } from "@/components/balance/useBalanceAccount";
import { representativePortfolioUserId } from "@/lib/features/algorithmTrade/representativePortfolio";

import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import {
  reqGetInquireBalance, getKoreaInvestmentBalance,
  getKoreaInvestmentOrderCash, KoreaInvestmentOrderCash,
  reqPostOrderCash, getKoreaInvestmentInquireKrCcnl,
  getKoreaInvestmentInquireKrNccs, KoreaInvestmentInquireCcnl,
  KoreaInvestmentInquireNccs, reqGetInquireCcnl, reqGetInquireNccs
} from "@/lib/features/koreaInvestment/koreaInvestmentSlice";
import {
  reqFetchTradingStatus,
  reqSetTradingActive,
  selectTradingStatus,
} from "@/lib/features/algorithmTrade/algorithmTradeSlice";
import {
  selectKakaoMemberList,
  selectKakaoTotal, KakaoTotal
} from "@/lib/features/kakao/kakaoSlice";
import {
  KrUsCapitalType, QuantRule, reqGetKrCapital,
  reqPostKrCapitalTokenMinusAll, reqPostKrCapitalTokenMinusOne,
  reqPostKrCapitalTokenPlusAll, reqPostKrCapitalTokenPlusOne,
  selectKrCapital, selectKrCapitalTokenMinusAll,
  selectKrCapitalTokenMinusOne, selectKrCapitalTokenPlusAll,
  selectKrCapitalTokenPlusOne,
  reqPostKrCapitalTokenResetAll, reqPostKrCapitalTokenResetOne,
  selectKrCapitalTokenResetAll, selectKrCapitalTokenResetOne,
  reqPostKrCapitalGroupCreate, reqPostKrCapitalGroupUpdate,
  reqPostKrCapitalGroupDelete, reqPostKrCapitalStockGroup, reqPostKrCapitalStocksGroup, reqPostKrCapitalLikesCopy,
  reqPostKrCapitalStockRemove, reqPostKrCapitalStocksRemove,
  selectKrGroupOp,
  reqGetKrQuantRule, reqPostKrQuantRule, selectKrQuantRule,
  reqGetKrCapitalBudget, reqPostKrCapitalBudget, selectKrBudget,
  reqGetKrTradingActivity, selectKrActivity,
} from "@/lib/features/capital/capitalSlice";
import { selectLikedList } from "@/lib/features/stockLikes/stockLikesSlice";
import { createPausedGroup } from "@/lib/features/capital/stockList";
import { getInquirePrice } from "@/lib/features/koreaInvestment/koreaInvestmentAPI";

import { accruedPoints, buildPortfolioRows } from "@/lib/features/capital/portfolioRows";
import InquireBalanceResult from "@/components/inquireBalanceResult";
import AssetHistoryCard from "@/components/balance/assetHistoryCard";
import PortfolioStocks, { PortfolioKpis, type GroupEdit, type Kpi } from "@/components/balance/portfolioStocks";
import PortfolioSettings, { FoldPanel } from "@/components/balance/portfolioSettings";
import StockListTable, { type GroupSelection } from "@/components/balance/stockListTable";
import { postCapitalGroupDistributeBudget } from "@/lib/features/capital/capitalAPI";
import TradingFundingPanel from "@/components/balance/tradingFundingPanel";
import { tradingCash } from "@/lib/features/capital/fundingInsights";
import TradingOrderReviewBanner from "@/components/balance/tradingOrderReviewBanner";
import TradingCyclePanel from "@/components/balance/tradingCyclePanel";
import TradingFlowSummary from "@/components/balance/tradingFlowSummary";
import TradingActivityPanel from "@/components/balance/tradingActivityPanel";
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
  MetricChip, PnlIcon,
  formatTime,
} from "@/components/balance/shared";

const KR_NAMES = new Map(Object.entries(validCorpCode).map(([name, data]) => [data.stock_code, name]));

type ApiState = "init" | "req" | "pending" | "fulfilled" | "rejected";

interface KoreaInvestmentBalanceStockInfo {
  bfdy_buy_qty: string; bfdy_cprs_icdc: string; bfdy_sll_qty: string;
  evlu_amt: string; evlu_erng_rt: string; evlu_pfls_amt: string;
  evlu_pfls_rt: string; expd_dt: string; fltt_rt: string;
  grta_rt_name: string; hldg_qty: string; item_mgna_rt_name: string;
  loan_amt: string; loan_dt: string; ord_psbl_qty: string;
  pchs_amt: string; pchs_avg_pric: string; pdno: string;
  prdt_name: string; prpr: string; sbst_pric: string;
  stck_loan_unpr: string; stln_slng_chgs: string; thdt_buyqty: string;
  thdt_sll_qty: string; trad_dvsn_name: string;
}

interface KoreaInvestmentBalanceOutput2 {
  asst_icdc_amt: string; asst_icdc_erng_rt: string; bfdy_buy_amt: string;
  bfdy_sll_amt: string; bfdy_tlex_amt: string; bfdy_tot_asst_evlu_amt: string;
  cma_evlu_amt: string; d2_auto_rdpt_amt: string; dnca_tot_amt: string;
  evlu_amt_smtl_amt: string; evlu_pfls_smtl_amt: string;
  fncg_gld_auto_rdpt_yn: string; nass_amt: string; nxdy_auto_rdpt_amt: string;
  nxdy_excc_amt: string; pchs_amt_smtl_amt: string; prvs_rcdl_excc_amt: string;
  scts_evlu_amt: string; thdt_buy_amt: string; thdt_sll_amt: string;
  thdt_tlex_amt: string; tot_evlu_amt: string; tot_loan_amt: string;
  tot_stln_slng_chgs: string;
}

export interface KoreaInvestmentBalance {
  state: ApiState;
  ctx_area_fk100: string; ctx_area_nk100: string;
  msg1: string; msg_cd: string;
  output1: KoreaInvestmentBalanceStockInfo[];
  output2: KoreaInvestmentBalanceOutput2[];
  rt_cd: string;
}

export function BalanceKrView({ tabs, countryToggle, mobile }: { tabs: BalanceTabs; countryToggle: React.ReactNode; mobile: boolean }) {
  const t = useTranslations("balanceView");
  const tp = useTranslations("portfolio");
  const tb = useTranslations("balance");
  const won = useWonUnit();
  const { data: session, status } = useSession();
  const wonAmount = useRoundedWon();
  const dispatch = useAppDispatch();

  const kiBalance = useAppSelector(getKoreaInvestmentBalance) as unknown as KoreaInvestmentBalance;
  const krCapital = useAppSelector(selectKrCapital) as KrUsCapitalType;
  const krActivity = useAppSelector(selectKrActivity);
  const kakaoTotal = useAppSelector(selectKakaoTotal) as KakaoTotal;
  const kakaoMemberList = useAppSelector(selectKakaoMemberList);
  const orderCashState = useAppSelector(getKoreaInvestmentOrderCash) as KoreaInvestmentOrderCash;
  const krCcnl = useAppSelector(getKoreaInvestmentInquireKrCcnl) as KoreaInvestmentInquireCcnl;
  const krNccs = useAppSelector(getKoreaInvestmentInquireKrNccs) as KoreaInvestmentInquireNccs;
  const krCapitalPlusAll = useAppSelector(selectKrCapitalTokenPlusAll);
  const krCapitalPlusOne = useAppSelector(selectKrCapitalTokenPlusOne);
  const krCapitalMinusAll = useAppSelector(selectKrCapitalTokenMinusAll);
  const krCapitalMinusOne = useAppSelector(selectKrCapitalTokenMinusOne);
  const krCapitalResetAll = useAppSelector(selectKrCapitalTokenResetAll);
  const krCapitalResetOne = useAppSelector(selectKrCapitalTokenResetOne);
  const krGroupOp = useAppSelector(selectKrGroupOp);
  const krQuantRule = useAppSelector(selectKrQuantRule);
  const krBudget = useAppSelector(selectKrBudget);
  const likedListAll = useAppSelector(selectLikedList);
  const krLikedList = useMemo(() => (likedListAll ?? []).filter((l: any) => !l.is_us), [likedListAll]);
  const portfolioUserId = representativePortfolioUserId(session?.user);
  const isMaster = !!portfolioUserId;

  const tradingStatus = useAppSelector(selectTradingStatus);

  const [balanceKey, setBalanceKey, syncDefaultKey] = useBalanceAccount(session?.user?.id);
  const [groupEdit, setGroupEdit] = useState<GroupEdit | null>(null);
  const [managing, setManaging] = useState(false);
  const [receiptsOpen, setReceiptsOpen] = useState(false);
  const [plansOpen, setPlansOpen] = useState(false);
  const [requestedGroup, setRequestedGroup] = useState<GroupSelection>(null);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const { toasts, addToast, removeToast } = useToast();

  const likedTickers = useMemo(() => {
    const tickers = new Set<string>();
    const isCode = (ticker: string) => /^\d{6}$/.test(ticker);
    for (const item of krLikedList) {
      if (item?.ticker && isCode(String(item.ticker)) && (item.per == null || item.pbr == null)) tickers.add(String(item.ticker));
    }
    for (const stock of krCapital?.stock_list ?? []) {
      const condition = stock?.condition;
      if (stock?.group_id === "__likes__" && stock.symbol && isCode(String(stock.symbol)) && (condition?.per == null || condition?.pbr == null)) {
        tickers.add(String(stock.symbol));
      }
    }
    return tickers;
  }, [krLikedList, krCapital]);
  const readLikeMetrics = useCallback(async (ticker: string) => {
    const response = await getInquirePrice(ticker, balanceKey);
    const output = response?.output ?? {};
    return { per: metricNumber(output.per), pbr: metricNumber(output.pbr), eps: metricNumber(output.eps), bps: metricNumber(output.bps) };
  }, [balanceKey]);
  const krLikeMetrics = useBalanceLikeMetrics(likedTickers, readLikeMetrics);

  const fetchOrderHistory = useCallback((key: string) => {
    if (!key || key === "undefined") return;
    dispatch(reqGetInquireCcnl({ DV: "0", kakaoId: key }));
    dispatch(reqGetInquireNccs({ DV: "1", kakaoId: key }));
  }, [dispatch]);

  const handleOrderResult = useCallback((status: "success" | "error", message: string) => {
    addToast(status, message);
    if (status === "success") {
      dispatch(reqGetInquireBalance(balanceKey));
      fetchOrderHistory(balanceKey);
    }
  }, [balanceKey, dispatch, fetchOrderHistory, addToast]);

  const handleRefresh = useCallback(() => {
    if (!balanceKey || balanceKey === "undefined") return;
    dispatch(reqGetInquireBalance(balanceKey));
    fetchOrderHistory(balanceKey);
    dispatch(reqGetKrCapital(balanceKey));
    dispatch(reqGetKrTradingActivity(balanceKey));
  }, [balanceKey, dispatch, fetchOrderHistory]);

  const handleToggleTrading = useCallback(async () => {
    if (tradingStatus.state === "pending" || tradingStatus.KR === null) return;
    const next = !tradingStatus.KR;
    try {
      await dispatch(reqSetTradingActive({ country: "KR", isActive: next, key: balanceKey })).unwrap();
      addToast("success", t("krToggled", { state: next ? t("enabled") : t("disabled") }));
    } catch {
      addToast("error", t("toggleFailed"));
    }
  }, [tradingStatus, dispatch, addToast, balanceKey]);

  const loadAccount = useCallback((key: string) => {
    dispatch(reqGetKrQuantRule(key));
    dispatch(reqGetKrCapitalBudget(key));
    dispatch(reqGetInquireBalance(key));
    fetchOrderHistory(key);
    dispatch(reqGetKrCapital(key));
    dispatch(reqGetKrTradingActivity(key));
    dispatch(reqFetchTradingStatus({ country: "KR", key: key }));
  }, [dispatch, fetchOrderHistory]);
  useBalanceResources("KR", session, status, balanceKey, loadAccount, syncDefaultKey);

  const reloadCapital = useCallback(() => { dispatch(reqGetKrCapital(balanceKey)); }, [balanceKey, dispatch]);
  useBalanceCapitalResults(
    [krCapitalPlusAll?.state, krCapitalPlusOne?.state, krCapitalMinusAll?.state, krCapitalMinusOne?.state, krCapitalResetAll?.state, krCapitalResetOne?.state],
    krGroupOp, reloadCapital, addToast,
  );

  const refreshBalance = useCallback(async () => {
    if (balanceKey) {
      await Promise.all([
        dispatch(reqGetInquireBalance(balanceKey)),
        dispatch(reqGetKrCapital(balanceKey)),
      ]);
    }
  }, [balanceKey, dispatch]);
  useBalanceAutoRefresh(autoRefresh, refreshBalance);

  const doTokenPlusAll = useCallback((num: number) => dispatch(reqPostKrCapitalTokenPlusAll({ key: balanceKey, num })), [dispatch, balanceKey]);
  const doTokenPlusOne = useCallback((num: number, ticker: string) => { if (ticker) dispatch(reqPostKrCapitalTokenPlusOne({ key: balanceKey, num, ticker })); }, [dispatch, balanceKey]);
  const doTokenMinusAll = useCallback((num: number) => dispatch(reqPostKrCapitalTokenMinusAll({ key: balanceKey, num })), [dispatch, balanceKey]);
  const doTokenMinusOne = useCallback((num: number, ticker: string) => { if (ticker) dispatch(reqPostKrCapitalTokenMinusOne({ key: balanceKey, num, ticker })); }, [dispatch, balanceKey]);
  const doTokenResetAll = useCallback(() => dispatch(reqPostKrCapitalTokenResetAll({ key: balanceKey })), [dispatch, balanceKey]);
  const doTokenResetOne = useCallback((ticker: string) => { if (ticker) dispatch(reqPostKrCapitalTokenResetOne({ key: balanceKey, ticker })); }, [dispatch, balanceKey]);

  const doCreateGroup = useCallback((name: string, tickers?: string[]) => dispatch(reqPostKrCapitalGroupCreate({ key: balanceKey, name, tickers })).unwrap(), [dispatch, balanceKey]);
  const doRenameGroup = useCallback((groupId: string, name: string) => dispatch(reqPostKrCapitalGroupUpdate({ key: balanceKey, groupId, updates: { name } })), [dispatch, balanceKey]);
  const doToggleGroupTrading = useCallback((groupId: string, isActive: boolean) => dispatch(reqPostKrCapitalGroupUpdate({ key: balanceKey, groupId, updates: { is_trading_active: isActive } })), [dispatch, balanceKey]);
  const doDistributeGroupBudget = useCallback(async (groupId: string) => {
    await postCapitalGroupDistributeBudget("KR", balanceKey, groupId);
    dispatch(reqGetKrCapital(balanceKey));
    addToast("success", t("distributed"));
  }, [dispatch, balanceKey, addToast]);
  const doDeleteGroup = useCallback((groupId: string) => dispatch(reqPostKrCapitalGroupDelete({ key: balanceKey, groupId })), [dispatch, balanceKey]);
  const doMoveStock = useCallback((ticker: string, groupId: string | null) => dispatch(reqPostKrCapitalStockGroup({ key: balanceKey, ticker, groupId })).unwrap(), [dispatch, balanceKey]);
  const doBulkMove = useCallback((tickers: string[], groupId: string | null) => dispatch(reqPostKrCapitalStocksGroup({ key: balanceKey, tickers, groupId })).unwrap(), [dispatch, balanceKey]);
  const doCopyLikes = useCallback((tickers: string[], groupId: string | null) => dispatch(reqPostKrCapitalLikesCopy({ key: balanceKey, tickers, groupId })).unwrap(), [dispatch, balanceKey]);
  const doCreateStockGroup = (name: string, tickers: string[]) => createPausedGroup({
    create: () => doCreateGroup(name),
    pause: groupId => dispatch(reqPostKrCapitalGroupUpdate({ key: balanceKey, groupId, updates: { is_trading_active: false } })).unwrap(),
    fill: groupId => doCopyLikes(tickers, groupId),
  }, krCapital.groups ?? []);
  const doDeleteStock = useCallback((ticker: string) => dispatch(reqPostKrCapitalStockRemove({ key: balanceKey, ticker })), [dispatch, balanceKey]);
  const doBulkRemove = useCallback((tickers: string[]) => dispatch(reqPostKrCapitalStocksRemove({ key: balanceKey, tickers })).unwrap(), [dispatch, balanceKey]);
  const doRebalancingAction = useCallback((groupId: string, action: RebalancingAction, body?: Record<string, unknown>) => requestRebalancingAction("KR", balanceKey, groupId, action, body), [balanceKey]);
  const doPreviewRebalancing = useCallback((groupId: string, policy: RebalancingPolicy) => postRebalancingPreview("KR", balanceKey, groupId, policy), [balanceKey]);
  const doSaveGroupSettings = useCallback((groupId: string, settings: { quant_rule: QuantRule | null; budget_krw: number | null; side?: "buy" | "sell"; dca?: boolean; rebalancing?: RebalancingPolicy | null }) => dispatch(reqPostKrCapitalGroupUpdate({ key: balanceKey, groupId, updates: settings })).unwrap(), [dispatch, balanceKey]);
  const doSaveGroupBudget = (groupId: string, budget_krw: number | null) => dispatch(reqPostKrCapitalGroupUpdate({ key: balanceKey, groupId, updates: { budget_krw } })).unwrap();
  const doSaveQuantRule = async (rule: QuantRule) => {
    const result = await dispatch(reqPostKrQuantRule({ key: balanceKey, rule })).unwrap();
    if (result?.success === false) throw new Error(t("ruleSaveFailed"));
  };
  const manageGroup = (groupId: string) => {
    setRequestedGroup(groupId);
    setManaging(true);
    tabs.setTab("settings");
  };
  const doSaveBudget = async (monthly_budget_krw: number) => {
    const result = await dispatch(reqPostKrCapitalBudget({ key: balanceKey, monthly_budget_krw })).unwrap();
    if (result?.success === false) throw new Error(result.error);
    reloadCapital();
  };

  const summary = kiBalance.output2?.[0] || {};
  const totalEvalAmt = Number(summary.tot_evlu_amt || 0);
  const d2Deposit = Number(summary.dnca_tot_amt || 0);
  const totalPnl = Number(summary.evlu_pfls_smtl_amt || 0);
  const pchs = Number(summary.pchs_amt_smtl_amt || 1);
  const pnlRate = pchs > 0 ? (totalPnl / pchs) * 100 : Number(summary.asst_icdc_erng_rt || 0);
  const isPnlPositive = totalPnl >= 0;
  const isLoading = kiBalance.state === "pending";
  const isFirstLoad = !summary.tot_evlu_amt;
  const hasCapital = krCapital.state !== "rejected";

  const sctsEvluAmt = Number(summary.scts_evlu_amt || 0);
  const cmaEvluAmt = Number(summary.cma_evlu_amt || 0);
  const nassAmt = Number(summary.nass_amt || 0);
  const asstIcdcAmt = Number(summary.asst_icdc_amt || 0);
  const asstIcdcErngRt = Number(summary.asst_icdc_erng_rt || 0);
  const thdtBuyAmt = Number(summary.thdt_buy_amt || 0);
  const thdtSllAmt = Number(summary.thdt_sll_amt || 0);
  const totLoanAmt = Number(summary.tot_loan_amt || 0);
  const isDailyPositive = asstIcdcAmt >= 0;

  const currentKakaoUser = (() => {
    const list = Array.isArray(kakaoMemberList)
      ? kakaoMemberList
      : Array.isArray((kakaoMemberList as any)?.list)
      ? (kakaoMemberList as any).list
      : [];
    return list.find((u: any) => String(u.key) === String(balanceKey)) ?? null;
  })();

  const filledOrders = krCcnl.orderQuery?.accountKey === balanceKey ? krCcnl.output ?? [] : [];
  const pendingOrders = krNccs.orderQuery?.accountKey === balanceKey ? krNccs.output ?? [] : [];
  const funding = <TradingFundingPanel country="KR" capital={krCapital} cash={tradingCash("KR", kiBalance)} tradingActive={tradingStatus.KR} live={autoRefresh} />;
  const plan = <>
              <TradingFlowSummary
                country="KR"
                tradingActive={tradingStatus.KR}
                groups={krCapital.groups ?? []}
                stockList={krCapital.stock_list ?? []}
                quantRule={krQuantRule?.rule}
                budget={krBudget}
                className="mb-2 md:mb-5"
              />
              <TradingCyclePanel country="KR" tradingActive={tradingStatus.KR} capital={krCapital} activity={krActivity} budget={krBudget} />
  </>;
  const assetMetrics = !isFirstLoad && (
    <details className="group/metrics mt-2">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-xs font-bold text-neutral-500 dark:text-neutral-400 [&::-webkit-details-marker]:hidden">
        {t("assetDetail")}
        <ChevronRight size={14} aria-hidden="true" className="transition-transform group-open/metrics:rotate-90" />
      </summary>
      <div className="flex flex-wrap gap-2 pb-0.5">
        <MetricChip
          icon={<PnlIcon positive={isDailyPositive} size={13} />}
          label={t("kr.dailyChange")}
          value={`${isDailyPositive ? "▲ +" : "▼ "}${won(asstIcdcAmt)}`}
          valueClass={isDailyPositive ? "text-rose-500" : "text-emerald-600 dark:text-emerald-400"}
        />
        <MetricChip
          icon={<ArrowDownToLine size={13} />}
          label={t("kr.todayBuy")}
          value={won(thdtBuyAmt)}
          valueClass="text-rose-400 dark:text-rose-400"
        />
        <MetricChip
          icon={<ArrowUpFromLine size={13} />}
          label={t("kr.todaySell")}
          value={won(thdtSllAmt)}
          valueClass="text-neutral-900 dark:text-neutral-100"
        />
        <MetricChip
          icon={<ArrowLeftRight size={13} />}
          label={t("kr.todayNet")}
          value={`${(thdtBuyAmt - thdtSllAmt) >= 0 ? "+" : ""}${won(thdtBuyAmt - thdtSllAmt)}`}
          valueClass={(thdtBuyAmt - thdtSllAmt) >= 0 ? "text-rose-500" : "text-emerald-600 dark:text-emerald-400"}
        />
        {totLoanAmt > 0 && (
          <MetricChip
            icon={<Landmark size={13} />}
            label={t("kr.loan")}
            value={won(totLoanAmt)}
            valueClass="text-orange-500"
          />
        )}
        <p className="w-full text-xs text-[var(--service-muted)]">{t("kr.stockCma", { stock: won(sctsEvluAmt), cma: won(cmaEvluAmt) })} · {t("kr.netAssets", { amount: won(nassAmt) })} · {t("kr.cost", { amount: won(pchs) })}</p>
      </div>
    </details>
  );
  const portfolioChart = (
    <PortfolioChartSection
      output1={kiBalance.output1 || []}
      isUs={false}
      isLoading={isFirstLoad}
    />
  );

  const refreshOrders = () => fetchOrderHistory(balanceKey);
  const toOrder = (item: any, pending: boolean): BrokerOrder => ({
    id: item.odno, code: item.pdno, name: item.prdt_name,
    side: brokerOrderSide(item.sll_buy_dvsn_cd, item.ord_dvsn_name), sideLabel: item.ord_dvsn_name,
    time: !pending ? formatTime(item.ccld_time, tb("originalOrder")) : Number(item.tot_ccld_qty) > 0 ? t("partialFill") : t("orderWaiting"),
    orderPrice: Number(item.ord_unpr) > 0 ? Number(item.ord_unpr).toLocaleString("ko-KR") : "—",
    orderQuantity: item.ord_qty, fillQuantity: item.tot_ccld_qty,
    fillPrice: Number(item.ccld_unpr) > 0 ? Number(item.ccld_unpr).toLocaleString("ko-KR") : "—",
    remaining: String(item.ccld_nyqty || item.not_ccld_qty || "0"),
  });
  const balanceFailed = kiBalance.state === "rejected";
  const balanceReady = !balanceFailed && !isFirstLoad;
  const capitalReady = krCapital.state === "fulfilled" || (krCapital.state === "pending" && !!krCapital.groups);
  const pending = pendingOrders.map(item => toOrder(item, true));
  const rows = buildPortfolioRows({
    holdings: balanceReady ? kiBalance.output1 ?? [] : [],
    capital: capitalReady ? krCapital : { stock_list: [] },
    pending, tradingActive: tradingStatus.KR, isUs: false, exchangeRate: 0, totalAssetWon: totalEvalAmt,
    nameOf: ticker => KR_NAMES.get(ticker),
  });
  const kpiValue = (value: string) => balanceFailed ? "—" : isFirstLoad ? null : value;
  const monthlyBudget = krCapital.refill_plan?.account_monthly_krw ?? (krBudget.has_account ? krBudget.monthly_budget_krw : undefined);
  const kpis: Kpi[] = [
    { label: t("kr.totalEval"), value: kpiValue(won(totalEvalAmt)), note: tp("today", { amount: `${isDailyPositive ? "+" : ""}${won(asstIcdcAmt)}` }) },
    { label: tp("pnl"), value: kpiValue(`${isPnlPositive ? "+" : ""}${won(totalPnl)}`), note: `${pnlRate > 0 ? "+" : ""}${pnlRate.toFixed(2)}%`, tone: isPnlPositive ? "up" : "down" },
    { label: t("kr.deposit"), value: kpiValue(won(d2Deposit)) },
    { label: tp("budgetAccrued"), value: capitalReady ? wonAmount(accruedPoints(krCapital.stock_list ?? [])) : hasCapital ? null : "—", note: monthlyBudget == null ? undefined : tp("monthly", { amount: wonAmount(monthlyBudget) }) },
  ];

  return (
    <BalanceShell
      tabs={tabs}
      mobile={mobile}
      pendingCount={pending.length}
      toasts={toasts}
      onRemoveToast={removeToast}
      countryToggle={countryToggle}
      scrollLabel={isMaster ? t("scrollKrWith", { name: (Array.isArray(kakaoMemberList?.list)
        ? kakaoMemberList.list.find((item: { key: string | number; value?: { nickname?: string } }) => String(item.key) === balanceKey)?.value?.nickname
        : undefined) || balanceKey }) : t("scrollKr")}
      trading={{ active: tradingStatus.KR, pending: tradingStatus.state === "pending", onToggle: handleToggleTrading }}
      autoRefresh={autoRefresh}
      onToggleAutoRefresh={() => setAutoRefresh(v => !v)}
      isLoading={isLoading}
      onRefresh={handleRefresh}
      accountSelector={
        <AccountSelector
          country="KR"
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
          country="KR"
          account={balanceKey}
          adminView={isMaster && balanceKey !== String(session.user.id)}
        />
      )}
      panels={{
        stocks: <>
          <PortfolioKpis items={kpis} label={t("investStatus")} />
          <AssetHistoryCard key={balanceKey} country="KR" account={balanceKey} total={balanceReady ? totalEvalAmt : null} mobile={mobile} members={Array.isArray(kakaoMemberList?.list) ? kakaoMemberList.list : undefined} />
          {!hasCapital && <TradingLoadError onRetry={reloadCapital} />}
          <InquireBalanceResult
            balanceKey={balanceKey}
            kiBalance={kiBalance as any}
            isUs={false}
            reqPostOrderCash={reqPostOrderCash}
            kiOrderCash={orderCashState}
            onOrderResult={handleOrderResult}
          >
            {openOrder => <PortfolioStocks
              key={balanceKey}
              country="KR"
              capital={krCapital}
              capitalReady={capitalReady}
              balanceReady={balanceReady}
              rows={rows}
              exchangeRate={0}
              tradingActive={tradingStatus.KR}
              autoRefresh={autoRefresh}
              onToggleAutoRefresh={() => setAutoRefresh(v => !v)}
              onToggleGroup={isMaster ? doToggleGroupTrading : undefined}
              onMoveStock={isMaster ? doMoveStock : undefined}
              onOpenOrder={openOrder}
              edit={groupEdit}
              onEdit={isMaster ? setGroupEdit : undefined}
              onManage={manageGroup}
              quantRule={krQuantRule.rule}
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
              key={balanceKey}
              pending={pending}
              filled={filledOrders.map(item => toOrder(item, false))}
              loading={krCcnl.state === "pending" || krNccs.state === "pending"}
              failed={krCcnl.state === "rejected" || krNccs.state === "rejected"}
              orderQuery={krNccs.orderQuery?.accountKey === balanceKey ? krNccs.orderQuery : undefined}
              onRefresh={refreshOrders}
            />
            {hasCapital && <FoldPanel label={tp("receipts")} note={tp("receiptCount", { count: krActivity.logs?.length ?? 0 })} open={receiptsOpen} onToggle={setReceiptsOpen}>
              <TradingActivityPanel country="KR" capital={krCapital} activity={krActivity} mobile={mobile}
                onRefresh={() => { dispatch(reqGetKrTradingActivity(balanceKey)); reloadCapital(); }} />
            </FoldPanel>}
          </SectionPanel>
        ),
        settings: <>
          <PortfolioSettings
            key={balanceKey}
            country="KR"
            capital={krCapital}
            capitalReady={capitalReady}
            quantRule={krQuantRule}
            budget={krBudget}
            onSaveBudget={doSaveBudget}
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
              country="KR"
              balanceKey={balanceKey}
              onChanged={() => {
                handleRefresh();
                dispatch(reqFetchTradingStatus({ country: "KR", key: balanceKey }));
              }}
            />
          </SectionPanel>
          {hasCapital && <>
            <FoldPanel id="section-stocks" label={tp("manage")} note={tp("manageNote")} open={managing} onToggle={setManaging}>
              <StockListTable key={balanceKey} compactDesktop requestedGroup={requestedGroup} onSelectGroup={setRequestedGroup} currency="KRW" onPreviewRebalancing={doPreviewRebalancing} onRebalancingAction={doRebalancingAction}
                data={krCapital}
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
                likedList={krLikedList}
                countryTradingActive={tradingStatus.KR === true}
                quantRule={krQuantRule.rule}
                metricsOverride={krLikeMetrics}
                monthlyPerStock={krBudget?.monthly_per_stock}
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
