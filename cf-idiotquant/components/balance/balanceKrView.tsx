"use client";

import { metricNumber, useBalanceCapitalResults, useBalanceLikeMetrics, useBalanceResources } from "./useBalanceResources";
import { useBalanceAutoRefresh } from "./useBalanceAutoRefresh";
import { postRebalancingPreview, requestRebalancingAction } from "@/lib/features/capital/capitalAPI";
import type { RebalancingPolicy, RebalancingAction } from "@/lib/features/capital/rebalancing";
import type { BalanceTabs } from "./balanceTabs";
import { useState, useCallback, useMemo } from "react";
import { useTranslations } from "next-intl";
import { useWonUnit } from "./money";
import {
  LayoutDashboard, ChevronRight, MapPin,
  Wallet, Coins, Percent,
  User, ClipboardList, Power, Bot, KeyRound,
  ArrowDownToLine, ArrowUpFromLine, ArrowLeftRight, Landmark,
} from "lucide-react";
import BrokerOrdersTable, { brokerOrderSide } from "@/components/balance/brokerOrdersTable";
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
import { getInquirePrice } from "@/lib/features/koreaInvestment/koreaInvestmentAPI";

import InquireBalanceResult from "@/components/inquireBalanceResult";
import StockListTable from "@/components/balance/stockListTable";
import { postCapitalGroupDistributeBudget } from "@/lib/features/capital/capitalAPI";
import QuantRuleEditor from "@/components/balance/quantRuleEditor";
import RefillSettings from "@/components/balance/refillSettings";
import TradingFundingPanel from "@/components/balance/tradingFundingPanel";
import { tradingCash } from "@/lib/features/capital/fundingInsights";
import TradingDesktopNav from "@/components/balance/tradingDesktopNav";
import TradingMobileWorkspace from "@/components/balance/tradingMobileWorkspace";
import TradingOrderReviewBanner from "@/components/balance/tradingOrderReviewBanner";
import TradingProgressHeader from "@/components/balance/tradingProgressHeader";
import TradingCyclePanel from "@/components/balance/tradingCyclePanel";
import TradingFlowSummary from "@/components/balance/tradingFlowSummary";
import TradingActivityPanel from "@/components/balance/tradingActivityPanel";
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
  KpiCard, MetricChip, TableHeader, OrderTabAction, OrderSectionIcon,
  PnlIcon, pnlValueColor,
  formatTime,
} from "@/components/balance/shared";
import { cn } from "@/lib/utils";

// =========================================================================
// 타입 정의
// =========================================================================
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

