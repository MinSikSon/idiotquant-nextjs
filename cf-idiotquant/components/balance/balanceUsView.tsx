"use client";

import { metricNumber, useBalanceCapitalResults, useBalanceLikeMetrics, useBalanceResources } from "./useBalanceResources";
import { useBalanceAutoRefresh } from "./useBalanceAutoRefresh";
import { postRebalancingPreview, requestRebalancingAction } from "@/lib/features/capital/capitalAPI";
import type { RebalancingPolicy, RebalancingAction } from "@/lib/features/capital/rebalancing";
import type { BalanceTabs } from "./balanceTabs";
import { useState, useCallback, useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/i18n/locales";
import {
  Globe, ChevronRight, DollarSign, Building2,
  Wallet, TrendingUp, BarChart3, RefreshCw,
  AlertCircle,
  PieChart, ClipboardList, TrendingDown, Power, Bot, KeyRound,
  ArrowDownToLine, ArrowUpFromLine, ArrowLeftRight, Landmark, Banknote, Layers, Coins,
} from "lucide-react";
import BrokerOrdersTable, { brokerOrderSide } from "@/components/balance/brokerOrdersTable";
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
import { getQuotationsPriceDetail } from "@/lib/features/koreaInvestmentUsMarket/koreaInvestmentUsMarketAPI";

import InquireBalanceResult from "@/components/inquireBalanceResult";
import QuantRuleEditor from "@/components/balance/quantRuleEditor";
import TradingFundingPanel from "@/components/balance/tradingFundingPanel";
import { tradingCash } from "@/lib/features/capital/fundingInsights";
import TradingDesktopNav from "@/components/balance/tradingDesktopNav";
import TradingMobileWorkspace from "@/components/balance/tradingMobileWorkspace";
import TradingOrderReviewBanner from "@/components/balance/tradingOrderReviewBanner";
import TradingProgressHeader from "@/components/balance/tradingProgressHeader";
import TradingCyclePanel from "@/components/balance/tradingCyclePanel";
import TradingFlowSummary from "@/components/balance/tradingFlowSummary";
import TradingActivityPanel from "@/components/balance/tradingActivityPanel";
import StockListTable from "@/components/balance/stockListTable";
import { postCapitalGroupDistributeBudget } from "@/lib/features/capital/capitalAPI";
import dynamic from "next/dynamic";
import { ChartSectionSkeleton } from "@/components/balance/shared";
// recharts(무거움)를 초기 번들에서 제외 — 차트 섹션 표시 시점에 로드
const PortfolioChartSection = dynamic(
  () => import("@/components/balance/portfolioChart").then(m => ({ default: m.PortfolioChartSection })),
  { ssr: false, loading: () => <ChartSectionSkeleton /> }
);
import { type NavSection } from "@/components/balance/sectionNav";
import { MobileOrderList } from "./mobileOrderList";
import { BalanceShell } from "@/components/balance/balanceShell";
import {
  useToast,
  SectionHeader, SectionPanel, EmptyRow, AccountSelector,
  UsdKpiCard, MetricChip, TableHeader, OrderTabAction, OrderSectionIcon,
  PnlIcon, pnlValueColor,
  fmtUsd, fmtKrw, formatTime,
} from "@/components/balance/shared";
import { cn } from "@/lib/utils";

// =========================================================================
// 해외 주문 행
// =========================================================================
function OverseasOrderRow({ item, isNccs }: { item: any; isNccs: boolean }) {
  const t = useTranslations("balanceView");
  const tb = useTranslations("balance");
  const isBuy = item.sll_buy_dvsn_cd_name?.includes("매수") || // i18n-ignore 증권사가 주는 한글 값
    item.sll_buy_dvsn_cd === "02";
  const hasPartialFill = Number(item.ft_ccld_qty || 0) > 0;

  return (
    <tr className="hover:bg-surface-muted-hover dark:hover:bg-surface-dark-card/40 transition-colors group">
      <td className="py-3.5 px-4">
        <span className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
          {formatTime(item.ord_tmd, tb("originalOrder"))}
        </span>
        <span className="text-xs tabular-nums text-neutral-400 block mt-0.5">No. {item.odno}</span>
      </td>
      <td className="py-3.5 px-4">
        <span className={cn(
          "px-2.5 py-1 rounded-full text-xs font-semibold uppercase tracking-wide",
          isBuy ? "bg-red-50 text-red-500 dark:bg-red-950/40" : "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400"
        )}>
          {item.sll_buy_dvsn_cd_name || (isBuy ? t("buy") : t("sell"))}
        </span>
      </td>
      <td className="py-3.5 px-4">
        <span className="font-bold text-neutral-900 dark:text-white text-xs block">{item.prdt_name}</span>
        <span className="text-xs tabular-nums text-neutral-400 uppercase">{item.tr_mket_name || item.tr_crcy_cd}</span>
      </td>
      <td className="py-3.5 px-4 text-right tabular-nums">
        <span className="block text-xs font-bold text-neutral-700 dark:text-neutral-300">{item.ft_ord_qty || "-"}</span>
        <span className="text-xs text-neutral-400">{t("us.ordered")}</span>
      </td>
      <td className="py-3.5 px-4 text-right tabular-nums">
        {hasPartialFill ? (
          <>
            <span className="block text-xs font-semibold text-neutral-900 dark:text-white">{item.ft_ccld_qty}</span>
            <span className="text-xs font-bold text-emerald-500">{t("us.filled")}</span>
          </>
        ) : (
          <span className="text-xs text-neutral-400">-</span>
        )}
      </td>
      <td className="py-3.5 px-4 text-right tabular-nums">
        <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block">
          {Number(item.ft_ord_unpr3 || 0) > 0 ? fmtUsd(item.ft_ord_unpr3) : "-"}
        </span>
        {hasPartialFill && (
          <span className="text-xs text-neutral-400">{t("us.fillPriceSuffix", { price: fmtUsd(item.ft_ccld_unpr3) })}</span>
        )}
      </td>
      <td className="py-3.5 px-4 text-right tabular-nums">
        {hasPartialFill && Number(item.ft_ccld_amt3 || 0) > 0
          ? <span className="text-xs font-semibold text-neutral-900 dark:text-white">{fmtUsd(item.ft_ccld_amt3)}</span>
          : <span className="text-xs text-neutral-400">-</span>
        }
      </td>
      <td className="py-3.5 px-4 text-center">
        <span className={cn(
          "inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold tracking-wide",
          item.prcs_stat_name?.includes("체결") || item.prcs_stat_name?.includes("완료") // i18n-ignore 증권사가 주는 한글 값

            ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/30 dark:text-emerald-400"
            : isNccs
            ? "bg-amber-50 text-amber-600 dark:bg-amber-950/30 dark:text-amber-400"
            : "bg-surface-canvas text-neutral-500 dark:bg-surface-dark-card"
        )}>
          {item.prcs_stat_name || (isNccs ? t("orderWaitShort") : "-")}
        </span>
      </td>
      <td className="py-3.5 px-4 text-right tabular-nums">
        <span className={cn(
          "text-xs font-semibold px-2 py-0.5 rounded-full",
          Number(item.nccs_qty || 0) > 0
            ? "bg-amber-50 text-amber-600 dark:bg-amber-950/30"
            : "text-neutral-400"
        )}>
          {t("qtyShares", { qty: item.nccs_qty || 0 })}
        </span>
      </td>
    </tr>
  );
}

// =========================================================================
// 메인 컴포넌트
// =========================================================================
export function BalanceUsView({ tabs, countryToggle, compactDesktop = false, mobile = false }: { tabs: BalanceTabs; countryToggle?: React.ReactNode; compactDesktop?: boolean; mobile?: boolean }) {
  const t = useTranslations("balanceView");
  const tb = useTranslations("balance");
  const locale = useLocale() as Locale;
  const { data: session, status } = useSession();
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

  // US 좋아요 종목은 stock_data_daily(KR 전용)에 없어 지표가 비어온다.
  // KIS overseas price-detail 로 per/pbr/eps/bps 를 보강한다.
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

  const { mobileTab, setMobileTab, tradingView, setTradingView, viewerTab, setViewerTab } = tabs;
  const [requestedGroup, setRequestedGroup] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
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
      setLastUpdated(new Date());
      // 매매 성공 시 잔고·체결·미체결 1회만 재조회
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
  const markUpdated = useCallback(() => setLastUpdated(new Date()), []);
  useBalanceCapitalResults(
    [usCapitalPlusAll?.state, usCapitalPlusOne?.state, usCapitalMinusAll?.state, usCapitalMinusOne?.state, usCapitalResetAll?.state, usCapitalResetOne?.state],
    usGroupOp, kiBalance.state, reloadCapital, addToast, markUpdated,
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

  // StockListTable(memo)에 전달되는 핸들러 — useCallback으로 참조 고정해 잔고 자동새로고침 등에서 테이블 재렌더 방지
  const doTokenPlusAll = useCallback((num: number) => dispatch(reqPostUsCapitalTokenPlusAll({ key: balanceKey, num })), [dispatch, balanceKey]);
  const doTokenPlusOne = useCallback((num: number, ticker: string) => { if (ticker) dispatch(reqPostUsCapitalTokenPlusOne({ key: balanceKey, num, ticker })); }, [dispatch, balanceKey]);
  const doTokenMinusAll = useCallback((num: number) => dispatch(reqPostUsCapitalTokenMinusAll({ key: balanceKey, num })), [dispatch, balanceKey]);
  const doTokenMinusOne = useCallback((num: number, ticker: string) => { if (ticker) dispatch(reqPostUsCapitalTokenMinusOne({ key: balanceKey, num, ticker })); }, [dispatch, balanceKey]);
  const doTokenResetAll = useCallback(() => dispatch(reqPostUsCapitalTokenResetAll({ key: balanceKey })), [dispatch, balanceKey]);
  const doTokenResetOne = useCallback((ticker: string) => { if (ticker) dispatch(reqPostUsCapitalTokenResetOne({ key: balanceKey, ticker })); }, [dispatch, balanceKey]);

  // 그룹 관리 핸들러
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
  const doDeleteStock = useCallback((ticker: string) => dispatch(reqPostUsCapitalStockRemove({ key: balanceKey, ticker })), [dispatch, balanceKey]);
  const doBulkRemove = useCallback((tickers: string[]) => dispatch(reqPostUsCapitalStocksRemove({ key: balanceKey, tickers })).unwrap(), [dispatch, balanceKey]);
  const doRebalancingAction = useCallback((groupId: string, action: RebalancingAction, body?: Record<string, unknown>) => requestRebalancingAction("US", balanceKey, groupId, action, body), [balanceKey]);
  const doPreviewRebalancing = useCallback((groupId: string, policy: RebalancingPolicy) => postRebalancingPreview("US", balanceKey, groupId, policy), [balanceKey]);
  const doSaveGroupSettings = useCallback((groupId: string, settings: { quant_rule: QuantRule | null; budget_krw: number | null; side?: "buy" | "sell"; dca?: boolean; rebalancing?: RebalancingPolicy | null }) => dispatch(reqPostUsCapitalGroupUpdate({ key: balanceKey, groupId, updates: settings })).unwrap(), [dispatch, balanceKey]);
  const doSaveQuantRule = async (rule: QuantRule) => {
    const result = await dispatch(reqPostUsQuantRule({ key: balanceKey, rule }));
    if (reqPostUsQuantRule.fulfilled.match(result) && result.payload?.success !== false) {
      addToast("success", t("ruleSaved"));
    } else {
      addToast("error", t("ruleSaveFailed"));
    }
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
  // 재조회(30초 자동새로고침·수동 새로고침) 중에도 직전 데이터는 슬라이스에 그대로 남아 있다.
  // 그런데 isLoading 만 보고 스켈레톤으로 되돌리면, 가진 데이터를 버리고 화면을 처음부터 다시
  // 그리는 꼴이라 매번 페이지가 새로고침되는 것처럼 보인다. 표시할 게 아무것도 없는 첫 로딩에만
  // 스켈레톤을 쓰고, 재조회는 헤더 새로고침 버튼의 스피너로만 알린다.
  // pending 을 함께 보면 요청 전(state="init") 이 빠져나가, 빈 응답으로 계산한 "$0.00"이
  // 잠깐 진짜 잔고인 척 찍혔다가 스켈레톤 → 실제값으로 두 번 뒤집힌다. 기준은 오직
  // "보여줄 데이터가 아직 없는가" 하나여야 한다. 응답이 오면 tot_asst_amt 는 "0" 이라도
  // 문자열이라 truthy 다 — 잔고가 정말 0인 계좌도 스켈레톤에 갇히지 않는다.
  const isFirstLoad = !out3?.tot_asst_amt;
  // "init"(요청 전)을 빼면 진입 1초쯤 뒤 자동매매 탭이 뒤늦게 끼어들면서 탭 바가 밀린다.
  // 조회에 실패했을 때만 감춘다 — 그 전까지는 자리를 지켜 탭 바가 흔들리지 않게.
  const hasCapital = usCapital.state !== "rejected";

  // 추가 지표
  const pchsAmtKrw = Number(out3?.pchs_amt_smtl_amt || 0);
  const pchsAmtUsd = exRate > 0 ? pchsAmtKrw / exRate : 0;
  const wdrwPsblKrw = Number(out3?.wdrw_psbl_tot_amt || 0);
  const wdrwPsblUsd = exRate > 0 ? wdrwPsblKrw / exRate : 0;
  const frcr_buy_smtl = Number(out2?.frcr_buy_amt_smtl || 0);
  const frcr_sll_smtl = Number(out2?.frcr_sll_amt_smtl || 0);
  const nxdyFrcrDrwg = Number(out2?.nxdy_frcr_drwg_psbl_amt || 0);
  const totLoanAmtUs = Number(out3?.tot_loan_amt || 0);
  const cmaEvluAmtUs = Number(out3?.cma_evlu_amt || 0);

  // 포지션
  const positions = kiBalance.output1 || [];
  const stockWeight = totalAssetKrw > 0 ? (stockEvalKrw / totalAssetKrw) * 100 : 0;

  const balanceFailed = kiBalance.state === "rejected";
  const balanceForbidden = kiBalance.failure === "forbidden";

  // 섹션 네비게이션 — 8개를 4개로 묶는다(국내 화면과 같은 기준). "내 돈이 지금 어떤가"(자산)와
  // "기계가 뭘 하고 있나"(자동매매)를 가른다. 각 항목은 묶음의 첫 패널로 스크롤한다.
  const filledOrders = kiCcnl.orderQuery?.accountKey === balanceKey ? kiCcnl.output ?? [] : [];
  const pendingOrders = kiNccs.orderQuery?.accountKey === balanceKey ? kiNccs.output ?? [] : [];
  const activeOrderQuery = viewerTab === "ccnl" ? kiCcnl : kiNccs;
  const navSections: NavSection[] = [
    { id: "section-kpi", label: t("nav.assets"), icon: <Wallet size={14} /> },
    ...(hasCapital ? [{ id: "section-stocks", label: t("nav.trading"), icon: <Bot size={14} /> }] : []),
    { id: "section-orders", label: compactDesktop ? t("nav.orders") : t("nav.overseasOrders"), icon: <ClipboardList size={14} /> },
    { id: "section-account", label: t("nav.account"), icon: <KeyRound size={14} /> },
  ];

  const tradingStatusHeader = <TradingProgressHeader compact={compactDesktop} country="US" capital={usCapital} tradingActive={tradingStatus.US} />;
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
  const conditions = <>
              <QuantRuleEditor
                data={usQuantRule}
                isMaster={isMaster}
                onSave={doSaveQuantRule}
              />
  </>;
  const activity = (view?: "receipts" | "targets") => (
    <TradingActivityPanel
      country="US"
      capital={usCapital}
      activity={usActivity}
      onRefresh={() => { dispatch(reqGetUsTradingActivity(balanceKey)); dispatch(reqGetUsCapital(balanceKey)); }}
      key={view}
      view={view}
      mobile={mobile}
      onViewOrders={() => { setViewerTab("ccnl"); setMobileTab("section-orders"); }}
    />
  );

  const assetMetrics = !isFirstLoad && (
    <details className="group/metrics mt-2">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-xs font-bold text-neutral-500 dark:text-neutral-400 [&::-webkit-details-marker]:hidden">
        {compactDesktop ? t("assetDetail") : t("extraMetrics")}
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

  return (
    <BalanceShell
      compactDesktop={compactDesktop}
      toasts={toasts}
      onRemoveToast={removeToast}
      lastUpdated={lastUpdated}
      countryToggle={countryToggle}
      scrollLabel={isMaster ? t("scrollUsWith", { name: (Array.isArray(kakaoMemberList?.list)
        ? kakaoMemberList.list.find((item: { key: string | number; value?: { nickname?: string } }) => String(item.key) === balanceKey)?.value?.nickname
        : undefined) || balanceKey }) : t("scrollUs")}
      autoRefresh={autoRefresh}
      onToggleAutoRefresh={() => setAutoRefresh(v => !v)}
      isLoading={isLoading}
      onRefresh={handleRefresh}
      accountSelector={
        <AccountSelector
          country="US"
          balanceKey={balanceKey}
          setBalanceKey={key => {
            setBalanceKey(key);
            setRequestedGroup(null);
            setTradingView("stocks");
          }}
          kakaoMemberList={kakaoMemberList}
          isMaster={isMaster}
          userId={portfolioUserId}
          mobile={mobile}
          compactDesktop={compactDesktop}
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
      navSections={navSections}
      mobileTab={mobileTab}
      onMobileTabChange={setMobileTab}
      breadcrumb={
        <span className="flex items-center gap-1.5 text-xs font-semibold text-neutral-400 flex-wrap">
          <span className="flex items-center gap-1">
            <Globe size={12} />
            {t("overseas")}
          </span>
          <ChevronRight size={11} className="text-neutral-300 dark:text-neutral-600" />
          <span className="flex items-center gap-1 text-neutral-900 dark:text-neutral-100 bg-neutral-100 dark:bg-neutral-800/20 px-2 py-0.5 rounded-md">
            <Building2 size={11} />{t("usTag")}
          </span>
        </span>
      }
      title={t("usPortfolio")}
      headerExtra={
        <>
          {/* 상태를 모를 때(null) 버튼을 아예 빼면, 조회가 끝나는 몇 초 뒤 헤더에 버튼이
              불쑥 끼어들며 레이아웃이 밀린다. 자리는 처음부터 지키고 비활성으로만 둔다. */}
          <button
            onClick={handleToggleTrading}
            disabled={tradingStatus.state === "pending" || tradingStatus.US === null}
            title={tradingStatus.US === null ? t("tradingChecking") : tradingStatus.US ? t("tradingDisable") : t("tradingEnable")}
            className={cn(
              "flex min-h-11 shrink-0 items-center gap-1 px-2 py-2 md:gap-1.5 md:px-3 rounded-[var(--radius-control)] text-sm font-semibold border transition-colors",
              tradingStatus.US
                ? "bg-neutral-100 dark:bg-neutral-800/30 text-neutral-900 dark:text-neutral-100 border-neutral-300 dark:border-neutral-600/40"
                : "bg-surface-card dark:bg-surface-dark-card text-neutral-400 border-neutral-200 dark:border-border-subtle-dark hover:border-neutral-400",
              (tradingStatus.state === "pending" || tradingStatus.US === null) && "opacity-60 cursor-not-allowed"
            )}
          >
            <Power size={13} className={tradingStatus.US ? "text-neutral-900 dark:text-neutral-100" : ""} />
            {tradingStatus.US === null ? t("tradingLabel") : tradingStatus.US ? t("tradingOn") : t("tradingOff")}
          </button>
          {exRate > 0 && (
            <div className="flex shrink-0 items-center gap-2 py-1 sm:bg-white sm:dark:bg-surface-dark-card sm:px-3 sm:py-2 sm:rounded-xl sm:border sm:border-neutral-200 sm:dark:border-border-subtle-dark">
              <span className="text-xs font-semibold text-neutral-400 uppercase tracking-wider flex items-center gap-1.5"><ArrowLeftRight size={12} aria-hidden="true" />{t("fxRate")}</span>
              <span className="text-sm tabular-nums font-semibold text-neutral-900 dark:text-neutral-100">
                {t("rateWon", { rate: exRate.toLocaleString() })}
              </span>
            </div>
          )}
        </>
      }
      sections={[
        {
          id: "section-kpi",
          node: balanceFailed ? (
            <SectionPanel id="section-kpi">
              <div className="flex flex-wrap items-center gap-3 p-3">
                <div role="status" className="flex flex-1 items-start gap-2">
                  <AlertCircle size={16} className="mt-0.5 shrink-0 text-red-500" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold">{t(balanceForbidden ? "us.deniedTitle" : "us.balanceLoadFailed")}</p>
                    {balanceForbidden && <p className="text-xs text-neutral-500">{t("us.deniedBody")}</p>}
                  </div>
                </div>
                <button type="button" onClick={() => dispatch(reqGetOverseasStockTradingInquirePresentBalance(balanceKey))}
                  className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-xs font-semibold">
                  <RefreshCw size={13} aria-hidden="true" /> {t("retry")}
                </button>
              </div>
            </SectionPanel>
          ) : (
            <div data-asset-summary>
              <section id="section-kpi" className="grid grid-cols-2 lg:grid-cols-4 gap-1.5 md:gap-3 animate-in fade-in slide-in-from-bottom-2 duration-400">
                <UsdKpiCard
                  label={t("us.totalUsd")}
                  mainValue={isFirstLoad ? null : fmtUsd(totalAssetUsd)}
                  mainColor="text-neutral-900 dark:text-neutral-100"
                  subLabel={t("us.krwEval")}
                  subValue={isFirstLoad ? null : fmtKrw(totalAssetKrw, locale)}
                  icon={<BarChart3 size={15} />}
                  loading={isFirstLoad}
                />
                <UsdKpiCard
                  label={t("us.fxDeposit")}
                  mainValue={isFirstLoad ? null : fmtUsd(depositUsd)}
                  subLabel={t("us.nextDayWithdraw")}
                  subValue={isFirstLoad ? null : fmtUsd(nxdyFrcrDrwg)}
                  icon={<Wallet size={15} />}
                  loading={isFirstLoad}
                />
                <UsdKpiCard
                  label={t("us.stockTotal")}
                  mainValue={isFirstLoad ? null : fmtUsd(stockEvalUsd)}
                  subLabel={t("us.krwConverted")}
                  subValue={isFirstLoad ? null : fmtKrw(stockEvalKrw, locale)}
                  icon={<TrendingUp size={15} />}
                  loading={isFirstLoad}
                />
                <UsdKpiCard
                  label={t("us.totalReturn")}
                  mainValue={isFirstLoad ? null : `${isPnlPositive ? "▲ +" : "▼ "}${totalPnlRate.toFixed(2)}%`}
                  mainColor={pnlValueColor(isPnlPositive)}
                  subLabel={t("us.pnlSum")}
                  subValue={isFirstLoad ? null : fmtKrw(totalPnlKrw, locale)}
                  subColor={pnlValueColor(isPnlPositive)}
                  icon={<PnlIcon positive={isPnlPositive} />}
                  loading={isFirstLoad}
                />
              </section>

              {!mobile && assetMetrics}
            </div>
          ),
        },
        {
          id: "section-portfolio",
          tab: "section-kpi",
          node: !balanceFailed && !mobile && (
            <SectionPanel id="section-portfolio" summary={t("portfolioSummary")}>
              {portfolioChart}
            </SectionPanel>
          ),
        },
        {
          id: "section-balance",
          tab: "section-kpi",
          node: !balanceFailed && (
            <SectionPanel id="section-balance">
              <InquireBalanceResult
                mobileAssetDetails={mobile ? <>{assetMetrics}{portfolioChart}</> : undefined}
                compactDesktop={compactDesktop}
                balanceKey={balanceKey}
                kiBalance={kiBalance}
                reqGetInquireBalance={reqGetOverseasStockTradingInquirePresentBalance}
                reqGetInquireCcnl={reqGetOverseasStockTradingInquireCcnl}
                reqGetInquireNccs={reqGetOverseasStockTradingInquireNccs}
                reqGetUsCapital={reqGetUsCapital}
                kiOrderCash={kiUsOrder}
                reqPostOrderCash={reqPostOrderUs}
                kakaoTotal={kakaoTotal}
                kakaoMemberList={kakaoMemberList}
                capital={usCapital}
                countryTradingActive={tradingStatus.US}
                onOrderResult={handleOrderResult}
              />
            </SectionPanel>
          ),
        },
        {
          id: "section-stocks",
          node: hasCapital ? (
            <SectionPanel id="section-stocks" className="rounded-none border-x-0 px-0 sm:px-0 md:px-0">
              {compactDesktop ? (
                <TradingDesktopNav view={tradingView} onChange={setTradingView} status={tradingStatusHeader} />
              ) : tradingStatusHeader}
              <TradingMobileWorkspace
                desktop={compactDesktop}
                showStocks={tradingView === "stocks"}
                overview={<>{funding}{plan}</>}
              >
              <StockListTable key={balanceKey} compactDesktop={compactDesktop} requestedGroup={requestedGroup} onSelectGroup={setRequestedGroup} currency="USD" onPreviewRebalancing={doPreviewRebalancing} onRebalancingAction={doRebalancingAction}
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
              </TradingMobileWorkspace>
              {compactDesktop && <>
                <div hidden={tradingView !== "funding"} className="p-2">{funding}</div>
                <div hidden={tradingView !== "plan"} className="p-2" onClick={event => {
                  const link = (event.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#trading-pool-"]');
                  if (!link) return;
                  event.preventDefault();
                  setRequestedGroup(decodeURIComponent(link.hash.slice("#trading-pool-".length)));
                  setTradingView("stocks");
                }}>{plan}</div>
                <div hidden={tradingView !== "conditions"} className="p-2">{conditions}</div>
                {(tradingView === "receipts" || tradingView === "targets") && activity(tradingView)}
              </>}
            </SectionPanel>
          ) : null,
        },
        {
          id: "section-conditions",
          tab: "section-stocks",
          node: hasCapital && !compactDesktop ? (
            <SectionPanel id="section-conditions" summary={t("conditionsSummary")} hasError={usQuantRule.state === "rejected" || usQuantRule.saveState === "rejected"}>
              {conditions}
            </SectionPanel>
          ) : null,
        },
        {
          id: "section-activity",
          tab: "section-stocks",
          node: hasCapital && !compactDesktop ? (
            <SectionPanel id="section-activity" summary={t("activitySummary")} hasError={usActivity.state === "rejected"}>
              {activity()}
            </SectionPanel>
          ) : null,
        },
        {
          id: "section-orders",
          node: (
            <SectionPanel id="section-orders">
              {compactDesktop ? <BrokerOrdersTable
                overseas
                view={viewerTab}
                onChange={setViewerTab}
                filledCount={filledOrders.length}
                pendingCount={pendingOrders.length}
                loading={kiCcnl.state === "pending" || kiNccs.state === "pending"}
                failed={activeOrderQuery.state === "rejected"}
                orderQuery={activeOrderQuery.orderQuery?.accountKey === balanceKey ? activeOrderQuery.orderQuery : undefined}
                onRefresh={() => {
                  dispatch(reqGetOverseasStockTradingInquireCcnl(balanceKey));
                  dispatch(reqGetOverseasStockTradingInquireNccs(balanceKey));
                }}
                onViewReceipts={hasCapital ? () => {
                  setTradingView("receipts");
                  setMobileTab("section-stocks");
                } : undefined}
                orders={(viewerTab === "ccnl" ? filledOrders : pendingOrders).map(item => {
                  return {
                    id: item.odno, code: item.pdno, name: item.prdt_name,
                    side: brokerOrderSide(item.sll_buy_dvsn_cd, item.sll_buy_dvsn_cd_name), sideLabel: item.sll_buy_dvsn_cd_name,
                    time: formatTime(item.ord_tmd, tb("originalOrder")), market: item.tr_mket_name || item.tr_crcy_cd,
                    orderPrice: Number(item.ft_ord_unpr3) > 0 ? fmtUsd(item.ft_ord_unpr3) : "—",
                    orderQuantity: item.ft_ord_qty, fillQuantity: item.ft_ccld_qty,
                    fillPrice: Number(item.ft_ccld_unpr3) > 0 ? fmtUsd(item.ft_ccld_unpr3) : "—",
                    fillAmount: Number(item.ft_ccld_amt3) > 0 ? fmtUsd(item.ft_ccld_amt3) : "—",
                    remaining: item.nccs_qty || "0",
                    status: item.prcs_stat_name || (Number(item.ft_ccld_qty) > 0 && viewerTab === "nccs" ? t("partialFill") : viewerTab === "nccs" ? t("orderWaiting") : "—"),
                  };
                })}
              /> : <>
              <SectionHeader
                icon={<OrderSectionIcon viewerTab={viewerTab} />}
                title={t("brokerOrders")}
                subtitle={t("us.brokerSubtitle")}
                action={
                  <OrderTabAction
                    viewerTab={viewerTab}
                    setViewerTab={setViewerTab}
                    ccnlCount={kiCcnl.output?.length || 0}
                    nccsCount={kiNccs.output?.length || 0}
                    isPending={kiCcnl.state === "pending" || kiNccs.state === "pending"}
                    onRefresh={() => {
                      dispatch(reqGetOverseasStockTradingInquireCcnl(balanceKey));
                      dispatch(reqGetOverseasStockTradingInquireNccs(balanceKey));
                    }}
                  />
                }
              />

              <p className="mb-2 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">{t("orderNote")}<span className="block md:hidden">{t("tapDetail")}</span><span className="hidden md:inline">{t("scrollDetail")}</span></p>
              <MobileOrderList
                orders={(viewerTab === "ccnl" ? kiCcnl.output ?? [] : kiNccs.output ?? []).map(item => {
                    const buy = item.sll_buy_dvsn_cd_name?.includes("매수") || // i18n-ignore 증권사가 주는 한글 값
                       item.sll_buy_dvsn_cd === "02";
                    return {
                      id: item.odno, name: item.prdt_name, buy,
                      side: item.sll_buy_dvsn_cd_name || (buy ? t("buy") : t("sell")),
                      time: formatTime(item.ord_tmd, tb("originalOrder")),
                      price: Number(item.ft_ord_unpr3) > 0 ? fmtUsd(item.ft_ord_unpr3) : "—",
                      quantity: t("orderQty", { order: item.ft_ord_qty || 0, filled: item.ft_ccld_qty || 0 }),
                      details: [
                        { label: t("detail.orderNo"), value: item.odno || "—" },
                        { label: t("us.market"), value: [item.tr_mket_name, item.tr_crcy_cd].filter(Boolean).join(" · ") || "—" },
                        { label: t("detail.fillPrice"), value: Number(item.ft_ccld_unpr3) > 0 ? fmtUsd(item.ft_ccld_unpr3) : "—" },
                        { label: t("us.fillAmount"), value: Number(item.ft_ccld_amt3) > 0 ? fmtUsd(item.ft_ccld_amt3) : "—" },
                        { label: t("us.status"), value: item.prcs_stat_name || (viewerTab === "nccs" ? t("orderWaitShort") : "—") },
                        { label: t("detail.unfilled"), value: t("qtyShares", { qty: item.nccs_qty || 0 }) },
                      ],
                    };
                })}
                emptyMessage={viewerTab === "ccnl" ? t("emptyFilled") : t("emptyOpen")}
              />
              <div tabIndex={0} role="region" aria-label={t("tableAria")} className="hidden md:block overflow-x-auto rounded-xl border border-neutral-100 dark:border-border-subtle-dark">
                <table className="w-full text-sm text-left min-w-[860px]">
                  <TableHeader headers={[
                    { label: t("us.th.timeNo") },
                    { label: t("th.side") },
                    { label: t("us.th.stockMarket") },
                    { label: t("us.th.orderQty"), align: "text-right" },
                    { label: t("us.th.fillQty"), align: "text-right" },
                    { label: t("us.th.prices"), align: "text-right" },
                    { label: t("us.th.fillAmount"), align: "text-right" },
                    { label: t("us.th.status"), align: "text-center" },
                    { label: t("th.unfilled"), align: "text-right" },
                  ]} />
                  <tbody className="divide-y divide-neutral-50 dark:divide-border-subtle-dark/40">
                    {viewerTab === "ccnl" ? (
                      kiCcnl.output?.length > 0
                        ? kiCcnl.output.map((item, i) => (
                            <OverseasOrderRow key={i} item={item} isNccs={false} />
                          ))
                        : <EmptyRow colSpan={9} message={t("emptyFilledUs")} />
                    ) : (
                      kiNccs.output?.length > 0
                        ? kiNccs.output.map((item, i) => (
                            <OverseasOrderRow key={i} item={item} isNccs={true} />
                          ))
                        : <EmptyRow colSpan={9} message={t("emptyOpenUs")} />
                    )}
                  </tbody>
                </table>
              </div>
              </>}
            </SectionPanel>
          ),
        },
        {
          id: "section-account",
          node: (
            <SectionPanel id="section-account">
              {!compactDesktop && <SectionHeader
                icon={<KeyRound size={16} />}
                title={t("accountTitle")}
                subtitle={t("accountSubtitle")}
              />}
              <TradingAccountManager
                compactDesktop={compactDesktop}
                country="US"
                balanceKey={balanceKey}
                onChanged={() => {
                  fetchAll(balanceKey);
                  dispatch(reqFetchTradingStatus({ country: "US", key: balanceKey }));
                }}
              />
            </SectionPanel>
          ),
        },
      ]}
    />
  );
}
