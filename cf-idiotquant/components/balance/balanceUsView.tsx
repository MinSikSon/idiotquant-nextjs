"use client";

import { postRebalancingPreview, requestRebalancingAction } from "@/lib/features/capital/capitalAPI";
import type { RebalancingPolicy, RebalancingAction } from "@/lib/features/capital/rebalancing";
import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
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
  KoreaInvestmentOverseasPresentBalance,
  KoreaInvestmentOverseasCcnl,
  KoreaInvestmentOverseasNccs,
  KoreaInvestmentUsOrder
} from "@/lib/features/koreaInvestmentUsMarket/koreaInvestmentUsMarketSlice";
import {
  KakaoTotal, reqGetKakaoMemberList,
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
import { reqGetMyLikes, selectLikedList } from "@/lib/features/stockLikes/stockLikesSlice";
import { getQuotationsPriceDetail } from "@/lib/features/koreaInvestmentUsMarket/koreaInvestmentUsMarketAPI";

import InquireBalanceResult from "@/components/inquireBalanceResult";
import QuantRuleEditor from "@/components/balance/quantRuleEditor";
import TradingFundingPanel from "@/components/balance/tradingFundingPanel";
import { tradingCash } from "@/lib/features/capital/fundingInsights";
import TradingDesktopNav, { type TradingDesktopView } from "@/components/balance/tradingDesktopNav";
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
  const isBuy = item.sll_buy_dvsn_cd_name?.includes("매수") || item.sll_buy_dvsn_cd === "02";
  const hasPartialFill = Number(item.ft_ccld_qty || 0) > 0;

  return (
    <tr className="hover:bg-surface-muted-hover dark:hover:bg-surface-dark-card/40 transition-colors group">
      <td className="py-3.5 px-4">
        <span className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
          {formatTime(item.ord_tmd)}
        </span>
        <span className="text-xs tabular-nums text-neutral-400 block mt-0.5">No. {item.odno}</span>
      </td>
      <td className="py-3.5 px-4">
        <span className={cn(
          "px-2.5 py-1 rounded-full text-xs font-semibold uppercase tracking-wide",
          isBuy ? "bg-red-50 text-red-500 dark:bg-red-950/40" : "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400"
        )}>
          {item.sll_buy_dvsn_cd_name || (isBuy ? "매수" : "매도")}
        </span>
      </td>
      <td className="py-3.5 px-4">
        <span className="font-bold text-neutral-900 dark:text-white text-xs block">{item.prdt_name}</span>
        <span className="text-xs tabular-nums text-neutral-400 uppercase">{item.tr_mket_name || item.tr_crcy_cd}</span>
      </td>
      <td className="py-3.5 px-4 text-right tabular-nums">
        <span className="block text-xs font-bold text-neutral-700 dark:text-neutral-300">{item.ft_ord_qty || "-"}</span>
        <span className="text-xs text-neutral-400">주문</span>
      </td>
      <td className="py-3.5 px-4 text-right tabular-nums">
        {hasPartialFill ? (
          <>
            <span className="block text-xs font-semibold text-neutral-900 dark:text-white">{item.ft_ccld_qty}</span>
            <span className="text-xs font-bold text-emerald-500">체결</span>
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
          <span className="text-xs text-neutral-400">{fmtUsd(item.ft_ccld_unpr3)} 체결가</span>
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
          item.prcs_stat_name?.includes("체결") || item.prcs_stat_name?.includes("완료")
            ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/30 dark:text-emerald-400"
            : isNccs
            ? "bg-amber-50 text-amber-600 dark:bg-amber-950/30 dark:text-amber-400"
            : "bg-surface-canvas text-neutral-500 dark:bg-surface-dark-card"
        )}>
          {item.prcs_stat_name || (isNccs ? "대기" : "-")}
        </span>
      </td>
      <td className="py-3.5 px-4 text-right tabular-nums">
        <span className={cn(
          "text-xs font-semibold px-2 py-0.5 rounded-full",
          Number(item.nccs_qty || 0) > 0
            ? "bg-amber-50 text-amber-600 dark:bg-amber-950/30"
            : "text-neutral-400"
        )}>
          {item.nccs_qty || 0}주
        </span>
      </td>
    </tr>
  );
}