// =========================================================================
// 체결/미체결 행
// =========================================================================
function OrderRow({ item, isNccs }: { item: any; isNccs: boolean }) {
  const t = useTranslations("balanceView");
  const tb = useTranslations("balance");
  const won = useWonUnit();
  const isBuy = item.ord_dvsn_name?.includes("매수") || // i18n-ignore 증권사가 주는 한글 값
     item.sll_buy_dvsn_cd === "02";
  return (
    <tr className="hover:bg-surface-muted-hover dark:hover:bg-surface-dark-card/40 transition-colors group">
      <td className="py-3.5 px-4">
        <span className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
          {isNccs ? t("orderWaiting") : formatTime(item.ccld_time, tb("originalOrder"))}
        </span>
        <span className="text-xs tabular-nums text-neutral-400 block mt-0.5">No. {item.odno}</span>
      </td>
      <td className="py-3.5 px-4">
        <span className={cn(
          "px-2.5 py-1 rounded-full text-xs font-semibold uppercase tracking-wide",
          isBuy
            ? "bg-red-50 text-red-500 dark:bg-red-950/40"
            : "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400"
        )}>
          {item.ord_dvsn_name || (isNccs ? t("orderWaitShort") : t("cash"))}
        </span>
      </td>
      <td className="py-3.5 px-4">
        <span className="font-bold text-neutral-900 dark:text-white text-xs block">{item.prdt_name}</span>
        <span className="text-xs tabular-nums text-neutral-400">{item.pdno}</span>
      </td>
      <td className="py-3.5 px-4 text-right">
        <span className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
          {won(Number(item.ord_unpr))}
        </span>
        <span className="text-xs text-neutral-400">{t("qtyShares", { qty: item.ord_qty })}</span>
      </td>
      <td className="py-3.5 px-4 text-right">
        {isNccs ? (
          <>
            <span className="block text-xs text-neutral-400">-</span>
            <span className="text-xs text-neutral-400">{t("qtyDone", { qty: item.tot_ccld_qty })}</span>
          </>
        ) : (
          <>
            <span className="block text-xs font-semibold text-neutral-900 dark:text-white">
              {Number(item.ccld_unpr) > 0 ? won(Number(item.ccld_unpr)) : "-"}
            </span>
            <span className="text-xs font-bold text-emerald-500">{t("qtyShares", { qty: item.tot_ccld_qty })}</span>
          </>
        )}
      </td>
      <td className="py-3.5 px-4 text-right">
        <span className={cn(
          "text-xs tabular-nums font-semibold px-2 py-0.5 rounded-full",
          isNccs
            ? "bg-amber-50 text-amber-600 dark:bg-amber-950/30"
            : "text-neutral-400"
        )}>
          {t("qtyShares", { qty: item.ccld_nyqty || item.not_ccld_qty || 0 })}
        </span>
      </td>
    </tr>
  );
}

