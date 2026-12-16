'use client';

import { useLoadWatchlist } from "@/lib/features/stockLikes/useLoadWatchlist";
import { useClientQuery } from "@/lib/utils/clientQuery";
import { useLocale, useTranslations } from "next-intl";
import { PageSearch } from "@/components/page-search";
import * as Popover from '@radix-ui/react-popover';
import {
  useState,
  Suspense,
  useMemo,
  useRef,
  useCallback,
  useEffect,
  useLayoutEffect,
  useSyncExternalStore,
  type ReactNode,
  memo,
  startTransition
} from 'react';
import { flushSync } from 'react-dom';
import { useSearchParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useViewAsUser } from '@/lib/viewAsUser';
import Link from 'next/link';
import { selectLikedList, selectTogglePending, selectLikesState, reqGetMyLikes, reqToggleLike, WATCHLIST_MARKET_LIMIT } from '@/lib/features/stockLikes/stockLikesSlice';
import dynamic from 'next/dynamic';
import { useAppSelector, useAppDispatch } from '@/lib/hooks';
import { useStockSearch } from '@/app/(search)/search/hooks/useStockSearch';
import {
  AlertCircle, Loader2, CheckCircle,
  Heart, ChevronDown, FileText, Plus, GitCompareArrows, X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { PageHeader, PAGE_WIDTH, PAGE_ACTION_CLS, PAGE_PRIMARY_ACTION_CLS } from '@/components/pageHeader';
import { FinancialDataEvidence } from '@/components/financial-data-evidence';
import { VerdictEvidence } from './components/VerdictEvidence';
import { AnalysisConclusion } from './components/AnalysisConclusion';
import { ChapterWidgets, type ChapterSummary, type Pane } from './components/ChapterWidgets';
import { revenueTrend } from '@/lib/research/revenueTrend';
import { AssumptionSliders } from './components/AssumptionSliders';
import { PriceFairTrend } from './components/PriceFairTrend';
import { analysisConclusion } from '@/lib/research/analysisConclusion';
import { valuationModels } from '@/lib/utils/valuationModels';
import { valuationSummary } from '@/lib/utils/valuationSummary';
import { evidenceResult, krVerdictEvidence, usVerdictEvidence } from '@/lib/research/verdictEvidence';
import FinancialFreshnessNotice from '@/components/financial-freshness';
import { analysisFinancialPeriods } from '@/lib/utils/financialFreshness';
import { usAnalysisAvailability } from '@/lib/utils/usAnalysisAvailability';
import { resolveStockSearchInput } from '@/lib/utils/stockSearchInput';
import { StockLogo } from '@/components/stockLogo';
import { analysisHref, comparisonHref, completeWatchRequest, matchesWatchStock, PENDING_WATCH_KEY, readPendingWatch, screenerReturnPath } from '@/lib/investmentFlow';
import { useToast, ToastContainer } from '@/components/ui/toast';
import { addEtfHoldings, readEtfDraft, subscribeToEtfDraft } from '@/lib/features/communityEtfs/draft';
import { buildKrBars, buildUsBars, fmtEok, fmtUsd } from '@/app/(search)/search/components/financialBarsData';
import styles from './analyze.module.css';
import { AnalysisLoginPrompt } from './components/AnalysisLoginPrompt';
import { BuildGap, BuildGapSummary, useBuildGap } from './components/BuildGap';
import { MetricComparison } from './components/MetricComparison';
import type { ConditionId } from '@/app/(screener)/screener/build';
import { useFinancialLabels } from '@/i18n/financial-labels';
import { parseStockKey } from '@/lib/utils/newsletterValuation';

const ANALYZE_WIDTH = cn(PAGE_WIDTH.data, styles.container);
const ANALYZE_ACTION_CLS = "whitespace-nowrap md:px-2.5 md:text-sm";
const DESKTOP_ANALYZE_ACTION_CLS = "service-button navigation-action";

// =========================================================================
// Dynamic imports
// Keep SSR enabled here. next-on-pages can corrupt the empty server loader
// emitted for ssr: false when deduplicating Webpack modules.
// =========================================================================
const StockCard = dynamic(
  () => import('@/app/(search)/search/components/StockCard').then(mod => ({ default: mod.StockCard })),
  { loading: () => <StockCardSkeleton /> }
);

const StockMetrics = dynamic(
  () => import('@/app/(search)/search/components/StockMetrics').then(mod => ({ default: mod.StockMetrics })),
  { loading: () => <MetricsSkeleton /> }
);

const ValuationSection = dynamic(
  () => import('@/app/(search)/search/components/ValuationSection').then(mod => ({ default: mod.ValuationSection })),
  { loading: () => <ValuationSkeleton /> }
);

// loading 이 없으면 next/dynamic 이 Suspense 경계를 만들지 않아, 처음 불러오는 동안 화면 전체가
// 페이지의 "여는 중" 문구로 바뀌고 스크롤이 맨 위로 튄다. 그래서 아래 모두에 loading 을 준다.
const DelistingRisk = dynamic(
  () => import('@/app/(analyze)/analyze/components/DelistingRisk').then(mod => ({ default: mod.DelistingRisk })),
  { loading: () => null }
);

const UsDelistingRisk = dynamic(
  () => import('@/app/(analyze)/analyze/components/UsDelistingRisk').then(mod => ({ default: mod.UsDelistingRisk })),
  { loading: () => null }
);

const FinancialTables = dynamic(
  () => import('@/app/(search)/search/components/FinancialTables'),
  { loading: () => null }
);

const FinnhubTable = dynamic(
  () => import('@/app/(search)/search/components/FinnhubTable'),
  { loading: () => null }
);

const FinancialBars = dynamic(
  () => import('@/app/(search)/search/components/FinancialBars').then(mod => ({ default: mod.FinancialBars })),
  { loading: () => null }
);

import { krStockDisplayName } from "@/lib/utils/krStockNames";
import { useUsStockDirectory, usStockDisplayName } from "@/lib/utils/usStockNames";
import { useStockDirectory } from '@/lib/utils/useStockDirectory';

import {
  calculateKrNcavRatio, calculateKrNcavValue,
  calculateUsNcavRatio, calculateUsNcavValue,
  getKrSRIMTargetPrice,
  calculateUsSRIM,
} from '@/lib/utils/financeCalc';

// =========================================================================
// 스켈레톤 컴포넌트
// =========================================================================
const StockCardSkeleton = memo(() => (
  <div className="w-full bg-surface-card dark:bg-surface-dark-card rounded-2xl border border-neutral-200 dark:border-border-subtle-dark overflow-hidden animate-pulse">
    <div className="h-[3px] w-full bg-neutral-200 dark:bg-surface-dark-muted" />
    <div className="p-5 space-y-4">
      <div className="flex items-center gap-4">
        <div className="w-[52px] h-[52px] bg-surface-canvas dark:bg-surface-dark-canvas rounded-2xl border border-neutral-100 dark:border-border-subtle-dark shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="flex justify-between">
            <div className="h-4 bg-neutral-200 dark:bg-surface-dark-muted rounded w-2/3" />
            <div className="h-6 w-10 bg-neutral-200 dark:bg-surface-dark-muted rounded-lg" />
          </div>
          <div className="h-3 bg-neutral-200 dark:bg-surface-dark-muted rounded w-1/3" />
          <div className="h-6 bg-neutral-200 dark:bg-surface-dark-muted rounded w-1/2 mt-1" />
        </div>
      </div>
      <div className="h-10 bg-surface-canvas dark:bg-surface-dark-canvas rounded-xl border border-neutral-100 dark:border-border-subtle-dark" />
    </div>
    <div className="px-5 pb-4">
      <div className="h-[68px] bg-surface-canvas dark:bg-surface-dark-canvas rounded-xl border border-neutral-100 dark:border-border-subtle-dark" />
    </div>
    <div className="border-t border-neutral-100 dark:border-border-subtle-dark px-4 py-2 flex justify-end">
      <div className="h-5 w-28 bg-neutral-200 dark:bg-surface-dark-muted rounded-md" />
    </div>
  </div>
));
StockCardSkeleton.displayName = 'StockCardSkeleton';

const MetricsSkeleton = memo(() => (
  <div className="w-full h-[380px] bg-surface-card dark:bg-surface-dark-card rounded-2xl border border-neutral-200 dark:border-border-subtle-dark animate-pulse p-6">
    <div className="h-5 bg-neutral-200 dark:bg-surface-dark-card rounded w-1/3 mb-5" />
    <div className="grid grid-cols-2 gap-3">
      {[...Array(6)].map((_, i) => (
        <div key={i} className="p-4 bg-surface-canvas dark:bg-surface-dark-card/50 rounded-xl space-y-2">
          <div className="h-3 bg-neutral-200 dark:bg-surface-dark-elevated rounded w-1/2" />
          <div className="h-5 bg-neutral-200 dark:bg-surface-dark-elevated rounded w-3/4" />
        </div>
      ))}
    </div>
  </div>
));
MetricsSkeleton.displayName = 'MetricsSkeleton';

const ValuationSkeleton = memo(() => (
  <div className="w-full h-[280px] bg-surface-card dark:bg-surface-dark-card rounded-2xl animate-pulse p-6">
    <div className="h-5 bg-neutral-200 dark:bg-surface-dark-card rounded w-1/3 mb-5" />
    <div className="space-y-3">
      {[...Array(3)].map((_, i) => <div key={i} className="h-14 bg-neutral-200 dark:bg-surface-dark-card rounded-xl" />)}
    </div>
  </div>
));
ValuationSkeleton.displayName = 'ValuationSkeleton';

// 실제 화면과 같은 구성·높이로 자리를 잡는다. 모양이 다르면 데이터가 도착할 때 화면이 재배치된다.
const ResultSkeleton = memo(() => (
  <div className="space-y-5 animate-in fade-in duration-300">
    {/* 종합 판단 (레이블 + 결론 + 체크 4개) */}
    <div className="rounded-2xl border border-neutral-200 dark:border-border-subtle-dark bg-surface-card dark:bg-surface-dark-card p-5 sm:p-6 animate-pulse">
      <div className="h-2.5 w-44 bg-neutral-200 dark:bg-surface-dark-muted rounded mb-3" />
      <div className="h-4 w-2/3 bg-neutral-200 dark:bg-surface-dark-muted rounded" />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3.5">
        {[...Array(4)].map((_, i) => <div key={i} className="h-9 rounded-xl bg-surface-canvas dark:bg-surface-dark-canvas border border-neutral-100 dark:border-border-subtle-dark" />)}
      </div>
    </div>
    <StockCardSkeleton />
  </div>
));
ResultSkeleton.displayName = 'ResultSkeleton';

// 작은 화면의 탭과 데스크톱 열 제목이 같은 항목을 사용한다.
const DETAIL_TAB_KEYS = ['strategy', 'metrics', 'risk', 'financials'] as const;
type DetailTab = typeof DETAIL_TAB_KEYS[number];
const REVIEW_TABS = ['risk', 'strategy', 'metrics'] as const;
const FINANCIAL_SUMMARY_ROWS = new Set(['매출액', '영업이익', '당기순이익', '순이익', '영업활동']);

const DESKTOP_ANALYSIS = '(min-width: 1024px)';
const subscribeToDesktopAnalysis = (onChange: () => void) => {
  const query = window.matchMedia(DESKTOP_ANALYSIS);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};
const getDesktopAnalysis = () => window.matchMedia(DESKTOP_ANALYSIS).matches;
const getServerDesktopAnalysis = () => false;
const subscribeToHydration = () => () => {};
const getHydrated = () => true;
const getServerHydrated = () => false;
const EMPTY_TICKERS: string[] = [];

/**
 * 작은 화면의 판(전체 화면)을 위젯 자리 `origin` 에서 키우거나(closing=false) 그 자리로 줄인다.
 * 판이 없으면 false. 움직임을 줄인 설정이나 위젯이 없으면 바로 열고 닫는다(닫을 때는 done 을 부르지 않는다).
 */
const paneElement = (pane: Pane) => document.getElementById(pane === 'cover' ? 'chapter-cover' : `chapter-${pane}`);

function zoomPane(pane: Pane, origin: HTMLElement | null, closing: boolean, done?: () => void) {
  const element = paneElement(pane);
  if (!element) return false;
  if (!closing) element.scrollTop = 0;
  if (!origin?.isConnected || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return !closing;
  const r = origin.getBoundingClientRect();
  const frames = [
    { clipPath: `inset(${r.top}px ${window.innerWidth - r.right}px ${window.innerHeight - r.bottom}px ${r.left}px round 16px)` },
    { clipPath: 'inset(0px 0px 0px 0px round 0px)' },
  ];
  const motion = element.animate(closing ? frames.reverse() : frames, { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)', fill: closing ? 'forwards' : 'none' });
  // 닫을 때는 줄어든 모양을 붙잡아 둔 채 판을 숨기고, 다음에 열 때 남지 않게 지운다.
  if (closing) motion.onfinish = () => { done?.(); motion.cancel(); };
  return true;
}

const PULL_CLOSE = 120;

/**
 * 판이 맨 위에 있을 때 아래로 끌면 판이 손을 따라 내려오고, PULL_CLOSE 넘게 끌고 놓으면 아래로 빠지며 닫힌다.
 * 덜 끌면 제자리로 돌아온다. 위로 끌거나 옆으로 미는 손짓은 그대로 스크롤에 맡긴다. 떼어 내는 함수를 돌려준다.
 */
function pullToClose(pane: Pane, close: () => void) {
  const element = paneElement(pane);
  if (!element) return () => {};
  const hint = document.getElementById('pane-pull-hint');
  let start: { x: number; y: number } | null = null;
  let pull = 0;
  let pulling = false;
  const onStart = (event: TouchEvent) => {
    const touch = event.touches[0];
    start = event.touches.length === 1 && element.scrollTop <= 0 ? { x: touch.clientX, y: touch.clientY } : null;
    pull = 0;
    pulling = false;
  };
  const onMove = (event: TouchEvent) => {
    if (!start) return;
    const dx = event.touches[0].clientX - start.x, dy = event.touches[0].clientY - start.y;
    if (!pulling) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (dy <= 0 || Math.abs(dx) > dy) { start = null; return; }
      pulling = true;
      element.dataset.pulling = '';
    }
    event.preventDefault();
    pull = Math.max(0, dy);
    element.style.translate = `0 ${pull}px`;
    hint?.toggleAttribute('data-ready', pull >= PULL_CLOSE);
  };
  const onEnd = (event: TouchEvent) => {
    start = null;
    if (!pulling) return;
    pulling = false;
    const closing = event.type === 'touchend' && pull >= PULL_CLOSE;
    const motion = element.animate([{ translate: `0 ${pull}px` }, { translate: closing ? '0 100%' : '0 0' }],
      { duration: 200, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' });
    element.style.translate = '';
    motion.onfinish = () => {
      if (closing) close();
      delete element.dataset.pulling;
      hint?.removeAttribute('data-ready');
      motion.cancel();
    };
  };
  element.addEventListener('touchstart', onStart, { passive: true });
  element.addEventListener('touchmove', onMove, { passive: false });
  element.addEventListener('touchend', onEnd);
  element.addEventListener('touchcancel', onEnd);
  return () => {
    element.removeEventListener('touchstart', onStart);
    element.removeEventListener('touchmove', onMove);
    element.removeEventListener('touchend', onEnd);
    element.removeEventListener('touchcancel', onEnd);
  };
}

function AnalysisSection({ tab, desktop, open, onClose, aside, children }: {
  tab: DetailTab;
  desktop: boolean;
  /** 작은 화면에서 이 장을 펼쳐 보이는 중인지. 접힌 장은 위젯 아래에 숨겨 둔다. */
  open?: boolean;
  onClose?: () => void;
  /** 데스크톱 열 제목 줄 오른쪽에 두는 조작. 카드 시작 높이를 네 열이 맞추게 한다. */
  aside?: ReactNode;
  children: ReactNode;
}) {
  const t = useTranslations("analysis");
  const titleId = `analysis-${tab}-title`;
  if (desktop) return (
    <section className={styles.analysisSection} aria-labelledby={titleId}>
      <div className={styles.sectionHead}>
        <h2 id={titleId} className={styles.sectionTitle}>
          <span className={styles.chapterNode}>{DETAIL_TAB_KEYS.indexOf(tab) + 1}</span>
          {t(tab)}
        </h2>
        {aside}
      </div>
      <div className={styles.columnScroll} role="region" aria-labelledby={titleId} tabIndex={0}>{children}</div>
    </section>
  );
  // 작은 화면은 위젯에서 고른 장 하나만 판으로 펼친다. 숨긴 장도 그려 둬 다시 열 때 읽던 상태가 남는다.
  return (
    <section id={`chapter-${tab}`} data-chapter={tab} className={styles.chapter} aria-labelledby={titleId} hidden={!open}>
      <h2 id={titleId} className={styles.chapterTitle}>
        <span className={styles.paneGrab} aria-hidden="true" />
        <span className={styles.chapterNode}>{DETAIL_TAB_KEYS.indexOf(tab) + 1}</span>
        {t(tab)}
        <button type="button" onClick={onClose} aria-label={t('closeChapter')} className={styles.paneClose}><X size={18} aria-hidden="true" /></button>
      </h2>
      {children}
    </section>
  );
}

// =========================================================================
// 종합 판단 — 지표 값에서 문장과 색을 생성한다.
// 나열된 지표만 보고 사용자가 결론을 직접 계산하게 두지 않는 것이 목적이다.
// 조건이 나쁠 때도 초록 배너가 나오면 배너 자체를 아무도 믿지 않게 되므로,
// 충족 개수에 따라 톤(초록 / 중립 / 경고)이 반드시 갈리게 한다.
// =========================================================================
interface VerdictMetrics { ncavMultiple: number | null; pbr: number; per: number; roe: number | null }

// 주요 지표의 값과 계산식, 저평가 판정 기준을 같은 위치에 표시한다.
const VERDICT_LABELS = { ncav: "NCAV", pbr: "PBR", per: "PER", roe: "ROE" } as const;
const VERDICT_BASES = { ncav: "ncavBasis", pbr: "pbrBasis", per: "perBasis", roe: "roeBasis" } as const;
const VERDICT_CHECKS: {
  label: keyof typeof VERDICT_LABELS;
  criterion: "minimumNcav" | "pbrRange" | "perRange" | "minimumRoe";
  test: (m: VerdictMetrics) => boolean;
  value: (m: VerdictMetrics) => string;
  /** 막대 눈금. 0~max 위에 기준을 만족하는 구간(zone)과 기준값(mark)을 그린다. */
  gauge: { amount: (m: VerdictMetrics) => number | null; max: number; zone: [number, number]; mark: number };
}[] = [
  {
    label: 'ncav',
    criterion: 'minimumNcav',
    test: m => m.ncavMultiple !== null && m.ncavMultiple >= 1,
    value: m => m.ncavMultiple !== null ? `${m.ncavMultiple.toFixed(2)}x` : '—',
    gauge: { amount: m => m.ncavMultiple, max: 2, zone: [1, 2], mark: 1 },
  },
  {
    label: 'pbr',
    criterion: 'pbrRange',
    test: m => m.pbr > 0 && m.pbr < 1,
    value: m => m.pbr > 0 ? `${m.pbr.toFixed(2)}x` : '—',
    gauge: { amount: m => m.pbr, max: 2, zone: [0, 1], mark: 1 },
  },
  {
    label: 'per',
    criterion: 'perRange',
    test: m => m.per > 0 && m.per < 10,
    value: m => m.per > 0 ? `${m.per.toFixed(1)}x` : '—',
    gauge: { amount: m => m.per, max: 20, zone: [0, 10], mark: 10 },
  },
  {
    label: 'roe',
    criterion: 'minimumRoe',
    test: m => m.roe !== null && m.roe >= 10,
    value: m => m.roe !== null ? `${m.roe.toFixed(1)}%` : '—',
    gauge: { amount: m => m.roe, max: 20, zone: [10, 20], mark: 10 },
  },
];

function buildVerdict(metrics: VerdictMetrics) {
  const checks = VERDICT_CHECKS.map(({ gauge: { amount, ...gauge }, ...check }) => ({
    label: check.label, criterion: check.criterion, value: check.value(metrics), ok: check.test(metrics),
    gauge: { ...gauge, at: (amount(metrics) ?? 0) / gauge.max },
  }));
  const metCount = checks.filter(check => check.ok).length;
  return { metCount, checks };
}

// =========================================================================
// 메인 콘텐츠
// =========================================================================
function StockName({ name }: { name: string }) {
  const t = useTranslations("analysis");
  const [truncated, setTruncated] = useState(false);

  const attachLabel = useCallback((text: HTMLSpanElement | null) => {
    const box = text?.parentElement;
    if (!box || !text) return;
    const measure = () => setTruncated(text.scrollWidth > box.clientWidth);
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    document.fonts.addEventListener('loadingdone', measure);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener('loadingdone', measure);
    };
  }, []);

  return (
    <Popover.Root>
      <Popover.Anchor asChild>
        <span className={cn(styles.stockName, "relative block")}>
          <span key={name} ref={attachLabel} className={cn("block truncate", truncated && "mr-5")}>{name}</span>
          {truncated && (
            <Popover.Trigger className="absolute inset-0 flex min-h-11 items-start justify-end rounded-sm pt-1 focus-visible:outline focus-visible:-outline-offset-2 md:min-h-0 md:items-center md:pt-0"
              aria-label={t("fullStockName")}>
              <ChevronDown size={14} aria-hidden="true" />
            </Popover.Trigger>
          )}
        </span>
      </Popover.Anchor>
      <Popover.Portal>
        <Popover.Content align="start" sideOffset={10} collisionPadding={12} aria-label={t("fullStockNameDialog")}
          className="z-50 max-w-[min(28rem,calc(100vw-24px))] break-words rounded-lg border border-neutral-200 bg-surface-card px-3 py-2 text-sm text-neutral-900 shadow-md dark:border-neutral-700 dark:bg-surface-dark-card dark:text-white">
          {name}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function AnalyzeContent() {
  const locale = useLocale();
  const t = useTranslations("analysis");
  const tMetrics = useTranslations("metrics");
  const router = useRouter();
  const dispatch = useAppDispatch();
  const searchParams = useSearchParams();
  const { onSearch, krOrUs, data, name, waitResponse } = useStockSearch();

  const { data: session } = useSession();
  const isLoggedIn = !!session;
  const isAdmin = (session?.user as { role?: string } | undefined)?.role === 'admin';
  const viewAsUser = useViewAsUser();
  const { toasts, addToast, removeToast: dismissToast } = useToast();
  const etfDraft = useSyncExternalStore(subscribeToEtfDraft, readEtfDraft, () => null);

  const returnTo = screenerReturnPath(searchParams.get('returnTo')) ?? (searchParams.get('from') === 'screener' ? '/screener' : null);
  const resumeStarted = useRef(false);
  const [watchSaving, setWatchSaving] = useState(false);
  const likedList = useAppSelector(selectLikedList);
  const togglePending = useAppSelector(selectTogglePending);
  const likesState = useAppSelector(selectLikesState);

  const hasMounted = useSyncExternalStore(subscribeToHydration, getHydrated, getServerHydrated);
  const directory = useStockDirectory();
  const stockCatalog = directory === 'failed' ? undefined : directory;
  const knownTickers = stockCatalog?.allTickers ?? EMPTY_TICKERS;
  const corpCodeJson = stockCatalog?.corpCodeJson;
  // 저평가 기준은 기본으로 펼쳐 두고, 한 줄 요약을 눌러 접는다
  const [verdictExpanded, setVerdictExpanded] = useState(true);
  // 재무 장 — 추이 그래프와 기간별 숫자표를 전환한다
  const requestedTab = DETAIL_TAB_KEYS.find(tab => tab === searchParams.get('tab')) ?? null;
  const financeParam = searchParams.get('finance');
  const requestedFinanceView = financeParam === 'bars' || financeParam === 'table' ? financeParam : null;
  const [chosenFinanceView, setFinanceView] = useState<'overview' | 'bars' | 'table' | null>(requestedFinanceView);
  const [selectedSkill, setSelectedSkill] = useState<ConditionId | null>(null);
  const requestedReview = requestedTab === 'strategy' || requestedTab === 'metrics' ? requestedTab : 'risk';
  const [reviewTab, setReviewTab] = useState<(typeof REVIEW_TABS)[number]>(requestedReview);
  const financialLabel = useFinancialLabels();
  // 작은 화면에서 화면 전체로 연 판(결론 또는 장, 공유 주소의 ?tab=). 없으면 위젯을 보인다.
  const [openChapter, setOpenChapter] = useState<Pane | null>(requestedTab);
  const [coverVisible, setCoverVisible] = useState(true);
  const isDesktop = useSyncExternalStore(subscribeToDesktopAnalysis, getDesktopAnalysis, getServerDesktopAnalysis);
  const mobileChapter = isDesktop ? null : openChapter;
  const financeView = chosenFinanceView === 'overview' && !isDesktop ? 'bars'
    : chosenFinanceView ?? (isDesktop ? 'overview' : 'bars');
  // 판은 누른 위젯 자리에서 커져 화면을 채우고, 닫으면 그 자리로 줄어든다.
  const zoomOrigin = useRef<HTMLElement | null>(null);
  const openChapterView = (pane: Pane, from?: HTMLElement) => {
    zoomOrigin.current = from ?? null;
    setOpenChapter(pane);
  };
  const closeChapterView = () => {
    if (!openChapter || !zoomPane(openChapter, zoomOrigin.current, true, () => flushSync(() => setOpenChapter(null)))) setOpenChapter(null);
  };
  useLayoutEffect(() => {
    if (!mobileChapter || !zoomPane(mobileChapter, zoomOrigin.current, false)) return;
    // 판 뒤의 페이지는 스크롤되지 않게 한다.
    document.documentElement.style.overflow = 'hidden';
    const stopPull = pullToClose(mobileChapter, () => flushSync(() => setOpenChapter(null)));
    return () => { document.documentElement.style.overflow = ''; stopPull(); };
  }, [mobileChapter]);
  // 결과를 보는 중에는 검색줄을 접어 헤더가 종목 정보를 대신 보여준다

  const handleSearch = useCallback((stockName: string) => {
    if (!stockName.trim()) return;
    const ticker = resolveStockSearchInput(stockName, knownTickers);
    if (!ticker) {
      addToast('error', t("invalidStock"));
      return;
    }
    startTransition(() => { router.push(`/analyze?ticker=${encodeURIComponent(ticker)}`); });
  }, [router, addToast, knownTickers, t]);

  const tickerFromUrl = searchParams.get('ticker');
  const loadUrlTicker = useCallback(async (signal: AbortSignal) => {
    if (!signal.aborted && tickerFromUrl) await onSearch(tickerFromUrl);
  }, [onSearch, tickerFromUrl]);
  useClientQuery(tickerFromUrl && tickerFromUrl !== name ? loadUrlTicker : null);

  const analysisIdentity = JSON.stringify([tickerFromUrl, requestedTab, requestedFinanceView]);
  const [previousIdentity, setPreviousIdentity] = useState(analysisIdentity);
  if (previousIdentity !== analysisIdentity) {
    setPreviousIdentity(analysisIdentity);
    setOpenChapter(requestedTab);
    setFinanceView(requestedFinanceView);
    setReviewTab(requestedReview);
    setSelectedSkill(null);
    setVerdictExpanded(true);
  }

  const shareParams = new URLSearchParams();
  if (tickerFromUrl) {
    shareParams.set('ticker', tickerFromUrl);
    if (openChapter && openChapter !== 'cover' && openChapter !== 'build') shareParams.set('tab', openChapter);
    if (financeView === 'table' || (isDesktop && financeView === 'bars')) shareParams.set('finance', financeView);
  }

  // API 응답에서 실제 종목명·종목코드 추출 (검색 입력값과 무관하게 항상 정확한 정보 표시)
  const displayName = krOrUs === 'KR'
    ? (data.kiChart?.output1?.hts_kor_isnm || name)
    : (data.usSearchInfo?.output?.prdt_eng_name || data.usSearchInfo?.output?.ovrs_item_name || name);

  const usAvailability = usAnalysisAvailability(data);
  const isLoaded =
    tickerFromUrl === name &&
    (
      (krOrUs === 'KR' && data.kiChart.state === 'fulfilled' && data.kiBS.state === 'fulfilled' && data.kiIS.state === 'fulfilled') ||
      (krOrUs === 'US' && usAvailability.priceReady && usAvailability.financialsReady)
    );

  // 가격 정보만 필요한 섹션(StockCard·기본 지표)을 위한 조건 — 재무제표 없이도 주가·PBR·PER·EPS 표시
  const isPriceLoaded =
    tickerFromUrl === name &&
    (
      (krOrUs === 'KR' && data.kiPrice.state === 'fulfilled') ||
      (krOrUs === 'US' && usAvailability.priceReady)
    );

  const currency = krOrUs === 'US' ? '$' : '₩';
  const watchStock = useMemo(() => ({ ticker: tickerFromUrl ?? '', name: displayName ?? tickerFromUrl ?? '', isUs: krOrUs === 'US' }), [tickerFromUrl, displayName, krOrUs]);
  const savedWatchStock = isLoggedIn ? likedList.find(item => matchesWatchStock(item, watchStock)) : undefined;
  const isInWatchlist = !!savedWatchStock;
  const likeBusy = watchSaving || (isLoggedIn && likesState === 'pending') || togglePending.some(ticker => ticker === watchStock.ticker || ticker === watchStock.name);
  const analysisPath = tickerFromUrl ? analysisHref(tickerFromUrl, returnTo ?? undefined) : '/analyze';
  const loginHref = `/login?callbackUrl=${encodeURIComponent(analysisPath)}`;

  useLoadWatchlist(session?.user?.id ?? false);

  const handleToggleLike = async () => {
    if (!tickerFromUrl || likeBusy) return;
    if (!session?.user) {
      try { sessionStorage.setItem(PENDING_WATCH_KEY, JSON.stringify({ ...watchStock, createdAt: Date.now() })); }
      catch { addToast('info', t("saveAfterSignIn")); }
      router.push(loginHref);
      return;
    }
    setWatchSaving(true);
    try {
      await dispatch(reqToggleLike({ ticker: savedWatchStock?.ticker ?? (watchStock.isUs ? watchStock.ticker : watchStock.name), name: watchStock.name, isUs: watchStock.isUs })).unwrap();
      addToast('success', isInWatchlist ? t("removed") : t("saved"));
    } catch (error) {
      if (error !== WATCHLIST_MARKET_LIMIT) await dispatch(reqGetMyLikes());
      addToast('error', error === WATCHLIST_MARKET_LIMIT ? t("watchlistMarketLimit") : isInWatchlist ? t("removeFailed") : t("saveFailed"));
    } finally { setWatchSaving(false); }
  };

  const resumeWatchRequest = useCallback(async (signal: AbortSignal) => {
    if (signal.aborted || resumeStarted.current) return;
    let intent;
    try { intent = readPendingWatch(sessionStorage.getItem(PENDING_WATCH_KEY), watchStock.ticker); }
    catch { return; }
    if (!intent) return;
    resumeStarted.current = true;
    setWatchSaving(true);
    try {
      // 토글 API이므로 조회 성공 후 한 번만 소비하고, 기존 저장은 해제하지 않는다.
      await completeWatchRequest(intent,
        async () => (await dispatch(reqGetMyLikes()).unwrap())?.data ?? [],
        () => sessionStorage.removeItem(PENDING_WATCH_KEY),
        stock => dispatch(reqToggleLike({ ticker: stock.isUs ? stock.ticker : stock.name, name: stock.name, isUs: stock.isUs })).unwrap(),
      );
      addToast('success', t("saved"));
    } catch (error) {
      if (error !== WATCHLIST_MARKET_LIMIT) await dispatch(reqGetMyLikes());
      addToast('error', error === WATCHLIST_MARKET_LIMIT ? t("watchlistMarketLimit") : t("saveFailed"));
    } finally { setWatchSaving(false); }
  }, [watchStock.ticker, dispatch, addToast, t, setWatchSaving]);
  useClientQuery(session?.user?.id && isPriceLoaded ? resumeWatchRequest : null, session?.user?.id ?? 0);


  const hasDailyPrices = ((krOrUs === 'US' ? data.usDaily?.output2 : data.kiChart?.output2)?.length ?? 0) > 0;

  // 일별 시세가 비어 있을 때, 실제 종목 상태 플래그로 거래정지/상장폐지가
  // 확인된 경우에만 안내한다. 플래그가 없으면(단순 빈 응답·로딩 등) 오안내를 피하기 위해 표시하지 않음.
  const chartNotice: 'suspended' | 'delisted' | undefined = (() => {
    const dailyState = krOrUs === 'US' ? data.usDaily?.state : data.kiChart?.state;
    const settled = dailyState === 'fulfilled' || dailyState === 'rejected';
    if (!isPriceLoaded || hasDailyPrices || !settled) return undefined;
    if (krOrUs === 'KR') {
      const o = data.kiPrice?.output;
      // 58: 거래정지 (iscd_stat_cls_code), temp_stop_yn: 임시정지여부
      if (o?.iscd_stat_cls_code === '58' || o?.temp_stop_yn === 'Y') return 'suspended';
      return undefined;
    } else {
      const o = data.usSearchInfo?.output;
      if (o?.lstg_abol_item_yn === 'Y' || o?.lstg_yn === 'N') return 'delisted';
      if (o?.ovrs_stck_tr_stop_dvsn_cd && o.ovrs_stck_tr_stop_dvsn_cd !== '00') return 'suspended';
      return undefined;
    }
  })();

  // 핵심 지표 + StockCard props 통합 (중복 계산 방지)
  // isPriceLoaded 시점부터 가격·PBR·PER·EPS 표시. NCAV·fairValue·srimScore는 isLoaded 이후에 채워짐.
  const stockData = useMemo(() => {
    if (!isPriceLoaded) return null;
    if (krOrUs === 'KR') {
      const ncavRatio = isLoaded ? calculateKrNcavRatio(data.kiBS, data.kiChart) : 0;
      const pbr = Number(data?.kiPrice?.output?.pbr ?? 0);
      const per = Number(data?.kiPrice?.output?.per ?? 0);
      const eps = Number(data?.kiPrice?.output?.eps ?? 0);
      const curPrice = Number(data?.kiPrice?.output?.stck_prpr ?? 0);
      const fairValue = isLoaded ? calculateKrNcavValue(data.kiBS, data.kiChart) : 0;
      const srimScore = isLoaded ? getKrSRIMTargetPrice(data.kiBS, data.kiIS, data.kiChart) : undefined;
      const stockTicker = data.kiChart?.output1?.stck_shrn_iscd
        || (/^\d{6}$/.test(name) ? name : corpCodeJson?.[name]?.stock_code ?? '');
      const bps = Number(data?.kiPrice?.output?.bps ?? 0);
      return { ncavRatio, pbr, per, eps, bps, curPrice, fairValue, srimScore, stockTicker };
    } else {
      const ncavRatio = isLoaded ? calculateUsNcavRatio(data.finnhubData, data.usDetail) : 0;
      const pbr = Number(data?.usDetail?.output?.pbrx ?? 0);
      const per = Number(data?.usDetail?.output?.perx ?? 0);
      const eps = Number(data?.usDetail?.output?.epsx ?? 0);
      const curPrice = Number(data?.usDetail?.output?.last ?? 0);
      const fairValue = isLoaded ? calculateUsNcavValue(data.finnhubData, data.usDetail) : 0;
      const srimScore = isLoaded ? calculateUsSRIM(data.finnhubData, data.usDetail) : undefined;
      const bps = Number(data?.usDetail?.output?.bpsx ?? 0);
      return { ncavRatio, pbr, per, eps, bps, curPrice, fairValue, srimScore, stockTicker: '' };
    }
  }, [isPriceLoaded, isLoaded, krOrUs, data, name, corpCodeJson]);

  // 발굴 목록과 같은 뜻의 지표를 쓴다 — 저기선 "NCAV 1.42x", 여기선 "업사이드 +42%" 처럼
  // 같은 값을 다른 이름으로 부르면 두 화면을 오갈 때마다 환산을 해야 한다.
  const ncavMultiple = stockData && isLoaded && stockData.ncavRatio !== 0
    ? stockData.ncavRatio / 100 + 1
    : null;
  const roe = stockData && stockData.bps > 0 ? (stockData.eps / stockData.bps) * 100 : null;

  // 헤더와 카드가 함께 쓰는 표시용 값 (같은 식을 두 곳에 적으면 한쪽만 고쳐진다)
  const tickerLabel = krOrUs === 'US' ? name : (stockData?.stockTicker || tickerFromUrl || '');
  // 국내 종목은 주소에 이름이 실려 오므로(스크리너·검색), 스캔과 맞춰 볼 6자리 코드를 따로 쓴다.
  const buildGapTicker = krOrUs === 'US' ? (isPriceLoaded ? name : '') : stockData?.stockTicker ?? '';
  // 위젯과 판(데스크톱은 주요 지표 열)이 같은 결과를 쓴다.
  const buildGap = useBuildGap(krOrUs, isLoggedIn && buildGapTicker ? buildGapTicker : null);
  const historyStock = parseStockKey(`${krOrUs}:${tickerLabel.toUpperCase()}`);
  const usDirectory = useUsStockDirectory(krOrUs === 'US');
  const localizedDisplayName = krOrUs === 'KR' ? krStockDisplayName(tickerLabel, displayName, locale)
    : usStockDisplayName(usDirectory?.get(tickerLabel.toUpperCase()), displayName, locale);
  const etfMarket = krOrUs === 'US' ? 'US' : 'KR';
  const isInEtfDraft = etfDraft?.market === etfMarket && etfDraft.holdings.some(holding => holding.ticker === tickerLabel);
  const addToEtfDraft = () => {
    if (!tickerLabel || !displayName) return;
    try {
      const next = addEtfHoldings({ market: etfMarket, holdings: [{ ticker: tickerLabel, name: displayName }] });
      addToast('success', next.holdings.length === 1
        ? t("draftFirst")
        : t("draftSaved", { count: next.holdings.length }));
    } catch (error) {
      addToast('error', error instanceof Error && !(error instanceof DOMException) ? error.message : t("draftFailed"));
    }
  };
  const marketName = krOrUs === 'US'
    ? (data?.usSearchInfo?.output?.tr_mket_name || data?.usSearchInfo?.output?.ovrs_excg_name || '')
    : (data?.kiPrice?.output?.rprs_mrkt_kor_name ?? '');
  const headerPrice = stockData
    ? currency + (krOrUs === 'US'
        ? stockData.curPrice.toFixed(2)
        : Math.round(stockData.curPrice).toLocaleString())
    : '';
  // 판정 값은 근거가 있으면 근거와 같은 계산에서 꺼내, 펼친 계산식의 결과와 화면의 값이 어긋나지 않게 한다.
  const evidence = stockData ? (krOrUs === 'KR' ? krVerdictEvidence(data) : usVerdictEvidence(data)) : null;
  const verdict = stockData && evidence
    ? buildVerdict({
        ncavMultiple: isLoaded ? evidenceResult(evidence.ncav) ?? ncavMultiple : null,
        pbr: evidenceResult(evidence.pbr) ?? stockData.pbr,
        per: evidenceResult(evidence.per) ?? stockData.per,
        roe: evidenceResult(evidence.roe) ?? roe,
      })
    : null;
  // 결론 카드는 적정가치 탭과 같은 모형의 기본 적정가로 만든다.
  const fairModels = stockData && isLoaded ? valuationSummary(valuationModels(data, krOrUs === 'US')) : [];
  const conclusion = stockData && isLoaded ? analysisConclusion(fairModels, stockData.curPrice) : null;

  // 작은 화면의 위젯이 쓰는 요약. 각 장 안에 보이는 값과 같은 계산에서 꺼낸다.
  const compactMoney = (value: number) => new Intl.NumberFormat(locale, {
    style: 'currency', currency: krOrUs === 'US' ? 'USD' : 'KRW', currencyDisplay: 'narrowSymbol', notation: 'compact', maximumFractionDigits: 1,
  }).format(value);
  const signedPercent = (value: number) => `${value >= 0 ? '+' : '−'}${Math.abs(Math.round(value))}%`;
  const checkValue = (label: keyof typeof VERDICT_LABELS) => {
    const value = verdict?.checks.find(check => check.label === label)?.value ?? '—';
    return value.endsWith('x') ? t("multiple", { value: value.slice(0, -1) }) : value;
  };
  const marketCap = krOrUs === 'US'
    ? Number(data?.usDetail?.output?.last ?? 0) * Number(data?.usSearchInfo?.output?.lstg_stck_num ?? 0)
    : Number(data?.kiChart?.output1?.stck_prpr ?? 0) * Number(data?.kiChart?.output1?.lstn_stcn ?? 0);
  const report = !isLoaded ? null : krOrUs === 'KR'
    ? buildKrBars(data.kiBS, data.kiIS) : buildUsBars(data.finnhubData?.data ?? []);
  const revenue = revenueTrend(report?.is ?? null);
  const periods = (report?.is?.periods.slice(0, isLoggedIn ? undefined : 1) ?? []).reverse();
  const formatFinancial = krOrUs === 'KR' ? fmtEok : fmtUsd;
  const revenueUnit = krOrUs === 'KR' ? 100_000_000 : 1;
  const money = (value: number) => krOrUs === 'US'
    ? `$${value.toLocaleString(locale, { maximumFractionDigits: 2 })}`
    : t("conclusion.won", { value: Math.round(value).toLocaleString(locale) });
  const chapterSummary: ChapterSummary = {
    conclusion,
    price: conclusion ? money(conclusion.price) : '—',
    fair: conclusion ? money(conclusion.median) : '—',
    models: conclusion ? `${conclusion.above.length}/${conclusion.above.length + conclusion.below.length}` : '—',
    range: conclusion && { price: conclusion.price, median: conclusion.median, low: conclusion.low, high: conclusion.high },
    build: <BuildGapSummary country={krOrUs} loaded={buildGap} loggedIn={isLoggedIn} />,
    buildHref: isLoggedIn ? null : loginHref,
    risk: !isLoaded ? '—' : krOrUs === 'KR'
      ? <DelistingRisk kiBS={data.kiBS} kiIS={data.kiIS} showHistory={false} summary />
      : <UsDelistingRisk finnhubData={data.finnhubData} usDetail={data.usDetail} showHistory={false} summary />,
    per: checkValue('per'),
    pbr: checkValue('pbr'),
    // 1x1 칸은 좁다. 국내 시총은 ₩ 를 빼고 유효 숫자 세 자리로 줄인다(1012.6조 → 1010조).
    cap: !(marketCap > 0) ? '—' : krOrUs === 'US' ? compactMoney(marketCap)
      : new Intl.NumberFormat(locale, { notation: 'compact', maximumSignificantDigits: 3 }).format(marketCap),
    revenue: revenue ? compactMoney(revenue.latest * revenueUnit) : '—',
    revenueCaption: revenue && (revenue.pct === null ? t("widgetRevenueLatest") : t("widgetRevenue", { since: revenue.since, change: signedPercent(revenue.pct) })),
    revenueSeries: revenue?.series ?? [],
  };

  const assumptions = conclusion && stockData && isLoggedIn && (
    <AssumptionSliders key={`assumptions-${tickerFromUrl}`} data={data} isUs={krOrUs === 'US'} price={stockData.curPrice} />
  );
  const trend = conclusion && historyStock && (
    <PriceFairTrend key={`trend-${tickerFromUrl}`} {...historyStock} price={conclusion.price} fair={conclusion.median} />
  );
  const verdictBlock = verdict && (
    <div className={styles.verdict}>
      <button
        type="button"
        onClick={() => setVerdictExpanded(open => !open)}
        aria-expanded={verdictExpanded}
        className={styles.verdictHead}
      >
        <span>
          <span className={styles.conclusionEyebrow}>{t("undervaluation")}</span>
          <span className={styles.verdictHeadline}>
            <b>{verdict.metCount} / {verdict.checks.length}</b>{t("metCaption")}
          </span>
        </span>
        <ChevronDown size={18} aria-hidden="true" className={cn("shrink-0 transition-transform", verdictExpanded && "rotate-180")} />
      </button>
      {verdictExpanded && <>
        <p className={styles.verdictHint}>{t("gaugeHint")}</p>
        <ul className={styles.verdictChecks}>
          {verdict.checks.map(check => {
            const name = check.label === "ncav" ? t("ncavMultiple") : VERDICT_LABELS[check.label];
            const value = check.value.endsWith("x") ? t("multiple", { value: check.value.slice(0, -1) }) : check.value;
            const rows = evidence?.[check.label];
            const { zone, max, mark, at } = check.gauge;
            const place = (amount: number) => `${Math.min(Math.max(amount, 0.02), 0.98) * 100}%`;
            return (
              <li key={check.label} className={styles.verdictCheck} data-met={check.value === '—' ? undefined : check.ok}>
                <span className={styles.verdictName}>{name}</span>
                {check.value === '—' ? (
                  <span className={styles.verdictStatus}>{t("noData")}</span>
                ) : (
                  <span className={styles.verdictReading} data-met={check.ok}>
                    {rows ? <VerdictEvidence check={name} value={value} rows={rows} /> : <span className={styles.verdictValue}>{value}</span>}
                    <span className={styles.verdictStamp} aria-hidden="true">{check.ok ? '✓' : '✕'}</span>
                    <span className="sr-only">{check.ok ? t("met") : t("unmet")}</span>
                  </span>
                )}
                {check.value !== '—' && (
                  <span className={styles.verdictGauge} aria-hidden="true">
                    <i className={styles.verdictZone} style={{ left: `${zone[0] / max * 100}%`, right: `${100 - zone[1] / max * 100}%` }} />
                    <i className={styles.verdictPin} style={{ left: place(at) }} />
                    <b style={{ left: `${mark / max * 100}%` }}>{check.label === 'roe' ? `${mark}%` : t("multiple", { value: mark })}</b>
                  </span>
                )}
                <span className={styles.verdictCriterion}>{t("criteria", { value: t(check.criterion) })} · {tMetrics(VERDICT_BASES[check.label])}</span>
              </li>
            );
          })}
        </ul>
      </>}
    </div>
  );

  // 공시 단위와 그래프·표 전환. 데스크톱은 열 제목 줄, 모바일은 재무 흐름 패널 맨 위에 둔다.
  const financeModes = [
    ...(isDesktop ? [['overview', t('buildGap.financeOverview')] as const] : []),
    ['bars', t('chart')],
    ['table', t('table')],
  ] as const;
  const financeControls = (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <p className="text-sm sm:text-[15px] text-neutral-600 dark:text-neutral-300">
        {krOrUs === 'KR' ? t("krFilings") : t("usFilings")}
      </p>
      <div className="flex flex-wrap gap-2">
        {financeModes.map(([mode, label]) => (
          <button
            key={mode}
            type="button"
            onClick={() => setFinanceView(mode)}
            aria-pressed={financeView === mode}
            className={cn("service-button", styles.segmentButton)}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
  const chaptersReady = isLoaded && !isDesktop;
  useEffect(() => {
    if (!chaptersReady) return;
    // 결론 위젯이 화면에서 사라지면(스크롤·판 열림) 헤더 가격 옆에 적정가까지 남은 비율을 띄운다.
    const cover = new IntersectionObserver(([entry]) => setCoverVisible(entry.isIntersecting), { rootMargin: '-100px 0px 0px 0px' });
    const coverElement = document.querySelector('[data-cover-tile]');
    if (coverElement) cover.observe(coverElement);
    return () => cover.disconnect();
  }, [chaptersReady, tickerFromUrl]);
  const financialStatus = !waitResponse ? (
                <div role="alert" className="rounded-xl border border-neutral-200 p-4 text-[15px] dark:border-neutral-700">
                  <p>{t("financialError")}</p>
                  <button type="button" onClick={() => { if (tickerFromUrl) onSearch(tickerFromUrl); }} className={`${PAGE_ACTION_CLS} mt-3`}>{t("retry")}</button>
                </div>
              ) :
              <div role="status" aria-live="polite" className="rounded-2xl border border-neutral-200 bg-surface-card p-5 dark:border-border-subtle-dark dark:bg-surface-dark-card">
                <div className="flex items-center gap-2 text-[15px] text-neutral-600 dark:text-neutral-300">
                  <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                  {t("financialLoading")}
                </div>
                <div aria-hidden="true" className="mt-4 space-y-3 animate-pulse">
                  <div className="h-3 w-2/3 rounded bg-neutral-100 dark:bg-surface-dark-muted" />
                  <div className="h-3 w-1/2 rounded bg-neutral-100 dark:bg-surface-dark-muted" />
                </div>
              </div>;

  const freshness = isLoaded && <FinancialFreshnessNotice periods={analysisFinancialPeriods(data, krOrUs)}
    source={krOrUs === 'US' ? data.finnhubData?.source : undefined} banner />;
  const strategyContent = (
    <>
      {assumptions}{trend}
      {isLoaded ? (
      <ValuationSection
        data={data}
        isUs={krOrUs === 'US'}
        isLoggedIn={isLoggedIn}
      />
      ) : financialStatus}
    </>
  );
  const metricsContent = (
    <>
      {verdictBlock}
      {isPriceLoaded && <>
        <StockCard
          stock={{
            ticker: tickerLabel,
            isUs: krOrUs === 'US',
            sector: krOrUs === 'KR' ? data?.kiPrice?.output?.bstp_kor_isnm : undefined,
          }}
          chartNotice={chartNotice}
        />

        {isLoaded ? <div className="space-y-2">
          <StockMetrics data={data} isUs={krOrUs === 'US'} />
        </div> : financialStatus}
      </>}
    </>
  );
  const riskContent = (
    <>
      {!isLoaded ? financialStatus : (
        krOrUs === 'KR' ? <DelistingRisk kiBS={data.kiBS} kiIS={data.kiIS} showHistory={isLoggedIn} notice={t("riskNotice")} compact={isDesktop} />
          : <UsDelistingRisk finnhubData={data.finnhubData} usDetail={data.usDetail} showHistory={isLoggedIn} notice={t("riskNotice")} compact={isDesktop} />
      )}
    </>
  );
  const financialsContent = (
    <>
      {isPriceLoaded && (!isLoaded ? financialStatus : (
        <div className={cn(styles.panel, styles.financialPanel, "flex min-w-0 flex-col gap-2")}>
          {!isDesktop && financeControls}

          {financeView === 'overview' ? (report?.is ? (
            <table className={styles.financialOverview} aria-label={t('financials')}>
              <thead><tr><td />
                {periods.map((period, index) => <th key={index} scope="col">{period}</th>)}
              </tr></thead>
              <tbody>{report.is.groups.flatMap(group => group.items)
                .filter(item => FINANCIAL_SUMMARY_ROWS.has(item.label))
                .map(item => <tr key={item.label}>
                  <th scope="row">{financialLabel(item.label)}</th>
                  {periods.map((_, index) => <td key={index}>{formatFinancial(item.values[periods.length - index - 1])}</td>)}
                </tr>)}</tbody>
            </table>
          ) : <p>{t('noData')}</p>) : financeView === 'bars' && report ? (
            <FinancialBars {...report} unit={krOrUs === 'KR' ? 'eok' : 'usd'} showHistory={isLoggedIn} />
          ) : (
            <div className="min-w-0 overflow-hidden bg-surface-card dark:bg-surface-dark-card sm:rounded-2xl sm:border border-neutral-200 dark:border-border-subtle-dark">
              {krOrUs === 'KR'
                ? <FinancialTables kiBS={data.kiBS} kiIS={data.kiIS} showHistory={isLoggedIn} />
                : <FinnhubTable data={data.finnhubData.data} source={data.finnhubData.source} showHistory={isLoggedIn} />
              }
            </div>
          )}

          <FinancialDataEvidence key={`${krOrUs}:${name}`} market={krOrUs} kiBS={data.kiBS} kiIS={data.kiIS} finnhubData={data.finnhubData} />

          <details className={styles.readingNote}>
            <summary className="flex items-center justify-between gap-2">{t("period")}<ChevronDown size={16} aria-hidden="true" /></summary>
            <p>{t("periodBalances")}</p>
            <p>{t("periodModels")}</p>
          </details>
        </div>
      ))}
    </>
  );

  if (!hasMounted) return <div className="min-h-screen bg-surface-canvas dark:bg-surface-dark-canvas" />;

  return (
    <div id="analyze-page" className={cn(styles.page, "antialiased")}>

      <ToastContainer toasts={toasts} onRemove={dismissToast} />

      {/* ── 헤더 ── */}
      <PageHeader
        icon={isPriceLoaded ? <StockLogo key={tickerLabel} ticker={tickerLabel} name={displayName} isUs={krOrUs === 'US'} /> : undefined}
        className={styles.header}
        containerClassName={ANALYZE_WIDTH}
        title={isPriceLoaded ? <StockName key={tickerFromUrl} name={localizedDisplayName || tickerLabel} /> : t("title")}
        meta={tickerFromUrl ? <>
          <div className="flex min-w-0 items-center gap-1.5" aria-label={t("quote")}>
            <span className={styles.quoteTicker}>{isPriceLoaded ? tickerLabel : tickerFromUrl}</span>
            {isPriceLoaded && marketName && <span className={styles.quoteAux}>{marketName}</span>}
            <span className={cn(styles.price, styles.quotePrice)}>{isPriceLoaded ? headerPrice : waitResponse ? t("loadingQuote") : t("noQuote")}</span>
          </div>
        </> : undefined}
        compactMeta={isPriceLoaded ? <>
          <span data-analyze-ticker>{tickerLabel}</span>
          <span className="shrink-0 font-semibold tabular-nums text-neutral-900 dark:text-white">{headerPrice}</span>
          {conclusion && !isDesktop && (
            <span className={styles.chapterMini} data-shown={!coverVisible || undefined} aria-hidden={coverVisible}>
              {`${conclusion.upside >= 0 ? '+' : '−'}${Math.abs(Math.round(conclusion.upside))}%`}
            </span>
          )}
        </> : undefined}
        primaryActionInMenu={!isDesktop}
        primaryAction={isPriceLoaded ? <div className="flex flex-col gap-2 lg:mr-1 lg:flex-row lg:items-center">
          {isAdmin && !viewAsUser && (isInEtfDraft
            ? <Link href="/etfs/draft" className={isDesktop ? DESKTOP_ANALYZE_ACTION_CLS : cn(PAGE_ACTION_CLS, ANALYZE_ACTION_CLS)}>
                {isDesktop && <FileText size={17} aria-hidden="true" />}{t("viewDraft")}
              </Link>
            : <button type="button" onClick={addToEtfDraft} className={isDesktop ? DESKTOP_ANALYZE_ACTION_CLS : cn(PAGE_ACTION_CLS, ANALYZE_ACTION_CLS)}>
                {isDesktop && <Plus size={17} aria-hidden="true" />}{t("addEtf")}
              </button>)}
          {isAdmin && !viewAsUser && <Link href={comparisonHref(krOrUs, [tickerLabel], new Date().toLocaleDateString('sv-SE'))}
            className={isDesktop ? DESKTOP_ANALYZE_ACTION_CLS : cn(PAGE_PRIMARY_ACTION_CLS, ANALYZE_ACTION_CLS, "dark:text-neutral-950")}>
            {isDesktop && <GitCompareArrows size={17} aria-hidden="true" />}{t("addCompare")}
          </Link>}
        </div> : undefined}
        share={{ path: tickerFromUrl ? `/analyze?${shareParams}` : "/analyze" }}
        actions={isPriceLoaded ? <div className="flex min-w-0 flex-col gap-3">
          <button type="button" onClick={() => void handleToggleLike()} disabled={likeBusy}
            aria-label={isInWatchlist ? t("removeFromWatchlist") : t("addWatchlistButton")} aria-pressed={isInWatchlist}
            className={cn(PAGE_ACTION_CLS, "justify-start aria-pressed:bg-brand-light aria-pressed:text-brand-ink dark:aria-pressed:bg-brand-muted/50")}>
            <Heart size={16} fill={isInWatchlist ? 'currentColor' : 'none'} />{likeBusy ? t("saving") : isInWatchlist ? t("removeWatchlist") : t("addWatchlistButton")}
          </button>
        </div> : undefined}
        mobileCompact
        mobileTitleOnScroll={isPriceLoaded}

      >
        <PageSearch purpose="analyze" onSelect={handleSearch} />
        {directory === "failed" && <p role="status" className="text-sm text-rose-700 dark:text-rose-300">{t("directoryError")}</p>}

      </PageHeader>

      {/* ── 메인 ── */}
      {/* 좌우 여백은 ANALYZE_WIDTH 하나를 따른다(헤더도 같은 값).
          원래는 모바일 12px 을 따로 썼다 — 20px 바깥 여백에 카드 자신의 여백이 겹쳐
          글이 시작되는 자리가 390px 화면에서 40px 이 되던 문제를 막으려던 것이다.
          지금 프리셋은 16px 이라 그 합이 36px 이고, 무엇보다 페이지마다 본문
          시작선이 다른 쪽이 더 크게 걸린다. 카드 여백이 다시 두꺼워지면 여기가
          아니라 카드 쪽을 줄인다. */}
      <main className={cn(ANALYZE_WIDTH, styles.content, "pb-8")}>
        {tickerFromUrl && (
          <>
            {waitResponse && !isPriceLoaded && <ResultSkeleton />}
            {!waitResponse && tickerFromUrl === name && krOrUs === 'US' && !isPriceLoaded && (
              <div role="alert" className="rounded-xl border border-neutral-200 p-4 text-[15px] dark:border-neutral-700">
                <p>{t("quoteError")}</p>
                <button type="button" onClick={() => onSearch(tickerFromUrl)} className={`${PAGE_ACTION_CLS} mt-3`}>{t("retry")}</button>
              </div>
            )}

            <div className={cn(!isPriceLoaded && 'hidden', isPriceLoaded && isDesktop && styles.desktopResults)}>
              {krOrUs === 'US' && data.usSearchInfo.state === 'rejected' && (
                <p role="status" className="mb-4 text-sm leading-6 text-neutral-600 dark:text-neutral-300">
                  {t("tickerFallback")}
                </p>
              )}
              {isDesktop && (
                <div className={styles.desktopOverview}>
                  <div className={styles.buildOverview} role="region" aria-label={t('buildGap.title')} tabIndex={0}>
                    {buildGap
                      ? <BuildGap country={krOrUs} loaded={buildGap} desktop={{ selected: selectedSkill, onSelect: setSelectedSkill }} />
                      : <section className={styles.fairSummary}>
                          <h2>{t('buildGap.title')}</h2>
                          {!isLoggedIn ? <AnalysisLoginPrompt href={loginHref}>{t('buildGap.widgetLogin')}</AnalysisLoginPrompt>
                            : <p>{t(isLoaded ? 'noData' : 'financialLoading')}</p>}
                        </section>}
                  </div>
                  <section className={styles.fairSummary} aria-label={t('strategy')}>
                    <div className={styles.fairHeader}>
                      <h2>{t('strategy')}</h2>
                      {conclusion && <button type="button" className="service-button-quiet" onClick={() => setReviewTab('strategy')}>{t('buildGap.fairDetails')}</button>}
                    </div>
                    {conclusion ? (
                      <>
                        <p className={styles.fairPrice}><strong>{money(conclusion.median)}</strong><span>{signedPercent(conclusion.upside)}</span></p>
                        <p className={styles.fairBasis}>{t('conclusion.basis', { count: conclusion.above.length + conclusion.below.length })}</p>
                        <dl className={styles.fairModels}>
                          {fairModels.map(({ type, targetPrice }) => targetPrice !== null && targetPrice > 0 && (
                            <div key={type}><dt>{type === 'SRIM' ? 'S-RIM' : type}</dt><dd>{money(targetPrice)}</dd></div>
                          ))}
                        </dl>
                      </>
                    ) : <p>{t(isLoaded ? 'noData' : 'financialLoading')}</p>}
                  </section>
                </div>
              )}
              {!isDesktop && conclusion && (
                <div id="chapter-cover" className={styles.coverSlot} hidden={mobileChapter !== 'cover'}>
                  {!isDesktop && (
                    <div className={styles.paneBar}>
                      <span className={styles.paneGrab} aria-hidden="true" />
                      <p>{t("conclusion.eyebrow")}</p>
                      <button type="button" onClick={closeChapterView} aria-label={t('closeChapter')} className={styles.paneClose}><X size={18} aria-hidden="true" /></button>
                    </div>
                  )}
                  <AnalysisConclusion conclusion={conclusion} met={verdict?.metCount ?? 0}
                    total={verdict?.checks.length ?? 0} isUs={krOrUs === 'US'}
                    source={freshness}
                    links={isDesktop ? undefined : {
                      chapter: target => DETAIL_TAB_KEYS.indexOf(target) + 1,
                      select: (_index, target) => openChapterView(target),
                    }} />
                </div>
              )}

              <div className={styles.detailContent} key={tickerFromUrl}>
                {!isDesktop && isLoaded && !isLoggedIn && (
                  <AnalysisLoginPrompt href={loginHref}>{t("detailLogin")}</AnalysisLoginPrompt>
                )}
                {!isDesktop && <ChapterWidgets summary={chapterSummary} onOpen={openChapterView} />}
                {/* 판 바로 아래 깔린 어둑한 막. 판을 끌어 내리면 드러나고, 닫힐 만큼 끌면 안내가 뜬다. */}
                {/* 작은 화면에서 내 빌드는 주요 지표와 나눠 따로 판으로 연다. */}
                {!isDesktop && isLoggedIn && buildGapTicker && (
                  <section id="chapter-build" data-chapter="build" className={styles.chapter} aria-labelledby="chapter-build-title" hidden={mobileChapter !== 'build'}>
                    <div className={styles.paneBar}>
                      <span className={styles.paneGrab} aria-hidden="true" />
                      <h2 id="chapter-build-title">{t('buildGap.title')}</h2>
                      <button type="button" onClick={closeChapterView} aria-label={t('closeChapter')} className={styles.paneClose}><X size={18} aria-hidden="true" /></button>
                    </div>
                    <BuildGap country={krOrUs} loaded={buildGap} inPane />
                  </section>
                )}
                {mobileChapter && <div id="pane-pull-hint" className={styles.paneBackdrop} aria-hidden="true"><span>{t('pullToClose')}</span></div>}
                {isDesktop ? (
                  <div className={styles.analysisColumns}>
                    <AnalysisSection tab="financials" desktop aside={isLoaded ? financeControls : undefined}>{financialsContent}</AnalysisSection>
                    <AnalysisSection tab="metrics" desktop>
                      <MetricComparison market={krOrUs} ticker={buildGapTicker} loaded={buildGap}
                        selected={selectedSkill} onSelect={setSelectedSkill} showHistory={isLoggedIn} />
                    </AnalysisSection>
                    <section className={styles.analysisSection} aria-label={t('chapters')}>
                      <div className={styles.reviewTabs}>
                        {REVIEW_TABS.map(tab => (
                          <button key={tab} type="button" aria-pressed={reviewTab === tab} onClick={() => setReviewTab(tab)}>{t(tab)}</button>
                        ))}
                      </div>
                      <div className={styles.columnScroll} role="region" aria-label={t('risk')} tabIndex={0} hidden={reviewTab !== 'risk'}>
                        {riskContent}
                      </div>
                      <div className={styles.columnScroll} role="region" aria-label={t('strategy')} tabIndex={0} hidden={reviewTab !== 'strategy'}>
                        {freshness}{strategyContent}
                      </div>
                      <div className={styles.columnScroll} role="region" aria-label={t('metrics')} tabIndex={0} hidden={reviewTab !== 'metrics'}>
                        {metricsContent}
                      </div>
                    </section>
                  </div>
                ) : (
                  <>
                    <AnalysisSection tab="strategy" desktop={false} open={mobileChapter === 'strategy'} onClose={closeChapterView}>{strategyContent}</AnalysisSection>
                    <AnalysisSection tab="metrics" desktop={false} open={mobileChapter === 'metrics'} onClose={closeChapterView}>{metricsContent}</AnalysisSection>
                    <AnalysisSection tab="risk" desktop={false} open={mobileChapter === 'risk'} onClose={closeChapterView}>{riskContent}</AnalysisSection>
                    <AnalysisSection tab="financials" desktop={false} open={mobileChapter === 'financials'} onClose={closeChapterView}>{financialsContent}</AnalysisSection>
                  </>
                )}
              </div>
            </div>
          </>
        )}
      </main>

    </div>
  );
}

// =========================================================================
// 페이지 내보내기
// =========================================================================
export default function AnalyzePage() {
  const t = useTranslations("analysis");
  return (
    <Suspense fallback={
      <p role="status" className="flex items-center gap-2 px-4 py-6 text-sm text-neutral-600 dark:text-neutral-300">
        <Loader2 size={16} className="animate-spin" aria-hidden="true" />{t("opening")}
      </p>
    }>
      <AnalyzeContent />
    </Suspense>
  );
}
