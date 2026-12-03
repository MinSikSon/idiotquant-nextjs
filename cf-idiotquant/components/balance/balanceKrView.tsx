"use client";

import { postRebalancingPreview, requestRebalancingAction } from "@/lib/features/capital/capitalAPI";
import type { RebalancingPolicy, RebalancingAction } from "@/lib/features/capital/rebalancing";
import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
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
  reqGetCapitalToken,
  reqFetchTradingStatus,
  reqSetTradingActive,
  selectTradingStatus,
} from "@/lib/features/algorithmTrade/algorithmTradeSlice";
import {
  reqGetKakaoMemberList, selectKakaoMemberList,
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
import { reqGetMyLikes, selectLikedList } from "@/lib/features/stockLikes/stockLikesSlice";
import { getInquirePrice } from "@/lib/features/koreaInvestment/koreaInvestmentAPI";

import InquireBalanceResult from "@/components/inquireBalanceResult";
import StockListTable from "@/components/balance/stockListTable";
import { postCapitalGroupDistributeBudget } from "@/lib/features/capital/capitalAPI";
import QuantRuleEditor from "@/components/balance/quantRuleEditor";
import RefillSettings from "@/components/balance/refillSettings";
import TradingFundingPanel from "@/components/balance/tradingFundingPanel";
import { tradingCash } from "@/lib/features/capital/fundingInsights";
import TradingDesktopNav, { type TradingDesktopView } from "@/components/balance/tradingDesktopNav";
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
  const isBuy = item.ord_dvsn_name?.includes("매수") || item.sll_buy_dvsn_cd === "02";
  return (
    <tr className="hover:bg-surface-muted-hover dark:hover:bg-surface-dark-card/40 transition-colors group">
      <td className="py-3.5 px-4">
        <span className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
          {isNccs ? "대기 중" : formatTime(item.ccld_time)}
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
          {item.ord_dvsn_name || (isNccs ? "대기" : "현금")}
        </span>
      </td>
      <td className="py-3.5 px-4">
        <span className="font-bold text-neutral-900 dark:text-white text-xs block">{item.prdt_name}</span>
        <span className="text-xs tabular-nums text-neutral-400">{item.pdno}</span>
      </td>
      <td className="py-3.5 px-4 text-right">
        <span className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
          {Number(item.ord_unpr).toLocaleString()}원
        </span>
        <span className="text-xs text-neutral-400">{item.ord_qty}주</span>
      </td>
      <td className="py-3.5 px-4 text-right">
        {isNccs ? (
          <>
            <span className="block text-xs text-neutral-400">-</span>
            <span className="text-xs text-neutral-400">{item.tot_ccld_qty}주 완료</span>
          </>
        ) : (
          <>
            <span className="block text-xs font-semibold text-neutral-900 dark:text-white">
              {Number(item.ccld_unpr) > 0 ? `${Number(item.ccld_unpr).toLocaleString()}원` : "-"}
            </span>
            <span className="text-xs font-bold text-emerald-500">{item.tot_ccld_qty}주</span>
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
          {(item.ccld_nyqty || item.not_ccld_qty || 0)}주
        </span>
      </td>
    </tr>
  );
}

// =========================================================================
// 메인 컴포넌트
// =========================================================================
export function BalanceKrView({ countryToggle, compactDesktop = false }: { countryToggle?: React.ReactNode; compactDesktop?: boolean }) {
  const { data: session, status } = useSession();
  const dispatch = useAppDispatch();
  const router = useRouter();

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

  const [balanceKey, setBalanceKey] = useBalanceAccount(session?.user?.id);
  const [viewerTab, setViewerTab] = useState<"ccnl" | "nccs">("ccnl");
  const [mobileTab, setMobileTab] = useState("section-kpi");
  const [tradingView, setTradingView] = useState<TradingDesktopView>("stocks");
  const [requestedGroup, setRequestedGroup] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const fetchedKeyRef = useRef<string | null>(null); // 같은 계좌 키로 이미 로드했는지 — 초기 진입 시 중복 refresh 방지
  const accountFetchedRef = useRef<string | null>(null); // 계정 단위 조회를 유저당 1회로 — session 객체가 재생성돼도 다시 부르지 않음
  const { toasts, addToast, removeToast } = useToast();

  // 좋아요 종목 중 stock_data_daily JOIN 이 비어(per/pbr 등 없음) 오는 경우
  // KIS 국내 inquire-price 로 per/pbr/eps/bps 를 보강한다. (US 의 price-detail 보강과 동일 패턴)
  const [krLikeMetrics, setKrLikeMetrics] = useState<Record<string, { per?: number; pbr?: number; eps?: number; bps?: number }>>({});
  const krMetricsFetchedRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const isCode = (t: string) => /^\d{6}$/.test(t); // inquire-price 는 6자리 종목코드만 가능
    const need = new Set<string>();
    (krLikedList ?? []).forEach((l: any) => {
      if (l?.ticker && isCode(String(l.ticker)) && (l.per == null || l.pbr == null)) need.add(String(l.ticker));
    });
    (krCapital?.stock_list ?? []).forEach((s: any) => {
      if (s?.group_id === "__likes__" && s?.symbol && isCode(String(s.symbol))) {
        const c = s.condition ?? {};
        if (c.per == null || c.pbr == null) need.add(String(s.symbol));
      }
    });
    const todo = [...need].filter(t => !krMetricsFetchedRef.current.has(t));
    if (todo.length === 0) return;
    let cancelled = false;
    const num = (v: any) => { const n = Number(v); return (v != null && v !== "" && Number.isFinite(n)) ? n : undefined; };
    (async () => {
      const limit = 3;
      for (let i = 0; i < todo.length; i += limit) {
        const batch = todo.slice(i, i + limit);
        const results = await Promise.all(batch.map(async (t) => {
          krMetricsFetchedRef.current.add(t);
          try {
            const res = await getInquirePrice(t, balanceKey);
            const o = res?.output ?? {};
            return [t, { per: num(o.per), pbr: num(o.pbr), eps: num(o.eps), bps: num(o.bps) }] as const;
          } catch { return [t, {}] as const; }
        }));
        if (cancelled) return;
        setKrLikeMetrics(prev => { const next = { ...prev }; for (const [t, m] of results) next[t] = m; return next; });
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [krLikedList, krCapital, balanceKey]);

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
      addToast("success", `국내 자동매매가 ${next ? "활성화" : "비활성화"}되었습니다.`);
    } catch {
      addToast("error", "자동매매 상태 변경에 실패했습니다.");
    }
  }, [tradingStatus, dispatch, addToast, balanceKey]);

  useEffect(() => {
    if (!balanceKey || balanceKey === "undefined") return;
    // 같은 키로 이미 조회했으면 재조회하지 않음 (URL 동기화/재렌더로 인한 불필요한 반복 refresh 방지)
    if (fetchedKeyRef.current === balanceKey) return;
    fetchedKeyRef.current = balanceKey;
    dispatch(reqGetInquireBalance(balanceKey));
    fetchOrderHistory(balanceKey);
    dispatch(reqGetKrCapital(balanceKey));
    dispatch(reqGetKrTradingActivity(balanceKey));
    dispatch(reqFetchTradingStatus({ country: "KR", key: balanceKey }));
  }, [balanceKey]);

  useEffect(() => {
    if (status === "loading") return;
    if (!session || (session.user as any)?.role !== "admin") {
      router.replace("/");
      return;
    }
    // 같은 유저로 이미 불렀으면 재조회하지 않음 (session 객체 재생성으로 인한 중복 호출 방지)
    const userId = String(session.user?.id ?? "");
    if (accountFetchedRef.current === userId) return;
    accountFetchedRef.current = userId;
    dispatch(reqGetCapitalToken());
    dispatch(reqGetKakaoMemberList());
    dispatch(reqGetMyLikes());
  }, [session, status, dispatch, router]);

  // 트레이딩 조건(quant_rule) 로드
  useEffect(() => {
    if (balanceKey && balanceKey !== "undefined") {
      dispatch(reqGetKrQuantRule(balanceKey));
      dispatch(reqGetKrCapitalBudget(balanceKey));
    }
  }, [balanceKey, dispatch]);

  // 조건 저장 결과 토스트
  useEffect(() => {
    if (krQuantRule?.saveState === "fulfilled") addToast("success", "트레이딩 조건이 저장되었습니다.");
    else if (krQuantRule?.saveState === "rejected") addToast("error", "조건 저장에 실패했습니다.");
  }, [krQuantRule?.saveState]);

  useEffect(() => {
    const states = [krCapitalPlusAll?.state, krCapitalPlusOne?.state, krCapitalMinusAll?.state, krCapitalMinusOne?.state, krCapitalResetAll?.state, krCapitalResetOne?.state];
    if (states.some(s => s === "fulfilled")) {
      dispatch(reqGetKrCapital(balanceKey));
      addToast("success", "토큰 잔액이 업데이트되었습니다.");
    }
  }, [krCapitalPlusAll?.state, krCapitalPlusOne?.state, krCapitalMinusAll?.state, krCapitalMinusOne?.state, krCapitalResetAll?.state, krCapitalResetOne?.state]);

  useEffect(() => {
    if (kiBalance.state === "fulfilled") setLastUpdated(new Date());
  }, [kiBalance.state]);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      if (balanceKey) { dispatch(reqGetInquireBalance(balanceKey)); dispatch(reqGetKrCapital(balanceKey)); }
    }, 30000);
    return () => clearInterval(interval);
  }, [autoRefresh, balanceKey, dispatch]);

  // 그룹 작업 완료 시 capital 재조회
  useEffect(() => {
    if (krGroupOp?.state === "fulfilled") {
      dispatch(reqGetKrCapital(balanceKey));
    }
  }, [krGroupOp?.state]);

  // 그룹 작업 실패 시 사유 노출 (모바일에서 원인 확인용)
  useEffect(() => {
    if (krGroupOp?.state === "rejected") {
      addToast("error", krGroupOp.error || "종목 작업에 실패했습니다.");
    }
  }, [krGroupOp?.state]);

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
    addToast("success", "그룹의 적립 예산을 균등 분배했습니다.");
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
  const doSaveQuantRule = (rule: any) => dispatch(reqPostKrQuantRule({ key: balanceKey, rule }));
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
    { id: "section-kpi", label: "자산", icon: <Wallet size={14} /> },
    ...(hasCapital ? [{ id: "section-stocks", label: "자동매매", icon: <Bot size={14} /> }] : []),
    { id: "section-orders", label: "주문내역", icon: <ClipboardList size={14} /> },
    { id: "section-account", label: "계정", icon: <KeyRound size={14} /> },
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
                onViewOrders={() => { setViewerTab("ccnl"); setMobileTab("section-orders"); }}
                />
  );

  return (
    <BalanceShell
      compactDesktop={compactDesktop}
      toasts={toasts}
      onRemoveToast={removeToast}
      lastUpdated={lastUpdated}
      countryToggle={countryToggle}
      scrollLabel={isMaster ? `한국 · ${(Array.isArray(kakaoMemberList?.list)
        ? kakaoMemberList.list.find((item: { key: string | number; value?: { nickname?: string } }) => String(item.key) === balanceKey)?.value?.nickname
        : undefined) || balanceKey}` : "한국"}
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
          compactDesktop={compactDesktop}
        />
      }
      orderNotice={session?.user?.id && balanceKey && (
        <TradingOrderReviewBanner key={`${session.user.id}:${balanceKey}`} country="KR" account={balanceKey} />
      )}
      navSections={navSections}
      mobileTab={mobileTab}
      onMobileTabChange={setMobileTab}
      breadcrumb={
        <span className="flex items-center gap-1.5 text-xs font-semibold text-neutral-400 flex-wrap">
          <span className="flex items-center gap-1">
            <LayoutDashboard size={12} />
            투자 현황
          </span>
          <ChevronRight size={11} className="text-neutral-300 dark:text-neutral-600" />
          <span className="flex items-center gap-1 text-neutral-900 dark:text-neutral-100 bg-neutral-100 dark:bg-neutral-800/20 px-2 py-0.5 rounded-md">
            <MapPin size={11} />한국(KR)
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
      title="국내 포트폴리오"
      // 상태를 모를 때(null) 버튼을 아예 빼면, 조회가 끝나는 몇 초 뒤 헤더에 버튼이
      // 불쑥 끼어들며 레이아웃이 밀린다. 자리는 처음부터 지키고 비활성으로만 둔다.
      headerExtra={(
        <button
          onClick={handleToggleTrading}
          disabled={tradingStatus.state === "pending" || tradingStatus.KR === null}
          title={tradingStatus.KR === null ? "자동매매 상태 확인 중" : tradingStatus.KR ? "자동매매 비활성화" : "자동매매 활성화"}
          className={cn(
            "flex min-h-11 shrink-0 items-center gap-1 px-2 py-2 md:gap-1.5 md:px-3 rounded-[var(--radius-control)] text-sm font-semibold border transition-colors",
            tradingStatus.KR
              ? "bg-neutral-100 dark:bg-neutral-800/30 text-neutral-900 dark:text-neutral-100 border-neutral-300 dark:border-neutral-600/40"
              : "bg-surface-card dark:bg-surface-dark-card text-neutral-400 border-neutral-200 dark:border-border-subtle-dark hover:border-neutral-400",
            (tradingStatus.state === "pending" || tradingStatus.KR === null) && "opacity-60 cursor-not-allowed"
          )}
        >
          <Power size={13} className={tradingStatus.KR ? "text-neutral-900 dark:text-neutral-100" : ""} />
          {tradingStatus.KR === null ? "자동매매" : tradingStatus.KR ? "자동매매 ON" : "자동매매 OFF"}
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
                  label="총 평가 금액"
                  value={isFirstLoad ? null : `${totalEvalAmt.toLocaleString()}원`}
                  sub={isFirstLoad ? "" : `주식 ${sctsEvluAmt.toLocaleString()}원 · CMA ${cmaEvluAmt.toLocaleString()}원`}
                  icon={<Wallet size={15} />}
                />
                <KpiCard
                  label="예수금 (D+2)"
                  value={isFirstLoad ? null : `${d2Deposit.toLocaleString()}원`}
                  sub={isFirstLoad ? "" : `순자산 ${nassAmt.toLocaleString()}원`}
                  icon={<Coins size={15} />}
                />
                <KpiCard
                  label="평가손익 합계"
                  value={isFirstLoad ? null : `${isPnlPositive ? "▲ +" : "▼ "}${totalPnl.toLocaleString()}원`}
                  sub={isFirstLoad ? "" : `매입원금 ${pchs.toLocaleString()}원`}
                  icon={<PnlIcon positive={isPnlPositive} />}

                  valueColor={pnlValueColor(isPnlPositive)}

                />
                <KpiCard
                  label="자산 수익률"
                  value={isFirstLoad ? null : `${isPnlPositive ? "▲ +" : "▼ "}${pnlRate.toFixed(2)}%`}
                  sub={isFirstLoad ? "" : `당일 증감 ${isDailyPositive ? "+" : ""}${asstIcdcErngRt.toFixed(2)}%`}
                  icon={<Percent size={15} />}

                  valueColor={pnlValueColor(isPnlPositive)}

                />
              </section>

              {!isFirstLoad && (
                <details className="group/metrics mt-2">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-xs font-bold text-neutral-500 dark:text-neutral-400 [&::-webkit-details-marker]:hidden">
                    {compactDesktop ? "자산 상세" : "추가 자산 지표"}
                    <ChevronRight size={14} aria-hidden="true" className="transition-transform group-open/metrics:rotate-90" />
                  </summary>
                  <div className="flex flex-wrap gap-2 pb-0.5">
                    <MetricChip
                      icon={<PnlIcon positive={isDailyPositive} size={13} />}
                      label="당일 등락"
                      value={`${isDailyPositive ? "▲ +" : "▼ "}${asstIcdcAmt.toLocaleString()}원`}
                      valueClass={isDailyPositive ? "text-rose-500" : "text-emerald-600 dark:text-emerald-400"}
                    />
                    <MetricChip
                      icon={<ArrowDownToLine size={13} />}
                      label="금일 매수"
                      value={`${thdtBuyAmt.toLocaleString()}원`}
                      valueClass="text-rose-400 dark:text-rose-400"
                    />
                    <MetricChip
                      icon={<ArrowUpFromLine size={13} />}
                      label="금일 매도"
                      value={`${thdtSllAmt.toLocaleString()}원`}
                      valueClass="text-neutral-900 dark:text-neutral-100"
                    />
                    <MetricChip
                      icon={<ArrowLeftRight size={13} />}
                      label="금일 순매수"
                      value={`${(thdtBuyAmt - thdtSllAmt) >= 0 ? "+" : ""}${(thdtBuyAmt - thdtSllAmt).toLocaleString()}원`}
                      valueClass={(thdtBuyAmt - thdtSllAmt) >= 0 ? "text-rose-500" : "text-emerald-600 dark:text-emerald-400"}
                    />
                    {totLoanAmt > 0 && (
                      <MetricChip
                        icon={<Landmark size={13} />}
                        label="대출 잔고"
                        value={`${totLoanAmt.toLocaleString()}원`}
                        valueClass="text-orange-500"
                      />
                    )}
                  </div>
                </details>
              )}
            </div>
          ),
        },
        {
          id: "section-portfolio",
          tab: "section-kpi",
          node: (
            <SectionPanel id="section-portfolio" summary="자산 구성·수익률 차트">
              <PortfolioChartSection
                output1={kiBalance.output1 || []}
                isUs={false}
                isLoading={isFirstLoad}
              />
            </SectionPanel>
          ),
        },
        {
          id: "section-balance",
          tab: "section-kpi",
          node: (
            <SectionPanel id="section-balance">
              <InquireBalanceResult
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
            <SectionPanel id="section-conditions" summary="계좌 기본 조건·예산 설정" hasError={krQuantRule.state === "rejected" || krQuantRule.saveState === "rejected" || krBudget.state === "rejected" || krBudget.saveState === "rejected"}>
              {conditions}
            </SectionPanel>
          ) : null,
        },
        {
          id: "section-activity",
          tab: "section-stocks",
          node: hasCapital && !compactDesktop ? (
            <SectionPanel id="section-activity" summary="자동매매 실행·주문 접수 기록" hasError={krActivity.state === "rejected"}>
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
                    time: viewerTab === "ccnl" ? formatTime(item.ccld_time) : filled > 0 ? "부분 체결" : "대기 중",
                    orderPrice: Number(item.ord_unpr) > 0 ? Number(item.ord_unpr).toLocaleString("ko-KR") : "—",
                    orderQuantity: item.ord_qty, fillQuantity: item.tot_ccld_qty,
                    fillPrice: Number(item.ccld_unpr) > 0 ? Number(item.ccld_unpr).toLocaleString("ko-KR") : "—",
                    remaining: (item.ccld_nyqty || ("not_ccld_qty" in item ? String(item.not_ccld_qty ?? "") : "")) || "0",
                  };
                })}
              /> : <>
              <SectionHeader
                icon={<OrderSectionIcon viewerTab={viewerTab} />}
                title="증권사 주문·체결 내역"
                subtitle="한국투자증권 실시간 체결 및 미체결 조회"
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

              <p className="mb-2 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">자동매매 접수 기록과 실제 체결 결과는 다를 수 있습니다. <span className="block md:hidden">주문을 눌러 상세 항목을 확인하세요.</span><span className="hidden md:inline">좌우로 스크롤해 상세 항목을 확인하세요.</span></p>
              <MobileOrderList
                orders={(viewerTab === "ccnl" ? krCcnl.output ?? [] : krNccs.output ?? []).map(item => {
                    const buy = item.ord_dvsn_name?.includes("매수") || ("sll_buy_dvsn_cd" in item && item.sll_buy_dvsn_cd === "02");
                    return {
                      id: item.odno, name: item.prdt_name, buy,
                      side: item.ord_dvsn_name || "주문",
                      time: viewerTab === "nccs" ? "대기 중" : formatTime(item.ccld_time),
                      price: Number(item.ord_unpr) > 0 ? `${Number(item.ord_unpr).toLocaleString()}원` : "—",
                      quantity: `주문 ${item.ord_qty || 0}주 · 체결 ${item.tot_ccld_qty || 0}주`,
                      details: [
                        { label: "주문번호", value: item.odno || "—" },
                        { label: "종목코드", value: item.pdno || "—" },
                        { label: "주문구분", value: item.ord_dvsn_name || "—" },
                        { label: "체결가", value: Number(item.ccld_unpr) > 0 ? `${Number(item.ccld_unpr).toLocaleString()}원` : "—" },
                        { label: "미체결", value: `${item.ccld_nyqty || item.not_ccld_qty || 0}주` },
                      ],
                    };
                })}
                emptyMessage={viewerTab === "ccnl" ? "금일 체결된 거래 내역이 없습니다." : "현재 미체결 주문이 없습니다."}
              />
              <div tabIndex={0} role="region" aria-label="증권사 주문 상세 표" className="hidden md:block overflow-x-auto rounded-xl border border-neutral-100 dark:border-border-subtle-dark">
                <table className="w-full text-sm text-left min-w-[600px]">
                  <TableHeader headers={[
                    { label: "주문시간 / 번호" },
                    { label: "구분" },
                    { label: "종목" },
                    { label: "주문가 / 수량", align: "text-right" },
                    { label: "체결가 / 수량", align: "text-right" },
                    { label: "미체결", align: "text-right" },
                  ]} />
                  <tbody className="divide-y divide-neutral-50 dark:divide-border-subtle-dark/40">
                    {viewerTab === "ccnl" ? (
                      krCcnl.output?.length > 0
                        ? krCcnl.output.map((item, i) => (
                            <OrderRow key={i} item={item} isNccs={false} />
                          ))
                        : <EmptyRow colSpan={6} message="금일 체결된 거래 내역이 없습니다." />
                    ) : (
                      krNccs.output?.length > 0
                        ? krNccs.output.map((item, i) => (
                            <OrderRow key={i} item={item} isNccs={true} />
                          ))
                        : <EmptyRow colSpan={6} message="금일 미체결 주문이 없습니다." />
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
                title="자동매매 계정 관리"
                subtitle="한국투자증권 API 키, 계좌번호와 월 예산을 설정합니다. 자동매매 실행은 상단에서 켜거나 끌 수 있습니다."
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