// =========================================================================
// 메인 컴포넌트
// =========================================================================
export function BalanceKrView({ tabs, countryToggle, compactDesktop = false, mobile = false }: { tabs: BalanceTabs; countryToggle?: React.ReactNode; compactDesktop?: boolean; mobile?: boolean }) {
  const t = useTranslations("balanceView");
  const tb = useTranslations("balance");
  const won = useWonUnit();
  const { data: session, status } = useSession();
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
  const { mobileTab, setMobileTab, tradingView, setTradingView, viewerTab, setViewerTab } = tabs;
  const [requestedGroup, setRequestedGroup] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const { toasts, addToast, removeToast } = useToast();

  // 좋아요 종목 중 stock_data_daily JOIN 이 비어(per/pbr 등 없음) 오는 경우
  // KIS 국내 inquire-price 로 per/pbr/eps/bps 를 보강한다. (US 의 price-detail 보강과 동일 패턴)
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
      setLastUpdated(new Date());
      // 매매 성공 시 잔고·주문내역 1회만 재조회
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
  const markUpdated = useCallback(() => setLastUpdated(new Date()), []);
  useBalanceCapitalResults(
    [krCapitalPlusAll?.state, krCapitalPlusOne?.state, krCapitalMinusAll?.state, krCapitalMinusOne?.state, krCapitalResetAll?.state, krCapitalResetOne?.state],
    krGroupOp, kiBalance.state, reloadCapital, addToast, markUpdated,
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

  // StockListTable(memo)에 전달되는 핸들러 — useCallback으로 참조 고정해 잔고 자동새로고침 등에서 테이블 재렌더 방지
  const doTokenPlusAll = useCallback((num: number) => dispatch(reqPostKrCapitalTokenPlusAll({ key: balanceKey, num })), [dispatch, balanceKey]);
  const doTokenPlusOne = useCallback((num: number, ticker: string) => { if (ticker) dispatch(reqPostKrCapitalTokenPlusOne({ key: balanceKey, num, ticker })); }, [dispatch, balanceKey]);
  const doTokenMinusAll = useCallback((num: number) => dispatch(reqPostKrCapitalTokenMinusAll({ key: balanceKey, num })), [dispatch, balanceKey]);
  const doTokenMinusOne = useCallback((num: number, ticker: string) => { if (ticker) dispatch(reqPostKrCapitalTokenMinusOne({ key: balanceKey, num, ticker })); }, [dispatch, balanceKey]);
  const doTokenResetAll = useCallback(() => dispatch(reqPostKrCapitalTokenResetAll({ key: balanceKey })), [dispatch, balanceKey]);
  const doTokenResetOne = useCallback((ticker: string) => { if (ticker) dispatch(reqPostKrCapitalTokenResetOne({ key: balanceKey, ticker })); }, [dispatch, balanceKey]);

  // 그룹 관리 핸들러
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
  const doDeleteStock = useCallback((ticker: string) => dispatch(reqPostKrCapitalStockRemove({ key: balanceKey, ticker })), [dispatch, balanceKey]);
  const doBulkRemove = useCallback((tickers: string[]) => dispatch(reqPostKrCapitalStocksRemove({ key: balanceKey, tickers })).unwrap(), [dispatch, balanceKey]);
  const doRebalancingAction = useCallback((groupId: string, action: RebalancingAction, body?: Record<string, unknown>) => requestRebalancingAction("KR", balanceKey, groupId, action, body), [balanceKey]);
  const doPreviewRebalancing = useCallback((groupId: string, policy: RebalancingPolicy) => postRebalancingPreview("KR", balanceKey, groupId, policy), [balanceKey]);
  const doSaveGroupSettings = useCallback((groupId: string, settings: { quant_rule: QuantRule | null; budget_krw: number | null; side?: "buy" | "sell"; dca?: boolean; rebalancing?: RebalancingPolicy | null }) => dispatch(reqPostKrCapitalGroupUpdate({ key: balanceKey, groupId, updates: settings })).unwrap(), [dispatch, balanceKey]);
  const doSaveQuantRule = async (rule: QuantRule) => {
    const result = await dispatch(reqPostKrQuantRule({ key: balanceKey, rule }));
    if (reqPostKrQuantRule.fulfilled.match(result) && result.payload?.success !== false) {
      addToast("success", t("ruleSaved"));
    } else {
      addToast("error", t("ruleSaveFailed"));
    }
  };
  const doSaveBudget = (monthly_budget_krw: number) => dispatch(reqPostKrCapitalBudget({ key: balanceKey, monthly_budget_krw }));

  const summary = kiBalance.output2?.[0] || {};
  const totalEvalAmt = Number(summary.tot_evlu_amt || 0);
  const d2Deposit = Number(summary.dnca_tot_amt || 0);
  const totalPnl = Number(summary.evlu_pfls_smtl_amt || 0);
  const pchs = Number(summary.pchs_amt_smtl_amt || 1);
  const pnlRate = pchs > 0 ? (totalPnl / pchs) * 100 : Number(summary.asst_icdc_erng_rt || 0);
  const isPnlPositive = totalPnl >= 0;
  const isLoading = kiBalance.state === "pending";
  // 재조회(30초 자동새로고침·수동 새로고침) 중에도 직전 데이터는 슬라이스에 그대로 남아 있다.
  // 그런데 isLoading 만 보고 스켈레톤으로 되돌리면, 가진 데이터를 버리고 화면을 처음부터 다시
  // 그리는 꼴이라 매번 페이지가 새로고침되는 것처럼 보인다. 표시할 게 아무것도 없는 첫 로딩에만
  // 스켈레톤을 쓰고, 재조회는 헤더 새로고침 버튼의 스피너로만 알린다.
  // pending 을 함께 보면 요청 전(state="init") 이 빠져나가, 빈 summary 로 계산한 "0원"이
  // 잠깐 진짜 잔고인 척 찍혔다가 스켈레톤 → 실제값으로 두 번 뒤집힌다. 기준은 오직
  // "보여줄 데이터가 아직 없는가" 하나여야 한다. 응답이 오면 tot_evlu_amt 는 "0" 이라도
  // 문자열이라 truthy 다 — 잔고가 정말 0원인 계좌도 스켈레톤에 갇히지 않는다.
  const isFirstLoad = !summary.tot_evlu_amt;
  // "init"(요청 전)을 빼면 진입 1초쯤 뒤 자동매매 탭이 뒤늦게 끼어들면서 탭 바가 밀린다.
  // 조회에 실패했을 때만 감춘다 — 그 전까지는 자리를 지켜 탭 바가 흔들리지 않게.
  const hasCapital = krCapital.state !== "rejected";

  // 추가 지표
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
    // 목록 항목은 { key: kakaoId, value: 프로필 } 형태 — u.id 로는 절대 매칭되지 않는다.
    return list.find((u: any) => String(u.key) === String(balanceKey)) ?? null;
  })();

  // 섹션 네비게이션 — 8개를 4개로 묶는다. "내 돈이 지금 어떤가"(자산)와 "기계가 뭘 하고
  // 있나"(자동매매)를 가르는 기준이다. 예전엔 이 둘이 8칸에 번갈아 섞여 있어서, 자동매매를
  // 한 번 손보려면 종목관리 → 조건 → 현황을 오가야 했다.
  // 각 항목은 묶음의 첫 패널로 스크롤한다(패널 자체의 id 는 그대로라 링크는 살아 있다).
  const filledOrders = krCcnl.orderQuery?.accountKey === balanceKey ? krCcnl.output ?? [] : [];
  const pendingOrders = krNccs.orderQuery?.accountKey === balanceKey ? krNccs.output ?? [] : [];
  const activeOrderQuery = viewerTab === "ccnl" ? krCcnl : krNccs;
  const navSections: NavSection[] = [
    { id: "section-kpi", label: t("nav.assets"), icon: <Wallet size={14} /> },
    ...(hasCapital ? [{ id: "section-stocks", label: t("nav.trading"), icon: <Bot size={14} /> }] : []),
    { id: "section-orders", label: t("nav.orders"), icon: <ClipboardList size={14} /> },
    { id: "section-account", label: t("nav.account"), icon: <KeyRound size={14} /> },
  ];

  const tradingStatusHeader = <TradingProgressHeader compact={compactDesktop} country="KR" capital={krCapital} tradingActive={tradingStatus.KR} />;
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
  const conditions = <>
              <RefillSettings
                data={krBudget}
                isMaster={isMaster}
                onSave={doSaveBudget}
              />
              <div className="h-px bg-neutral-100 dark:bg-surface-dark-muted my-4" />
              <QuantRuleEditor
                data={krQuantRule}
                isMaster={isMaster}
                onSave={doSaveQuantRule}
              />
  </>;
  const activity = (view?: "receipts" | "targets") => (
    <TradingActivityPanel
      country="KR"
      capital={krCapital}
      activity={krActivity}
      onRefresh={() => { dispatch(reqGetKrTradingActivity(balanceKey)); dispatch(reqGetKrCapital(balanceKey)); }}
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

  return (
    <BalanceShell
      compactDesktop={compactDesktop}
      toasts={toasts}
      onRemoveToast={removeToast}
      lastUpdated={lastUpdated}
      countryToggle={countryToggle}
      scrollLabel={isMaster ? t("scrollKrWith", { name: (Array.isArray(kakaoMemberList?.list)
        ? kakaoMemberList.list.find((item: { key: string | number; value?: { nickname?: string } }) => String(item.key) === balanceKey)?.value?.nickname
        : undefined) || balanceKey }) : t("scrollKr")}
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
          country="KR"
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
            <LayoutDashboard size={12} />
            {t("investStatus")}
          </span>
          <ChevronRight size={11} className="text-neutral-300 dark:text-neutral-600" />
          <span className="flex items-center gap-1 text-neutral-900 dark:text-neutral-100 bg-neutral-100 dark:bg-neutral-800/20 px-2 py-0.5 rounded-md">
            <MapPin size={11} />{t("krTag")}
          </span>
          {currentKakaoUser && (
            <>
              <ChevronRight size={11} className="text-neutral-300 dark:text-neutral-600" />
              <span className="flex items-center gap-1 text-neutral-600 dark:text-neutral-300 bg-neutral-200/60 dark:bg-surface-dark-card px-2 py-0.5 rounded-md">
                <User size={10} />
                {currentKakaoUser.value?.nickname || balanceKey}
              </span>
            </>
          )}
        </span>
      }
      title={t("krPortfolio")}
      // 상태를 모를 때(null) 버튼을 아예 빼면, 조회가 끝나는 몇 초 뒤 헤더에 버튼이
      // 불쑥 끼어들며 레이아웃이 밀린다. 자리는 처음부터 지키고 비활성으로만 둔다.
      headerExtra={(
        <button
          onClick={handleToggleTrading}
          disabled={tradingStatus.state === "pending" || tradingStatus.KR === null}
          title={tradingStatus.KR === null ? t("tradingChecking") : tradingStatus.KR ? t("tradingDisable") : t("tradingEnable")}
          className={cn(
            "flex min-h-11 shrink-0 items-center gap-1 px-2 py-2 md:gap-1.5 md:px-3 rounded-[var(--radius-control)] text-sm font-semibold border transition-colors",
            tradingStatus.KR
              ? "bg-neutral-100 dark:bg-neutral-800/30 text-neutral-900 dark:text-neutral-100 border-neutral-300 dark:border-neutral-600/40"
              : "bg-surface-card dark:bg-surface-dark-card text-neutral-400 border-neutral-200 dark:border-border-subtle-dark hover:border-neutral-400",
            (tradingStatus.state === "pending" || tradingStatus.KR === null) && "opacity-60 cursor-not-allowed"
          )}
        >
          <Power size={13} className={tradingStatus.KR ? "text-neutral-900 dark:text-neutral-100" : ""} />
          {tradingStatus.KR === null ? t("tradingLabel") : tradingStatus.KR ? t("tradingOn") : t("tradingOff")}
        </button>
      )}
      footerBadge={
        <span className="text-xs tabular-nums text-neutral-400 bg-surface-canvas dark:bg-surface-dark-card border border-neutral-200 dark:border-border-subtle-dark px-2.5 py-1 rounded-lg">
          ID: {String(balanceKey).slice(0, 8) || "N/A"}
        </span>
      }
      sections={[
        {
          id: "section-kpi",
          node: (
            <div data-asset-summary>
              <section id="section-kpi" className="grid grid-cols-2 lg:grid-cols-4 gap-1.5 md:gap-3 animate-in fade-in slide-in-from-bottom-2 duration-400">
                <KpiCard
                  label={t("kr.totalEval")}
                  value={isFirstLoad ? null : won(totalEvalAmt)}
                  sub={isFirstLoad ? "" : t("kr.stockCma", { stock: won(sctsEvluAmt), cma: won(cmaEvluAmt) })}
                  icon={<Wallet size={15} />}
                />
                <KpiCard
                  label={t("kr.deposit")}
                  value={isFirstLoad ? null : won(d2Deposit)}
                  sub={isFirstLoad ? "" : t("kr.netAssets", { amount: won(nassAmt) })}
                  icon={<Coins size={15} />}
                />
                <KpiCard
                  label={t("kr.pnlTotal")}
                  value={isFirstLoad ? null : `${isPnlPositive ? "▲ +" : "▼ "}${won(totalPnl)}`}
                  sub={isFirstLoad ? "" : t("kr.cost", { amount: won(pchs) })}
                  icon={<PnlIcon positive={isPnlPositive} />}

                  valueColor={pnlValueColor(isPnlPositive)}

                />
                <KpiCard
                  label={t("kr.returnRate")}
                  value={isFirstLoad ? null : `${isPnlPositive ? "▲ +" : "▼ "}${pnlRate.toFixed(2)}%`}
                  sub={isFirstLoad ? "" : t("kr.dailyDelta", { value: `${isDailyPositive ? "+" : ""}${asstIcdcErngRt.toFixed(2)}` })}
                  icon={<Percent size={15} />}

                  valueColor={pnlValueColor(isPnlPositive)}

                />
              </section>

              {!mobile && assetMetrics}
            </div>
          ),
        },
        {
          id: "section-portfolio",
          tab: "section-kpi",
          node: !mobile && (
            <SectionPanel id="section-portfolio" summary={t("portfolioSummary")}>
              {portfolioChart}
            </SectionPanel>
          ),
        },
        {
          id: "section-balance",
          tab: "section-kpi",
          node: (
            <SectionPanel id="section-balance">
              <InquireBalanceResult
                mobileAssetDetails={mobile ? <>{assetMetrics}{portfolioChart}</> : undefined}
                compactDesktop={compactDesktop}
                balanceKey={balanceKey}
                kiBalance={kiBalance as any}
                reqGetInquireBalance={reqGetInquireBalance}
                kakaoMemberList={kakaoMemberList}
                reqPostOrderCash={reqPostOrderCash}
                kiOrderCash={orderCashState}
                capital={krCapital}
                countryTradingActive={tradingStatus.KR}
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
              <StockListTable key={balanceKey} compactDesktop={compactDesktop} requestedGroup={requestedGroup} onSelectGroup={setRequestedGroup} currency="KRW" onPreviewRebalancing={doPreviewRebalancing} onRebalancingAction={doRebalancingAction}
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
            <SectionPanel id="section-conditions" summary={t("conditionsSummary")} hasError={krQuantRule.state === "rejected" || krQuantRule.saveState === "rejected" || krBudget.state === "rejected" || krBudget.saveState === "rejected"}>
              {conditions}
            </SectionPanel>
          ) : null,
        },
        {
          id: "section-activity",
          tab: "section-stocks",
          node: hasCapital && !compactDesktop ? (
            <SectionPanel id="section-activity" summary={t("activitySummary")} hasError={krActivity.state === "rejected"}>
              {activity()}
            </SectionPanel>
          ) : null,
        },
        {
          id: "section-orders",
          node: (
            <SectionPanel id="section-orders">
              {compactDesktop ? <BrokerOrdersTable
                view={viewerTab}
                onChange={setViewerTab}
                filledCount={filledOrders.length}
                pendingCount={pendingOrders.length}
                loading={krCcnl.state === "pending" || krNccs.state === "pending"}
                failed={activeOrderQuery.state === "rejected"}
                orderQuery={activeOrderQuery.orderQuery?.accountKey === balanceKey ? activeOrderQuery.orderQuery : undefined}
                onRefresh={() => fetchOrderHistory(balanceKey)}
                onViewReceipts={hasCapital ? () => {
                  setTradingView("receipts");
                  setMobileTab("section-stocks");
                } : undefined}
                orders={(viewerTab === "ccnl" ? filledOrders : pendingOrders).map(item => {
                  const sideCode = "sll_buy_dvsn_cd" in item ? item.sll_buy_dvsn_cd : undefined;
                  const filled = Number(item.tot_ccld_qty ?? 0);
                  return {
                    id: item.odno, code: item.pdno, name: item.prdt_name,
                    side: brokerOrderSide(sideCode, item.ord_dvsn_name), sideLabel: item.ord_dvsn_name,
                    time: viewerTab === "ccnl" ? formatTime(item.ccld_time, tb("originalOrder")) : filled > 0 ? t("partialFill") : t("orderWaiting"),
                    orderPrice: Number(item.ord_unpr) > 0 ? Number(item.ord_unpr).toLocaleString("ko-KR") : "—",
                    orderQuantity: item.ord_qty, fillQuantity: item.tot_ccld_qty,
                    fillPrice: Number(item.ccld_unpr) > 0 ? Number(item.ccld_unpr).toLocaleString("ko-KR") : "—",
                    remaining: (item.ccld_nyqty || ("not_ccld_qty" in item ? String(item.not_ccld_qty ?? "") : "")) || "0",
                  };
                })}
              /> : <>
              <SectionHeader
                icon={<OrderSectionIcon viewerTab={viewerTab} />}
                title={t("brokerOrders")}
                subtitle={t("kr.brokerSubtitle")}
                action={
                  <OrderTabAction
                    viewerTab={viewerTab}
                    setViewerTab={setViewerTab}
                    ccnlCount={krCcnl.output?.length || 0}
                    nccsCount={krNccs.output?.length || 0}
                    isPending={krCcnl.state === "pending" || krNccs.state === "pending"}
                    onRefresh={() => fetchOrderHistory(balanceKey)}
                  />
                }
              />

              <p className="mb-2 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">{t("orderNote")}<span className="block md:hidden">{t("tapDetail")}</span><span className="hidden md:inline">{t("scrollDetail")}</span></p>
              <MobileOrderList
                orders={(viewerTab === "ccnl" ? krCcnl.output ?? [] : krNccs.output ?? []).map(item => {
                    const buy = item.ord_dvsn_name?.includes("매수") || // i18n-ignore 증권사가 주는 한글 값
                       ("sll_buy_dvsn_cd" in item && item.sll_buy_dvsn_cd === "02");
                    return {
                      id: item.odno, name: item.prdt_name, buy,
                      side: item.ord_dvsn_name || t("order"),
                      time: viewerTab === "nccs" ? t("orderWaiting") : formatTime(item.ccld_time, tb("originalOrder")),
                      price: Number(item.ord_unpr) > 0 ? won(Number(item.ord_unpr)) : "—",
                      quantity: t("orderQty", { order: item.ord_qty || 0, filled: item.tot_ccld_qty || 0 }),
                      details: [
                        { label: t("detail.orderNo"), value: item.odno || "—" },
                        { label: t("detail.code"), value: item.pdno || "—" },
                        { label: t("detail.orderType"), value: item.ord_dvsn_name || "—" },
                        { label: t("detail.fillPrice"), value: Number(item.ccld_unpr) > 0 ? won(Number(item.ccld_unpr)) : "—" },
                        { label: t("detail.unfilled"), value: t("qtyShares", { qty: item.ccld_nyqty || item.not_ccld_qty || 0 }) },
                      ],
                    };
                })}
                emptyMessage={viewerTab === "ccnl" ? t("emptyFilled") : t("emptyOpen")}
              />
              <div tabIndex={0} role="region" aria-label={t("tableAria")} className="hidden md:block overflow-x-auto rounded-xl border border-neutral-100 dark:border-border-subtle-dark">
                <table className="w-full text-sm text-left min-w-[600px]">
                  <TableHeader headers={[
                    { label: t("th.timeNo") },
                    { label: t("th.side") },
                    { label: t("th.stock") },
                    { label: t("th.orderPriceQty"), align: "text-right" },
                    { label: t("th.fillPriceQty"), align: "text-right" },
                    { label: t("th.unfilled"), align: "text-right" },
                  ]} />
                  <tbody className="divide-y divide-neutral-50 dark:divide-border-subtle-dark/40">
                    {viewerTab === "ccnl" ? (
                      krCcnl.output?.length > 0
                        ? krCcnl.output.map((item, i) => (
                            <OrderRow key={i} item={item} isNccs={false} />
                          ))
                        : <EmptyRow colSpan={6} message={t("emptyFilled")} />
                    ) : (
                      krNccs.output?.length > 0
                        ? krNccs.output.map((item, i) => (
                            <OrderRow key={i} item={item} isNccs={true} />
                          ))
                        : <EmptyRow colSpan={6} message={t("emptyOpenToday")} />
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
                country="KR"
                balanceKey={balanceKey}
                onChanged={() => {
                  handleRefresh();
                  dispatch(reqFetchTradingStatus({ country: "KR", key: balanceKey }));
                }}
              />
            </SectionPanel>
          ),
        },
      ]}
    />
  );
}