// =========================================================================
// 메인 컴포넌트
// =========================================================================
export function BalanceUsView({ countryToggle, compactDesktop = false }: { countryToggle?: React.ReactNode; compactDesktop?: boolean }) {
  const { data: session, status } = useSession();
  const dispatch = useAppDispatch();
  const router = useRouter();

  const kiBalance = useAppSelector(getKoreaInvestmentUsMaretPresentBalance) as KoreaInvestmentOverseasPresentBalance;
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
  const [usLikeMetrics, setUsLikeMetrics] = useState<Record<string, { per?: number; pbr?: number; eps?: number; bps?: number }>>({});
  const metricsFetchedRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const tickers = new Set<string>();
    (usLikedList ?? []).forEach((l: any) => { if (l?.ticker) tickers.add(String(l.ticker)); });
    (usCapital?.stock_list ?? []).forEach((s: any) => { if (s?.group_id === "__likes__" && s?.symbol) tickers.add(String(s.symbol)); });
    const todo = [...tickers].filter(t => !metricsFetchedRef.current.has(t));
    if (todo.length === 0) return;
    let cancelled = false;
    const num = (v: any) => { const n = Number(v); return (v != null && v !== "" && Number.isFinite(n)) ? n : undefined; };
    (async () => {
      const limit = 3;
      for (let i = 0; i < todo.length; i += limit) {
        const batch = todo.slice(i, i + limit);
        const results = await Promise.all(batch.map(async (t) => {
          metricsFetchedRef.current.add(t);
          try {
            const res = await getQuotationsPriceDetail(t);
            const o = res?.output ?? {};
            return [t, { per: num(o.perx), pbr: num(o.pbrx), eps: num(o.epsx), bps: num(o.bpsx) }] as const;
          } catch { return [t, {}] as const; }
        }));
        if (cancelled) return;
        setUsLikeMetrics(prev => { const next = { ...prev }; for (const [t, m] of results) next[t] = m; return next; });
      }
    })();
    return () => { cancelled = true; };
  }, [usLikedList, usCapital]);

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
      addToast("success", `미국 자동매매가 ${next ? "활성화" : "비활성화"}되었습니다.`);
    } catch {
      addToast("error", "자동매매 상태 변경에 실패했습니다.");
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
    dispatch(reqGetKakaoMemberList());
    dispatch(reqGetMyLikes());
  }, [session, status, dispatch, router]);

  // 트레이딩 조건(quant_rule) 로드
  useEffect(() => {
    if (balanceKey && balanceKey !== "undefined") {
      dispatch(reqGetUsQuantRule(balanceKey));
      dispatch(reqFetchTradingStatus({ country: "US", key: balanceKey }));
    }
  }, [balanceKey, dispatch]);

  // 조건 저장 결과 토스트
  useEffect(() => {
    if (usQuantRule?.saveState === "fulfilled") addToast("success", "트레이딩 조건이 저장되었습니다.");
    else if (usQuantRule?.saveState === "rejected") addToast("error", "조건 저장에 실패했습니다.");
  }, [usQuantRule?.saveState]);

  useEffect(() => {
    if (!balanceKey || balanceKey === "undefined") return;
    // 같은 키로 이미 조회했으면 재조회하지 않음 (URL 동기화/재렌더로 인한 불필요한 반복 refresh 방지)
    if (fetchedKeyRef.current === balanceKey) return;
    fetchedKeyRef.current = balanceKey;
    fetchAll(balanceKey);
  }, [balanceKey]);

  useEffect(() => {
    const states = [usCapitalPlusAll?.state, usCapitalPlusOne?.state, usCapitalMinusAll?.state, usCapitalMinusOne?.state, usCapitalResetAll?.state, usCapitalResetOne?.state];
    if (states.some(s => s === "fulfilled")) {
      dispatch(reqGetUsCapital(balanceKey));
      addToast("success", "토큰 잔액이 업데이트되었습니다.");
    }
  }, [usCapitalPlusAll?.state, usCapitalPlusOne?.state, usCapitalMinusAll?.state, usCapitalMinusOne?.state, usCapitalResetAll?.state, usCapitalResetOne?.state]);

  useEffect(() => {
    if (kiBalance.state === "fulfilled") setLastUpdated(new Date());
  }, [kiBalance.state]);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      if (balanceKey) { dispatch(reqGetOverseasStockTradingInquirePresentBalance(balanceKey)); dispatch(reqGetUsCapital(balanceKey)); }
    }, 30000);
    return () => clearInterval(interval);
  }, [autoRefresh, balanceKey, dispatch]);

  // 그룹 작업 완료 시 capital 재조회
  useEffect(() => {
    if (usGroupOp?.state === "fulfilled") {
      dispatch(reqGetUsCapital(balanceKey));
    }
  }, [usGroupOp?.state]);

  // 그룹 작업 실패 시 사유 노출 (모바일에서 원인 확인용)
  useEffect(() => {
    if (usGroupOp?.state === "rejected") {
      addToast("error", usGroupOp.error || "종목 작업에 실패했습니다.");
    }
  }, [usGroupOp?.state]);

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
    addToast("success", "그룹의 적립 예산을 균등 분배했습니다.");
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
  const doSaveQuantRule = (rule: any) => dispatch(reqPostUsQuantRule({ key: balanceKey, rule }));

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

  if (kiBalance.state === "rejected") {
    return (
      <div className="h-[70vh] flex flex-col items-center justify-center text-center p-6">
        <div className="p-5 bg-red-50 dark:bg-red-900/20 rounded-2xl mb-4">
          <AlertCircle className="w-10 h-10 text-red-500" />
        </div>
        <h2 className="text-xl font-semibold mb-2 dark:text-white">미국 계좌 조회 권한 없음</h2>
        <p className="text-sm text-neutral-500 mb-5 max-w-xs">해외 주식 API 권한 또는 접근 토큰을 확인해 주세요.</p>
        <button
          onClick={handleRefresh}
          className="flex items-center gap-2 px-4 py-2 bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold rounded-xl"
        >
          <RefreshCw size={13} /> 다시 시도
        </button>
        {countryToggle && <div className="mt-5">{countryToggle}</div>}
      </div>
    );
  }

  // 섹션 네비게이션 — 8개를 4개로 묶는다(국내 화면과 같은 기준). "내 돈이 지금 어떤가"(자산)와
  // "기계가 뭘 하고 있나"(자동매매)를 가른다. 각 항목은 묶음의 첫 패널로 스크롤한다.
  const filledOrders = kiCcnl.orderQuery?.accountKey === balanceKey ? kiCcnl.output ?? [] : [];
  const pendingOrders = kiNccs.orderQuery?.accountKey === balanceKey ? kiNccs.output ?? [] : [];
  const activeOrderQuery = viewerTab === "ccnl" ? kiCcnl : kiNccs;
  const navSections: NavSection[] = [
    { id: "section-kpi", label: "자산", icon: <Wallet size={14} /> },
    ...(hasCapital ? [{ id: "section-stocks", label: "자동매매", icon: <Bot size={14} /> }] : []),
    { id: "section-orders", label: compactDesktop ? "주문내역" : "해외주문", icon: <ClipboardList size={14} /> },
    { id: "section-account", label: "계정", icon: <KeyRound size={14} /> },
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
      scrollLabel={isMaster ? `미국 · ${(Array.isArray(kakaoMemberList?.list)
        ? kakaoMemberList.list.find((item: { key: string | number; value?: { nickname?: string } }) => String(item.key) === balanceKey)?.value?.nickname
        : undefined) || balanceKey}` : "미국"}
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
          compactDesktop={compactDesktop}
        />
      }
      orderNotice={session?.user?.id && balanceKey && (
        <TradingOrderReviewBanner key={`${session.user.id}:${balanceKey}`} country="US" account={balanceKey} />
      )}
      navSections={navSections}
      mobileTab={mobileTab}
      onMobileTabChange={setMobileTab}
      breadcrumb={
        <span className="flex items-center gap-1.5 text-xs font-semibold text-neutral-400 flex-wrap">
          <span className="flex items-center gap-1">
            <Globe size={12} />
            해외 투자
          </span>
          <ChevronRight size={11} className="text-neutral-300 dark:text-neutral-600" />
          <span className="flex items-center gap-1 text-neutral-900 dark:text-neutral-100 bg-neutral-100 dark:bg-neutral-800/20 px-2 py-0.5 rounded-md">
            <Building2 size={11} />미국(US)
          </span>
        </span>
      }
      title="미국 포트폴리오"
      headerExtra={
        <>
          {/* 상태를 모를 때(null) 버튼을 아예 빼면, 조회가 끝나는 몇 초 뒤 헤더에 버튼이
              불쑥 끼어들며 레이아웃이 밀린다. 자리는 처음부터 지키고 비활성으로만 둔다. */}
          <button
            onClick={handleToggleTrading}
            disabled={tradingStatus.state === "pending" || tradingStatus.US === null}
            title={tradingStatus.US === null ? "자동매매 상태 확인 중" : tradingStatus.US ? "자동매매 비활성화" : "자동매매 활성화"}
            className={cn(
              "flex min-h-11 shrink-0 items-center gap-1 px-2 py-2 md:gap-1.5 md:px-3 rounded-[var(--radius-control)] text-sm font-semibold border transition-colors",
              tradingStatus.US
                ? "bg-neutral-100 dark:bg-neutral-800/30 text-neutral-900 dark:text-neutral-100 border-neutral-300 dark:border-neutral-600/40"
                : "bg-surface-card dark:bg-surface-dark-card text-neutral-400 border-neutral-200 dark:border-border-subtle-dark hover:border-neutral-400",
              (tradingStatus.state === "pending" || tradingStatus.US === null) && "opacity-60 cursor-not-allowed"
            )}
          >
            <Power size={13} className={tradingStatus.US ? "text-neutral-900 dark:text-neutral-100" : ""} />
            {tradingStatus.US === null ? "자동매매" : tradingStatus.US ? "자동매매 ON" : "자동매매 OFF"}
          </button>
          {exRate > 0 && (
            <div className="flex shrink-0 items-center gap-2 py-1 sm:bg-white sm:dark:bg-surface-dark-card sm:px-3 sm:py-2 sm:rounded-xl sm:border sm:border-neutral-200 sm:dark:border-border-subtle-dark">
              <span className="text-xs font-semibold text-neutral-400 uppercase tracking-wider flex items-center gap-1.5"><ArrowLeftRight size={12} aria-hidden="true" />고시환율</span>
              <span className="text-sm tabular-nums font-semibold text-neutral-900 dark:text-neutral-100">
                {exRate.toLocaleString()}원
              </span>
            </div>
          )}
        </>
      }
      sections={[
        {
          id: "section-kpi",
          node: (
            <div data-asset-summary>
              <section id="section-kpi" className="grid grid-cols-2 lg:grid-cols-4 gap-1.5 md:gap-3 animate-in fade-in slide-in-from-bottom-2 duration-400">
                <UsdKpiCard
                  label="총 자산 (USD)"
                  mainValue={isFirstLoad ? null : fmtUsd(totalAssetUsd)}
                  mainColor="text-neutral-900 dark:text-neutral-100"
                  subLabel="원화 평가액"
                  subValue={isFirstLoad ? null : fmtKrw(totalAssetKrw)}
                  icon={<BarChart3 size={15} />}
                  loading={isFirstLoad}
                />
                <UsdKpiCard
                  label="외화 예수금 (USD)"
                  mainValue={isFirstLoad ? null : fmtUsd(depositUsd)}
                  subLabel="익일 출금 가능"
                  subValue={isFirstLoad ? null : fmtUsd(nxdyFrcrDrwg)}
                  icon={<Wallet size={15} />}
                  loading={isFirstLoad}
                />
                <UsdKpiCard
                  label="주식 평가총액"
                  mainValue={isFirstLoad ? null : fmtUsd(stockEvalUsd)}
                  subLabel="원화 환산액"
                  subValue={isFirstLoad ? null : fmtKrw(stockEvalKrw)}
                  icon={<TrendingUp size={15} />}
                  loading={isFirstLoad}
                />
                <UsdKpiCard
                  label="총 수익률"
                  mainValue={isFirstLoad ? null : `${isPnlPositive ? "▲ +" : "▼ "}${totalPnlRate.toFixed(2)}%`}
                  mainColor={pnlValueColor(isPnlPositive)}
                  subLabel="손익 합계"
                  subValue={isFirstLoad ? null : fmtKrw(totalPnlKrw)}
                  subColor={pnlValueColor(isPnlPositive)}
                  icon={<PnlIcon positive={isPnlPositive} />}
                  loading={isFirstLoad}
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
                      icon={<Banknote size={13} />}
                      label="매입원금 (USD)"
                      value={fmtUsd(pchsAmtUsd)}
                      valueClass="text-neutral-700 dark:text-neutral-300"
                    />
                    <MetricChip
                      icon={<ArrowUpFromLine size={13} />}
                      label="출금 가능 (USD)"
                      value={fmtUsd(wdrwPsblUsd)}
                      valueClass="text-emerald-500"
                    />
                    <MetricChip
                      icon={<ArrowDownToLine size={13} />}
                      label="금일 매수 (USD)"
                      value={fmtUsd(frcr_buy_smtl)}
                      valueClass="text-rose-400"
                    />
                    <MetricChip
                      icon={<ArrowUpFromLine size={13} />}
                      label="금일 매도 (USD)"
                      value={fmtUsd(frcr_sll_smtl)}
                      valueClass="text-neutral-900 dark:text-neutral-100"
                    />
                    <MetricChip
                      icon={<ArrowLeftRight size={13} />}
                      label="금일 순매수"
                      value={fmtUsd(frcr_buy_smtl - frcr_sll_smtl)}
                      valueClass={(frcr_buy_smtl - frcr_sll_smtl) >= 0 ? "text-rose-500" : "text-emerald-600 dark:text-emerald-400"}
                    />
                    {cmaEvluAmtUs > 0 && (
                      <MetricChip
                        icon={<Coins size={13} />}
                        label="CMA 평가 (KRW)"
                        value={fmtKrw(cmaEvluAmtUs)}
                        valueClass="text-neutral-700 dark:text-neutral-300"
                      />
                    )}
                    {positions.length > 0 && (
                      <MetricChip
                        icon={<Layers size={13} />}
                        label="보유 종목 수"
                        value={`${positions.length}종목`}
                        valueClass="text-neutral-700 dark:text-neutral-300"
                      />
                    )}
                    {positions.length > 0 && totalAssetKrw > 0 && (
                      <MetricChip
                        icon={<PieChart size={13} />}
                        label="주식 비중"
                        value={`${stockWeight.toFixed(1)}%`}
                        valueClass="text-neutral-700 dark:text-neutral-300"
                      />
                    )}
                    {totLoanAmtUs > 0 && (
                      <MetricChip
                        icon={<Landmark size={13} />}
                        label="대출 잔고 (KRW)"
                        value={fmtKrw(totLoanAmtUs)}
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
                isUs={true}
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
            <SectionPanel id="section-conditions" summary="계좌 기본 조건·예산 설정" hasError={usQuantRule.state === "rejected" || usQuantRule.saveState === "rejected"}>
              {conditions}
            </SectionPanel>
          ) : null,
        },
        {
          id: "section-activity",
          tab: "section-stocks",
          node: hasCapital && !compactDesktop ? (
            <SectionPanel id="section-activity" summary="자동매매 실행·주문 접수 기록" hasError={usActivity.state === "rejected"}>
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
                    time: formatTime(item.ord_tmd), market: item.tr_mket_name || item.tr_crcy_cd,
                    orderPrice: Number(item.ft_ord_unpr3) > 0 ? fmtUsd(item.ft_ord_unpr3) : "—",
                    orderQuantity: item.ft_ord_qty, fillQuantity: item.ft_ccld_qty,
                    fillPrice: Number(item.ft_ccld_unpr3) > 0 ? fmtUsd(item.ft_ccld_unpr3) : "—",
                    fillAmount: Number(item.ft_ccld_amt3) > 0 ? fmtUsd(item.ft_ccld_amt3) : "—",
                    remaining: item.nccs_qty || "0",
                    status: item.prcs_stat_name || (Number(item.ft_ccld_qty) > 0 && viewerTab === "nccs" ? "부분 체결" : viewerTab === "nccs" ? "대기 중" : "—"),
                  };
                })}
              /> : <>
              <SectionHeader
                icon={<OrderSectionIcon viewerTab={viewerTab} />}
                title="증권사 주문·체결 내역"
                subtitle="한국투자증권 미국 주식 체결 및 미체결 조회"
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

              <p className="mb-2 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">자동매매 접수 기록과 실제 체결 결과는 다를 수 있습니다. <span className="block md:hidden">주문을 눌러 상세 항목을 확인하세요.</span><span className="hidden md:inline">좌우로 스크롤해 상세 항목을 확인하세요.</span></p>
              <MobileOrderList
                orders={(viewerTab === "ccnl" ? kiCcnl.output ?? [] : kiNccs.output ?? []).map(item => {
                    const buy = item.sll_buy_dvsn_cd_name?.includes("매수") || item.sll_buy_dvsn_cd === "02";
                    return {
                      id: item.odno, name: item.prdt_name, buy,
                      side: item.sll_buy_dvsn_cd_name || (buy ? "매수" : "매도"),
                      time: formatTime(item.ord_tmd),
                      price: Number(item.ft_ord_unpr3) > 0 ? fmtUsd(item.ft_ord_unpr3) : "—",
                      quantity: `주문 ${item.ft_ord_qty || 0}주 · 체결 ${item.ft_ccld_qty || 0}주`,
                      details: [
                        { label: "주문번호", value: item.odno || "—" },
                        { label: "시장 · 통화", value: [item.tr_mket_name, item.tr_crcy_cd].filter(Boolean).join(" · ") || "—" },
                        { label: "체결가", value: Number(item.ft_ccld_unpr3) > 0 ? fmtUsd(item.ft_ccld_unpr3) : "—" },
                        { label: "체결금액", value: Number(item.ft_ccld_amt3) > 0 ? fmtUsd(item.ft_ccld_amt3) : "—" },
                        { label: "처리상태", value: item.prcs_stat_name || (viewerTab === "nccs" ? "대기" : "—") },
                        { label: "미체결", value: `${item.nccs_qty || 0}주` },
                      ],
                    };
                })}
                emptyMessage={viewerTab === "ccnl" ? "금일 체결된 거래 내역이 없습니다." : "현재 미체결 주문이 없습니다."}
              />
              <div tabIndex={0} role="region" aria-label="증권사 주문 상세 표" className="hidden md:block overflow-x-auto rounded-xl border border-neutral-100 dark:border-border-subtle-dark">
                <table className="w-full text-sm text-left min-w-[860px]">
                  <TableHeader headers={[
                    { label: "주문시각 / 번호" },
                    { label: "구분" },
                    { label: "종목 / 시장" },
                    { label: "주문수량", align: "text-right" },
                    { label: "체결수량", align: "text-right" },
                    { label: "주문가 / 체결가", align: "text-right" },
                    { label: "체결금액", align: "text-right" },
                    { label: "처리상태", align: "text-center" },
                    { label: "미체결", align: "text-right" },
                  ]} />
                  <tbody className="divide-y divide-neutral-50 dark:divide-border-subtle-dark/40">
                    {viewerTab === "ccnl" ? (
                      kiCcnl.output?.length > 0
                        ? kiCcnl.output.map((item, i) => (
                            <OverseasOrderRow key={i} item={item} isNccs={false} />
                          ))
                        : <EmptyRow colSpan={9} message="금일 해외 체결 내역이 없습니다." />
                    ) : (
                      kiNccs.output?.length > 0
                        ? kiNccs.output.map((item, i) => (
                            <OverseasOrderRow key={i} item={item} isNccs={true} />
                          ))
                        : <EmptyRow colSpan={9} message="현재 미체결 해외 주문이 없습니다." />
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
