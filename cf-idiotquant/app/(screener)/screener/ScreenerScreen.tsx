"use client";

import { useLoadWatchlist } from "@/lib/features/stockLikes/useLoadWatchlist";
import { apiRequest } from "@/lib/features/apiRequest";
import { scanRequestKey } from "@/lib/utils/scanRequest";
import { useClientQuery } from "@/lib/utils/clientQuery";
import { useLocale, useTranslations } from "next-intl";
import { ToastContainer, useToast } from "@/components/ui/toast";
import { analysisHref, matchesWatchStock, PENDING_WATCH_KEY } from "@/lib/investmentFlow";
import { useMemo, useState, useCallback, useEffect, useRef, Suspense, useSyncExternalStore } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useViewAsUser } from "@/lib/viewAsUser";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import {
    selectNcavDailyList, reqGetNcavDailyList,
} from "@/lib/features/algorithmTrade/algorithmTradeSlice";
import { getScanDailyDates, getScanDailyList, getScanWeeklyPeriods } from "@/lib/features/algorithmTrade/algorithmTradeAPI";
import { selectLikedTickers, selectLikedList, reqGetMyLikes, reqToggleLike, WATCHLIST_MARKET_LIMIT } from "@/lib/features/stockLikes/stockLikesSlice";
import { cn } from "@/lib/utils";
import { PageHeader, PAGE_ACTION_CLS } from "@/components/pageHeader";
import { krStockDisplayName } from "@/lib/utils/krStockNames";
import { useUsStockDirectory } from "@/lib/utils/usStockNames";
import { trialPoints, withinTrialPoints } from "./trial";
import { useAttendance, useAttendanceSettled } from "@/components/attendance";
import { DiscoveryEditor, RecipeLands, useDiscoveryText } from "./components/DiscoveryEditor";
import { DiscoveryRecords } from "./components/DiscoveryRecords";
import { ExpeditionButton } from "./components/ExpeditionButton";
import { ForgeButton } from "./components/ForgeButton";
import { HeroPanel } from "./components/HeroPanel";
import { refreshForge } from "./components/useForge";
import type { StarNodeId } from './starBuild';
import { IsleSheet } from "./components/IsleSheet";
import { WorldMap } from "./components/WorldMap";
import type { Lead } from "./land/isle";
import { HeroTransform, RelicFound } from "./components/RelicFound";
import { spoilsOf, type Spoils } from "./land/spoils";
import type { MailingSettings } from "./components/MailingPage";
import { BuildPreview } from "./components/BuildPreview";
import { BuildResults } from "./components/BuildResults";
import { MarketSheet, type MarketOption } from "./components/MarketSheet";
import { LiveStocks, type PreviewMarket, type PreviewStock } from "./components/StockTable";
import { rankMoves } from "./rankRace";
import { useMobileViewport } from "@/components/mobile-page-header";
import { SheetHead } from "./components/SheetHead";
import type { LandId } from "./land/grid";
import type { WorldEntry } from "./land/worldView";
import { KEYSTONE_RACE_SIZE } from "./components/KeystoneSlot";
import { progressKey, saveStateOf, fetchSavedScreenerBuild, readDraftBase, readOwnScreenerBuild, savedSinceDraft, readSavedScreenerBuild, SCREENER_BUILD_GENERATION, type MarketView, type SavedScreenerBuild } from "./savedBuild";
import { applyDiscovery, canReachRecipe, droppedByDiscovery, rankSteps, discoveryBudget, discoveryCode, discoveryRecipeFor, progressionRewards, PROGRESSION_RECIPE, rankDiscovery, readDiscoveryCode, recipePoints, takeStar, topDiscovery, TRIAL_PICKS, type DiscoveryRecipe, recipeNodes, recipeTitle, strongestStrategy } from "./discovery";
import type { ResearchOffer } from "@/components/research-paywall";
import ScanRefreshNotice from "@/components/scan-refresh-notice";
import { useStrategyText } from "@/i18n/strategy-labels";
import { safeNum, roeOf, withUsEngNames, sortList, DEFAULT_SORT } from "./filters";
import styles from "./screener.module.css";

import { RefreshCw, ChevronDown, CalendarDays, Loader2, Lock } from "lucide-react";

const DAILY_PAGE_SIZE = 30;
const DROPPED_SHOWN = 3;
const loadMailingSettings = async (signal: AbortSignal): Promise<MailingSettings | null> => {
    const result = await apiRequest("/billing/mailing", { signal });
    return result?.success ? result.data : null;
};
const validPoints = (points: unknown) => typeof points === "number" && Number.isSafeInteger(points) && points >= 0 ? points : undefined;

const PREVIEW_SIZE = 10;
const BUILD_PREVIEW_SIZE = 10;
const MARKET_PREVIEW_SIZE = 5;
const LIVE_SIZE = 5;
const MARKET_HINT_SIZE = 3;
const SAVED_SHOWN_MS = 2500;
const SAVE_LABELS = { saving: 'savingBuild', saved: 'savedBuild', unchanged: 'unchangedBuild' } as const;
const PREVIEW_QUERY = '(min-width: 1280px)';
const subscribePreviewWidth = (onChange: () => void) => {
    const query = window.matchMedia(PREVIEW_QUERY);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
};
type TrialScan = { total: number; counts: Record<string, number>; rows: Record<string, any>[]; scanDate: string | null };
const loadTrialScan = (code: string) => (signal: AbortSignal): Promise<TrialScan> =>
    fetch(`/api/screener-trial?${new URLSearchParams({ r: code })}`, { signal }).then(response => {
        if (!response.ok) throw new Error(`Trial scan failed: ${response.status}`);
        return response.json();
    });

const SCREENER_PATH = "/screener";

type ScreenerScreenProps = { trial?: ResearchOffer };

function ScreenerContent({ trial }: ScreenerScreenProps) {
  const locale = useLocale();
  const t = useTranslations("screener");
  const nav = useTranslations("nav");
  const discoveryText = useDiscoveryText();
  const analysis = useTranslations("analysis");
  const { toasts, addToast, removeToast } = useToast();
  const strategyText = useStrategyText();
    const dispatch = useAppDispatch();
    const router = useRouter();
    const rawSearchParams = useSearchParams();
    const [sharedDiscovery] = useState(() => readDiscoveryCode(rawSearchParams.get('r')));
    const [draftRecipe, setDraftRecipe] = useState(sharedDiscovery ? sharedDiscovery.recipe : PROGRESSION_RECIPE);
    const [appliedRecipe, setAppliedRecipe] = useState<DiscoveryRecipe | null>(sharedDiscovery ? sharedDiscovery.recipe : null);
    const [startedProgression, setStartedProgression] = useState(false);
    const [previousRecipe, setPreviousRecipe] = useState<DiscoveryRecipe | null>(null);
    const resultsRef = useRef<HTMLDivElement>(null);
    const [resultsOpen, setResultsOpen] = useState(false);
    const [spoils, setSpoils] = useState<Spoils>({ relics: [] });
    const [bothMarkets, setBothMarkets] = useState(false);
    const [choosingMarket, setChoosingMarket] = useState(false);
    const [pickingMarket, setPickingMarket] = useState(false);
    const previewVisible = useSyncExternalStore(subscribePreviewWidth, () => window.matchMedia(PREVIEW_QUERY).matches, () => false);
    const [selectedLand, setSelectedLand] = useState<StarNodeId | null>(null);
    const mobile = useMobileViewport();
    const [heroLand, setHeroLand] = useState<LandId>('root');
    const [isleOpen, setIsleOpen] = useState(false);
    const [worldEntry, setWorldEntry] = useState<WorldEntry | null>(null);
    const [worldEntered, setWorldEntered] = useState(false);
    const [led, setLed] = useState<{ code: string; lead: Lead }>();
    const { data: session, status: sessionStatus } = useSession();
    const isLoggedIn = !!session;
    const accountId = session?.user?.id;
    const { result: mailingResult, retry: retryMailing } = useClientQuery(accountId ? loadMailingSettings : null, accountId);
    const [mailingUpdate, setMailingUpdate] = useState<MailingSettings>();
    const mailing = mailingUpdate ?? (mailingResult && (mailingResult.data ?? null));
    const attendance = useAttendance();
    const attendanceSettled = useAttendanceSettled();
    const attendancePoints = isLoggedIn ? attendance?.points ?? 0 : 0;
    const basePoints = (trial ? trialPoints(isLoggedIn) : discoveryBudget(validPoints(mailing?.points))) + attendancePoints;
    const [expeditionLink] = useState<'now' | 'mail' | null>(() => rawSearchParams.get('mailing') === '1' ? 'mail' : rawSearchParams.get('expedition') === '1' ? 'now' : null);
    const [expeditionOpen, setExpeditionOpen] = useState(!!expeditionLink);
    const [mailingConfirm] = useState(() => rawSearchParams.get('confirm'));
    const signupBonus = trial ? trialPoints(true) - trialPoints(false) : 0;
    const progressionIneligible = !!draftRecipe.progression && !canReachRecipe(draftRecipe, basePoints);
    const appliedProgressionIneligible = !!appliedRecipe?.progression && !canReachRecipe(appliedRecipe, basePoints);
    const viewAsUser = useViewAsUser();
    const isAdmin = (session?.user as { role?: string } | undefined)?.role === "admin" && !viewAsUser;
    const [selectedDate, setSelectedDate] = useState("latest");
    const weeklyPeriod = isAdmin && selectedDate.startsWith("weekly:") ? selectedDate.slice(7) : null;
    const requestedDate = isAdmin && !weeklyPeriod ? selectedDate : "latest";
    const requireLogin = useCallback(() => {
        router.push(`/login?callbackUrl=${encodeURIComponent(`${SCREENER_PATH}${window.location.search}`)}`);
    }, [router]);
    const ncavDailyList = useAppSelector(selectNcavDailyList);
    const likedTickersArr = useAppSelector(selectLikedTickers);
    const likedList = useAppSelector(selectLikedList);
    const likedTickers = useMemo(() => new Set(likedTickersArr), [likedTickersArr]);

    const [country, setCountry] = useState<"KR" | "US">(() =>
        sharedDiscovery?.country ?? (rawSearchParams.get('country') === 'US' ? 'US' : 'KR')
    );
    const [displayCount, setDisplayCount] = useState(DAILY_PAGE_SIZE);

    const loadArchive = useCallback(async () => {
        const [result, weeklyResult] = await Promise.all([getScanDailyDates(country), getScanWeeklyPeriods(country)]);
        if (result?.success === false || weeklyResult?.success === false) throw new Error("scan dates unavailable");
        const dates = [...new Set<string>((result?.data ?? [])
            .filter((item: any) => (item.total_cnt ?? item.cnt ?? 0) > 0)
            .map((item: any) => String(item.scan_date).replaceAll("-", ""))
            .filter((date: string) => /^\d{8}$/.test(date)))].sort((a, b) => b.localeCompare(a));
        const weeks = [...new Set<string>((weeklyResult?.data ?? [])
            .filter((item: any) => (item.total_stocks ?? 0) > 0)
            .map((item: any) => String(item.period_label))
            .filter((period: string) => /^\d{8}$/.test(period)))].sort((a, b) => b.localeCompare(a));
        return { dates, weeks };
    }, [country]);
    const { result: archive } = useClientQuery(isAdmin ? loadArchive : null);
    const availableDates = archive?.data?.dates ?? [];
    const weeklyPeriods = archive?.data?.weeks ?? [];
    const datesLoading = isAdmin && !archive;
    const datesError = Boolean(archive?.error);
    if (archive?.data && selectedDate !== "latest"
        && !availableDates.includes(selectedDate)
        && !(selectedDate.startsWith("weekly:") && weeklyPeriods.includes(selectedDate.slice(7)))) {
        setSelectedDate("latest");
    }

    const scanRequest = useMemo(() => ({ date: requestedDate, weeklyPeriod, country }), [requestedDate, weeklyPeriod, country]);
    const loadScan = useCallback(() => dispatch(reqGetNcavDailyList(scanRequest)), [dispatch, scanRequest]);
    const { result: scan } = useClientQuery(sessionStatus === "loading" || trial ? null : loadScan, sessionStatus);

    const otherCountry: 'KR' | 'US' = country === 'KR' ? 'US' : 'KR';
    const draftCode = discoveryCode(country, draftRecipe);
    const onWorldEntered = useCallback(() => setWorldEntered(true), []);
    const onLead = useCallback((lead: Lead) => setLed({ code: draftCode, lead }), [draftCode]);
    const otherDraftCode = discoveryCode(otherCountry, discoveryRecipeFor(otherCountry, draftRecipe));
    const appliedCode = appliedRecipe && discoveryCode(country, appliedRecipe);
    const trialDraftEligible = !!trial && sessionStatus !== 'loading' && withinTrialPoints(draftRecipe, isLoggedIn, attendancePoints);
    const trialAppliedEligible = !!trial && sessionStatus !== 'loading' && !!appliedRecipe && withinTrialPoints(appliedRecipe, isLoggedIn, attendancePoints);
    const { result: trialDraft, retry: retryTrialDraft } = useClientQuery(useMemo(() => trialDraftEligible ? loadTrialScan(draftCode) : null, [trialDraftEligible, draftCode]));
    const { result: trialOther } = useClientQuery(useMemo(() => trialDraftEligible && (bothMarkets || pickingMarket) ? loadTrialScan(otherDraftCode) : null, [trialDraftEligible, bothMarkets, pickingMarket, otherDraftCode]));
    const { result: trialAppliedOwn, retry: retryTrialApplied } = useClientQuery(
        useMemo(() => trialAppliedEligible && appliedCode && appliedCode !== draftCode ? loadTrialScan(appliedCode) : null, [trialAppliedEligible, appliedCode, draftCode]));
    const trialApplied = appliedCode === draftCode ? trialDraft : trialAppliedOwn;

    useLoadWatchlist(isLoggedIn);

    const queryString = useMemo(() => {
        const editedOwnBuild = (!sharedDiscovery || startedProgression) && appliedCode !== draftCode;
        if (!appliedRecipe || editedOwnBuild) return country === 'US' ? 'country=US' : '';
        return new URLSearchParams({ r: discoveryCode(country, appliedRecipe) }).toString();
    }, [appliedRecipe, sharedDiscovery, startedProgression, appliedCode, draftCode, country]);

    const handleRefresh = useCallback(() => {
        if (trial) {
            retryTrialDraft();
            retryTrialApplied();
            return;
        }
        void dispatch(reqGetNcavDailyList({ date: requestedDate, weeklyPeriod, country, force: true }));
        setDisplayCount(DAILY_PAGE_SIZE);
    }, [trial, retryTrialDraft, retryTrialApplied, dispatch, country, requestedDate, weeklyPeriod]);

    const usDirectory = useUsStockDirectory(country === 'US' || bothMarkets);

    const baseList = useMemo(() => {
        const list = trial ? trialApplied?.data?.rows ?? [] : ncavDailyList.list as Record<string, any>[];
        return country === 'US' ? withUsEngNames(list, ticker => usDirectory?.get(ticker)?.name) : list;
    }, [trial, trialApplied, ncavDailyList.list, country, usDirectory]);

    const filteredList = useMemo(() => {
        if (!appliedRecipe) return [];
        const items = sortList([...applyDiscovery(baseList, country, appliedRecipe)], DEFAULT_SORT, 'desc');
        return rankDiscovery(items, appliedRecipe)?.map(entry => entry.row) ?? items;
    }, [appliedRecipe, baseList, country]);

    const accessibleList = useMemo(() => isLoggedIn ? filteredList : filteredList.slice(0, PREVIEW_SIZE), [isLoggedIn, filteredList]);

    const matchedTotal = trial ? trialApplied?.data?.total ?? 0 : filteredList.length;
    const previewCapped = !trial && !isLoggedIn && matchedTotal > PREVIEW_SIZE;
    const hasMore = isLoggedIn && filteredList.length > displayCount;

    const waitingForScope = sessionStatus !== 'loading' && !scan && ncavDailyList.requestKey != null
        && ncavDailyList.requestKey !== scanRequestKey(scanRequest);
    const scanLoading = trial ? trialAppliedEligible && !trialApplied : waitingForScope || ncavDailyList.state === 'pending' || ncavDailyList.state === 'init' || ncavDailyList.country !== country;
    const isLoading = scanLoading;
    const isRefreshing = ncavDailyList.refreshing;
    const resultsFailed = trial ? !!trialApplied?.error : ncavDailyList.state === 'rejected';

    const previewOf = useCallback((rows: Record<string, any>[], market: 'KR' | 'US', size: number, recipe = draftRecipe) => {
        const { total, ranked } = topDiscovery(rows, market, recipe);
        return {
            total: total as number | null,
            stocks: ranked.slice(0, size).map(({ row }) => ({
                ticker: String(row.ticker), name: String(row.name), eng_name: row.eng_name as string | undefined,
                pbr: safeNum(row.pbr) || null, roe: safeNum(row.bps) > 0 || row.roe != null ? roeOf(row) : null,
            })),
        };
    }, [draftRecipe]);
    const trialPreview = useCallback((scan: TrialScan | undefined, market: 'KR' | 'US', size: number) => scan
        ? { ...previewOf(scan.rows, market, size), total: scan.total }
        : { stocks: [], total: null }, [previewOf]);
    const buildPreview = useMemo(() => trial ? trialPreview(trialDraft?.data, country, bothMarkets ? MARKET_PREVIEW_SIZE : BUILD_PREVIEW_SIZE)
        : scanLoading || resultsFailed
        ? { stocks: [], total: null }
        : previewOf(baseList, country, bothMarkets ? MARKET_PREVIEW_SIZE : BUILD_PREVIEW_SIZE),
    [trial, trialPreview, trialDraft, scanLoading, resultsFailed, previewOf, baseList, country, bothMarkets]);

    const loadOtherScan = useCallback((): Promise<{ data: Record<string, any>[] }> => getScanDailyList("latest", undefined, undefined, otherCountry), [otherCountry]);
    const { result: otherScan } = useClientQuery(!trial && sessionStatus !== "loading" ? loadOtherScan : null, `${otherCountry}:${sessionStatus}`);
    const otherRows = useMemo(() => {
        const rows = otherScan?.data?.data;
        return rows && otherCountry === 'US' ? withUsEngNames(rows, ticker => usDirectory?.get(ticker)?.name) : rows;
    }, [otherScan, otherCountry, usDirectory]);
    const otherPreview = useMemo(() => trial ? trialPreview(trialOther?.data, otherCountry, MARKET_PREVIEW_SIZE)
        : bothMarkets && otherRows
        ? previewOf(otherRows, otherCountry, MARKET_PREVIEW_SIZE)
        : { stocks: [], total: null }, [trial, trialPreview, trialOther, bothMarkets, otherRows, previewOf, otherCountry]);
    const marketCountFor = useMemo(() => !trial && bothMarkets ? (recipe: DiscoveryRecipe) => {
        const counts = {
            [country]: scanLoading || resultsFailed ? null : applyDiscovery(baseList, country, recipe).length,
            [otherCountry]: otherRows ? applyDiscovery(otherRows, otherCountry, recipe).length : null,
        };
        return [{ label: t("kr"), count: counts.KR }, { label: t("us"), count: counts.US }];
    } : undefined, [trial, bothMarkets, country, otherCountry, scanLoading, resultsFailed, baseList, otherRows, t]);
    const previewMarkets = [
        { country, label: t(country === 'KR' ? "kr" : "us"), ...buildPreview },
        ...bothMarkets ? [{ country: otherCountry, label: t(otherCountry === 'KR' ? "kr" : "us"), ...otherPreview }] : [],
    ].sort((a, b) => a.country.localeCompare(b.country));

    const progressStorageKey = progressKey(accountId, !!trial);
    const draftStorageKey = (!sharedDiscovery || startedProgression) && sessionStatus !== 'loading'
        ? progressStorageKey : null;
    const [restoredDraftKey, setRestoredDraftKey] = useState<string | null>(null);
    const [restoredBuild, setRestoredBuild] = useState(false);
    const [draftOrigin, setDraftOrigin] = useState<{ recipe: DiscoveryRecipe; base: SavedScreenerBuild | null }>({ recipe: PROGRESSION_RECIPE, base: null });
    const [savedNow, setSavedNow] = useState<SavedScreenerBuild>();
    useEffect(() => {
        if (!sharedDiscovery || startedProgression || sessionStatus === 'loading') return;
        try {
            const stored = JSON.parse(localStorage.getItem(progressStorageKey) ?? 'null');
            const own = readOwnScreenerBuild(stored, discoveryCode(sharedDiscovery.country, sharedDiscovery.recipe));
            if (!own) return;
            setDraftOrigin({ recipe: sharedDiscovery.recipe, base: readDraftBase(stored) });
            setBothMarkets(own.view === 'both');
            setStartedProgression(true);
            setRestoredDraftKey(progressStorageKey);
        } catch {}
    }, [sharedDiscovery, startedProgression, sessionStatus, progressStorageKey]);

    useEffect(() => {
        if (!draftStorageKey || restoredDraftKey === draftStorageKey || (trial && isLoggedIn && !attendanceSettled)) return;
        const accountChanged = restoredDraftKey !== null;
        if (accountChanged) {
            setDraftRecipe(PROGRESSION_RECIPE);
            setAppliedRecipe(null);
            setBothMarkets(false);
            setRestoredBuild(false);
            setDraftOrigin({ recipe: PROGRESSION_RECIPE, base: null });
        }
        if (accountChanged || draftRecipe === PROGRESSION_RECIPE) {
            try {
                const stored = JSON.parse(localStorage.getItem(draftStorageKey) ?? 'null');
                const saved = readSavedScreenerBuild(stored);
                const restored = saved && readDiscoveryCode(saved.code);
                if (saved && restored?.recipe.progression && (!trial || withinTrialPoints(restored.recipe, isLoggedIn, attendancePoints))) {
                    setDraftOrigin({ recipe: restored.recipe, base: readDraftBase(stored) });
                    setDraftRecipe(restored.recipe);
                    setCountry(restored.country);
                    setBothMarkets(saved.view === 'both');
                }
            } catch {}
        }
        setRestoredDraftKey(draftStorageKey);
    }, [draftStorageKey, restoredDraftKey, draftRecipe, trial, isLoggedIn, attendanceSettled, attendancePoints]);

    useEffect(() => {
        if (!draftStorageKey || restoredDraftKey !== draftStorageKey || !draftRecipe.progression || draftRecipe === PROGRESSION_RECIPE) return;
        try {
            localStorage.setItem(draftStorageKey, JSON.stringify({ code: discoveryCode(country, draftRecipe), view: bothMarkets ? 'both' : country, base: savedNow ?? draftOrigin.base }));
        } catch {}
    }, [draftStorageKey, restoredDraftKey, draftRecipe, country, bothMarkets, savedNow, draftOrigin]);

    const { result: savedBuild } = useClientQuery(sessionStatus === "authenticated" ? fetchSavedScreenerBuild : null, accountId ?? "saved-build");
    const accountBuild = savedNow ?? savedBuild?.data?.build ?? null;
    const [saving, setSaving] = useState<'saving' | 'saved'>();
    if (!restoredBuild && (!sharedDiscovery || startedProgression) && savedBuild?.data?.build && draftStorageKey === restoredDraftKey) {
        setRestoredBuild(true);
        const restored = readDiscoveryCode(savedBuild.data.build.code);
        if (restored && !savedNow && draftRecipe === draftOrigin.recipe && savedSinceDraft(draftOrigin.base, savedBuild.data.build) && (!trial || withinTrialPoints(restored.recipe, isLoggedIn, attendancePoints))) {
            setCountry(restored.country);
            setDraftRecipe(restored.recipe);
            setDraftOrigin({ recipe: restored.recipe, base: savedBuild.data.build });
            setBothMarkets(savedBuild.data.build.view === 'both');
        }
    }
    const startProgression = () => {
        let next = PROGRESSION_RECIPE;
        let nextCountry = country;
        let nextView = bothMarkets;
        let base: SavedScreenerBuild | null = null;
        try {
            const stored = JSON.parse(localStorage.getItem(progressStorageKey) ?? 'null');
            const saved = readSavedScreenerBuild(stored);
            base = readDraftBase(stored);
            const restored = saved && readDiscoveryCode(saved.code);
            if (saved && restored?.recipe.progression && (!trial || withinTrialPoints(restored.recipe, isLoggedIn, attendancePoints))) {
                next = restored.recipe;
                nextCountry = restored.country;
                nextView = saved.view === 'both';
            }
            localStorage.setItem(progressStorageKey, JSON.stringify({ code: discoveryCode(nextCountry, next), view: nextView ? 'both' : nextCountry, base }));
        } catch {}
        const started = next === PROGRESSION_RECIPE ? { ...next } : next;
        setDraftRecipe(started);
        setDraftOrigin({ recipe: started, base });
        setAppliedRecipe(null);
        setCountry(nextCountry);
        setBothMarkets(nextView);
        setStartedProgression(true);
        setRestoredDraftKey(progressStorageKey);
    };
    const resultName = t("scanData");

    const bindDiscoveryLocation = useCallback((element: HTMLDivElement | null) => {
        if (!element) return;
        let mounted = true;
        queueMicrotask(() => {
            if (!mounted || window.location.pathname !== SCREENER_PATH) return;
            const search = queryString ? `?${queryString}` : '';
            if (window.location.search !== search) window.history.replaceState(null, '', `${SCREENER_PATH}${search}`);
        });
        return () => { mounted = false; };
    }, [queryString]);

    const returnPath = `${SCREENER_PATH}${queryString ? `?${queryString}` : ''}`;
    const sharePath = `/build?r=${discoveryCode(country, draftRecipe)}`;
    const points = basePoints + (draftRecipe.progression ? progressionRewards(draftRecipe).earned : 0);
    const discoveryOverBudget = progressionIneligible || recipePoints(draftRecipe) > points;
    const appliedStrategy = appliedRecipe && strongestStrategy(appliedRecipe, country);
    const resultsOutdated = appliedRecipe && discoveryCode(country, appliedRecipe) !== discoveryCode(country, draftRecipe);

    const restoreScroll = useCallback((page: HTMLDivElement | null) => {
        if (!page || isLoading) return;
        try {
            const key = 'screener:return-position';
            const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null');
            if (saved?.path !== returnPath) return;
            if (Number.isFinite(saved.count)) setDisplayCount(Math.max(DAILY_PAGE_SIZE, saved.count));
            if (Number.isFinite(saved.sheet)) setResultsOpen(true);
            const frame = requestAnimationFrame(() => {
                try { sessionStorage.removeItem(key); } catch {  }
                window.scrollTo(0, Number(saved.y) || 0);
                if (resultsRef.current) resultsRef.current.scrollTop = Number(saved.sheet) || 0;
            });
            return () => cancelAnimationFrame(frame);
        } catch {  }
    }, [isLoading, returnPath]);

    const rememberPosition = () => {
        try { sessionStorage.setItem('screener:return-position', JSON.stringify({ path: returnPath, y: window.scrollY, count: displayCount, ...resultsOpen && { sheet: resultsRef.current?.scrollTop } })); }
        catch {  }
    };
    const openStockDetails = (ticker: string, name: string, market: 'KR' | 'US' = country) => {
        rememberPosition();
        router.push(analysisHref(market === 'US' ? ticker : name, returnPath));
    };

    const stockName = useCallback((item: { ticker: string; name: string; eng_name?: string }, market: 'KR' | 'US' = country) =>
        market === 'KR' ? krStockDisplayName(item.ticker, item.name, locale)
            : locale === 'ko' ? item.name : item.eng_name || item.name, [country, locale]);
    const raceName = useCallback((row: Record<string, unknown>) => stockName(row as { ticker: string; name: string; eng_name?: string }), [stockName]);
    const raceReady = !trial && !scanLoading && !resultsFailed;
    const pendingRecipe = useMemo(() => selectedLand ? takeStar(draftRecipe, selectedLand, Infinity, country) : draftRecipe, [draftRecipe, selectedLand, country]);
    const rankChange = useMemo(() => {
        const rows = { [country]: baseList, [otherCountry]: otherRows ?? [] };
        const size = bothMarkets ? MARKET_PREVIEW_SIZE : BUILD_PREVIEW_SIZE;
        const change = (market: 'KR' | 'US'): Pick<PreviewMarket, 'moves' | 'replacing'> & Partial<Pick<PreviewMarket, 'stocks'>> => {
            const now = discoveryRecipeFor(market, draftRecipe), next = discoveryRecipeFor(market, pendingRecipe);
            const movesBetween = (from: DiscoveryRecipe, to: DiscoveryRecipe) => rankMoves(rankSteps(rows[market], market, [{ label: '', recipe: from }, { label: '', recipe: to }], size));
            if (pendingRecipe === draftRecipe) return { moves: previousRecipe ? movesBetween(discoveryRecipeFor(market, previousRecipe), now) : new Map(), replacing: null };
            return {
                moves: movesBetween(now, next), stocks: previewOf(rows[market], market, size, next).stocks,
                replacing: previewOf(rows[market], market, size, now).stocks.map(stock => stock.ticker),
            };
        };
        return raceReady ? change : () => ({ moves: new Map(), replacing: null });
    }, [raceReady, country, otherCountry, bothMarkets, baseList, otherRows, previousRecipe, draftRecipe, pendingRecipe, previewOf]);
    const shownMarkets: PreviewMarket[] = previewMarkets.map(market => ({ ...market, ...rankChange(market.country) })).map(market => ({ ...market, stocks: market.stocks.map(stock => ({ ...stock, name: stockName(stock, market.country) })) }));
    const openPreviewStock = (market: 'KR' | 'US', stock: PreviewStock) =>
        openStockDetails(stock.ticker, previewMarkets.find(item => item.country === market)?.stocks.find(item => item.ticker === stock.ticker)?.name ?? stock.name, market);
    const editDraft = (recipe: DiscoveryRecipe) => {
        setPreviousRecipe(draftRecipe);
        setDraftRecipe(recipe);
        if (resultsOpen) setAppliedRecipe(recipe);
        if (recipe.progression) setSpoils(spoilsOf(draftRecipe, recipe));
    };

    const watchTickerFor = (ticker: string, name: string) =>
        likedList.find(item => matchesWatchStock(item, { ticker, name, isUs: country === 'US' }))?.ticker
            ?? (country === 'US' ? ticker : name);

    const isWatched = (ticker: string, name: string) => likedTickers.has(watchTickerFor(ticker, name));

    const handleToggleLike = async (ticker: string, name: string) => {
        if (!isLoggedIn) {
            const stock = { ticker: country === 'US' ? ticker : name, name, isUs: country === 'US', createdAt: Date.now() };
            try { sessionStorage.setItem(PENDING_WATCH_KEY, JSON.stringify(stock)); } catch {  }
            router.push(`/login?callbackUrl=${encodeURIComponent(analysisHref(stock.ticker, returnPath))}`);
            return;
        }
        const watchTicker = watchTickerFor(ticker, name);
        const wasLiked = likedTickers.has(watchTicker);
        try {
            await dispatch(reqToggleLike({ ticker: watchTicker, name, isUs: country === 'US' })).unwrap();
        } catch (error) {
            if (error !== WATCHLIST_MARKET_LIMIT) await dispatch(reqGetMyLikes());
            addToast('error', error === WATCHLIST_MARKET_LIMIT
                ? analysis("watchlistMarketLimit") : analysis(wasLiked ? "removeFailed" : "saveFailed"));
        }
    };

    const scanDate = trial ? (trialApplied ?? trialDraft)?.data?.scanDate ?? null : ncavDailyList.scanDate;
    const formattedDate = scanDate
        ? (date => weeklyPeriod ? t("view.weeklyDate", { date }) : date)(`${scanDate.slice(0, 4)}.${scanDate.slice(4, 6)}.${scanDate.slice(6, 8)}`)
        : null;
    const prevDate = ncavDailyList.prevDate;
    const formattedPrevDate = prevDate
        ? `${prevDate.slice(0, 4)}.${prevDate.slice(4, 6)}.${prevDate.slice(6, 8)}`
        : null;
    const scanningInProgress = ncavDailyList.scanningInProgress;

    const changeMarket = (value: 'KR' | 'US') => {
        if (country === value) return;
        setCountry(value);
        const recipe = discoveryRecipeFor(value, draftRecipe);
        setDraftRecipe(recipe);
        setAppliedRecipe(resultsOpen ? recipe : null);
        setSelectedDate("latest");
        setDisplayCount(DAILY_PAGE_SIZE);
    };

    const applyRecipe = (market: 'KR' | 'US' = country) => {
        if (discoveryOverBudget) return;
        if (market === country) setAppliedRecipe(draftRecipe);
        else {
            changeMarket(market);
            setAppliedRecipe(discoveryRecipeFor(market, draftRecipe));
        }
        setDisplayCount(DAILY_PAGE_SIZE);
        setResultsOpen(true);
        requestAnimationFrame(() => {
            const result = resultsRef.current;
            if (!result) return;
            result.focus({ preventScroll: true });
            result.scrollTop = 0;
            if (getComputedStyle(result).position !== 'fixed') result.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        });
    };

    const draftToSave: SavedScreenerBuild = { code: discoveryCode(country, draftRecipe), view: bothMarkets ? 'both' : country };
    const saveState = saveStateOf(saving, accountBuild, draftToSave);
    const keepAsOwn = (build: SavedScreenerBuild) => {
        if (sharedDiscovery && !startedProgression && accountId && draftRecipe.progression) {
            try { localStorage.setItem(progressStorageKey, JSON.stringify({ ...build, base: accountBuild })); } catch {}
        }
    };
    const dropsLands = (build: SavedScreenerBuild) => {
        const worn = recipeNodes(readDiscoveryCode(build.code)!.recipe);
        return [...recipeNodes(draftRecipe)].some(land => !worn.has(land));
    };
    const wearBuild = (build: SavedScreenerBuild) => {
        const { country: market, recipe } = readDiscoveryCode(build.code)!;
        setSelectedLand(null);
        setBothMarkets(build.view === 'both');
        changeMarket(build.view === 'both' ? market : build.view);
        editDraft(recipe);
    };
    const saveBuild = async () => {
        const build = draftToSave;
        setSaving('saving');
        keepAsOwn(build);
        const response = await fetch('/api/user/screener-build', {
            method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...build, generation: SCREENER_BUILD_GENERATION }),
        }).catch(() => null);
        if (!response?.ok) {
            setSaving(undefined);
            addToast('error', discoveryText('saveFailed'));
            return false;
        }
        setSavedNow(build);
        if (accountId) refreshForge(accountId);
        setSaving('saved');
        setTimeout(() => setSaving(undefined), SAVED_SHOWN_MS);
        return true;
    };
    const isWorldOpen = worldEntered || !!savedBuild?.data?.isWorldOpen, needsSave = !saveState;
    const enterWorld = async (entry: WorldEntry) => {
        if (!accountId) {
            router.push(`/login?callbackUrl=${encodeURIComponent(`${SCREENER_PATH}${window.location.search}`)}`);
            return;
        }
        if (saveState === 'saving' || !isWorldOpen && needsSave && !await saveBuild()) return;
        setWorldEntry(entry);
    };
    const savesFromBar = !trial && (previewVisible || !!draftRecipe.progression);
    const showResults = () => {
        if (bothMarkets) setChoosingMarket(true);
        else applyRecipe();
    };
    const applyFromBar = () => {
        if (discoveryOverBudget) return;
        if (accountId) void saveBuild();
        if (!savesFromBar) showResults();
    };
    const marketLabel = (market: 'KR' | 'US') => t(market === 'KR' ? "kr" : "us");
    const marketView = bothMarkets ? 'both' : country;
    const viewLabel = (view: MarketView) => view === 'both' ? discoveryText('marketBoth') : marketLabel(view);
    const pickMarket = (view: MarketView) => {
        setBothMarkets(view === 'both');
        if (view !== 'both') changeMarket(view);
    };
    const marketGroup = <div role="group" aria-label={t("selectMarket")} className={styles.discoveryMarkets}>
        {(['KR', 'US'] as const).map(market => <button key={market} type="button" aria-pressed={!bothMarkets && country === market}
            onClick={() => pickMarket(market)}><span>{marketLabel(market)}</span></button>)}
        <button type="button" aria-pressed={bothMarkets} onClick={() => setBothMarkets(true)}><span>{discoveryText('marketBoth')}</span></button>
    </div>;
    const marketSelect = (
        <button type="button" data-tool="market" aria-haspopup="dialog" aria-expanded={pickingMarket} className={styles.marketSelect} onClick={() => setPickingMarket(true)}>
            <span className="sr-only">{t("selectMarket")} </span>{viewLabel(marketView)}<ChevronDown size={16} aria-hidden="true" />
        </button>
    );
    const marketChoices = (): MarketOption[] => {
        const markets = (['KR', 'US'] as const).map(market => {
            const rows = market === country ? baseList : otherRows;
            const scan = market === country ? trialDraft : trialOther;
            const { total, stocks } = trial ? trialPreview(scan?.data, market, MARKET_HINT_SIZE)
                : !rows || scanLoading || resultsFailed ? { total: null, stocks: [] } : previewOf(rows, market, MARKET_HINT_SIZE);
            return { view: market, label: marketLabel(market), total, hint: stocks.map(stock => stockName(stock, market)).join(' · ') };
        });
        const total = markets.reduce<number | null>((sum, market) => sum === null || market.total === null ? null : sum + market.total, 0);
        return [...markets, { view: 'both', label: viewLabel('both'), total, hint: discoveryText('marketBothHint') }];
    };
    const draftCounts = previewMarkets.map(market => market.total);
    const draftCount = draftCounts.some(total => total === null) ? null : discoveryText('starCountAfter', { count: draftCounts.reduce<number>((sum, total) => sum + total!, 0) });
    const closeResults = () => {
        setResultsOpen(false);
        if (!mobile) window.scrollTo({ top: 0 });
    };
    const resultsSheet = !!(draftRecipe.progression && appliedRecipe && !appliedProgressionIneligible);

    const showMore = () => setDisplayCount(count => count + DAILY_PAGE_SIZE);
    const lockedMore = previewCapped ? (
            <div className={cn(styles.panelSurface, "m-3 p-5 text-center")}>
                <Lock size={18} className="mx-auto mb-3 text-neutral-400" />
                <p className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                    {t("moreStocks", { count: matchedTotal - PREVIEW_SIZE })}
                </p>
                <p className="mt-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                    {t("signInHint")}
                </p>
                <button
                    onClick={requireLogin}
                    className={cn(styles.actionPrimary, "mt-4")}
                >
                    {t("signInMore")}
                </button>
            </div>
    ) : trial && matchedTotal > filteredList.length && (
            <div className={cn(styles.panelSurface, "m-3 p-5 text-center")}>
                <Lock size={18} className="mx-auto mb-3 text-neutral-400" />
                <p className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                    {t("moreStocks", { count: matchedTotal - filteredList.length })}
                </p>
                <a href={trial.href} className={cn(styles.actionPrimary, "mt-4")}>{trial.label}</a>
                <p className="mt-1.5 text-xs text-neutral-500 dark:text-neutral-400">{trial.note}</p>
            </div>
    );

    return (
        <div ref={restoreScroll} id="screener-page" className={cn(styles.page, "landing-style-page min-h-[calc(100dvh-var(--navigation-h,48px))] bg-surface-canvas dark:bg-surface-dark-canvas text-neutral-900 dark:text-neutral-100")}>
            <ToastContainer toasts={toasts} onRemove={removeToast} />

            <PageHeader
                title={nav("discoverStocks")}
                mobileTitleInNavigation
                mobileCompact
                mobileTitleOnScroll
                compactMetaOnScrollOnly
                compactMeta={<span className="text-xs">
                    {country === 'KR' ? t("kr") : t("us")} · {isLoading
                        ? t("loading")
                        : resultsFailed
                            ? t("failed")
                            : !appliedRecipe ? formattedDate : t("count", { count: matchedTotal })}
                </span>}
                meta={
                    isLoading ? (
                        <span className="flex items-center gap-1.5">
                            <Loader2 size={11} className="animate-spin" />
                            {t("loadingResult", { result: resultName })}
                        </span>
                    ) : resultsFailed ? (
                        <span>{t("failedResult", { result: resultName })}</span>
                    ) : (
                        <>
                            {formattedDate && <span className="font-mono">{formattedDate}</span>}
                            {scanningInProgress && <span> · {formattedPrevDate ? t("scanningDate", { date: formattedPrevDate }) : t("scanning")}</span>}
                        </>
                    )
                }
                share={discoveryOverBudget ? undefined : { path: sharePath }}
                actions={<>
                    <button type="button" onClick={handleRefresh} disabled={isLoading || isRefreshing} className={PAGE_ACTION_CLS}>
                        <RefreshCw size={16} aria-hidden="true" className={isLoading || isRefreshing ? "motion-safe:animate-spin" : undefined} />
                        {t("refresh")}
                    </button>
                </>}
            />

            {ncavDailyList.country === country && (ncavDailyList.refreshing || (ncavDailyList.receivedAt !== null && ncavDailyList.error)) && (
                <div className="service-container">
                    <ScanRefreshNotice refreshing={ncavDailyList.refreshing} error={ncavDailyList.error} onRetry={handleRefresh} />
                </div>
            )}

            {isAdmin && <div data-admin-row className="border-b border-neutral-200 bg-surface-card dark:border-surface-dark-border dark:bg-surface-dark-card">
                <div className="service-container flex items-center gap-2">
                        <div className="relative ml-auto min-w-0 max-w-[168px] rounded-full py-1.5 focus-within:ring-2 focus-within:ring-brand-ink focus-within:ring-offset-2 dark:focus-within:ring-offset-surface-dark-card">
                            <div className={cn(
                                "pointer-events-none flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold",
                                datesError ? "border-red-200 bg-red-50 text-red-600 dark:border-red-900 dark:bg-red-950/30 dark:text-red-400" : "border-neutral-200 bg-neutral-50 text-neutral-600 dark:border-surface-dark-border dark:bg-surface-dark-hover dark:text-neutral-300",
                                datesLoading && "opacity-50",
                            )} aria-hidden="true">
                                {datesLoading ? <Loader2 size={13} className="shrink-0 animate-spin" /> : <CalendarDays size={13} className="shrink-0" />}
                                <span className="truncate">{datesError ? t("view.dateFailed") : selectedDate === "latest" ? t("view.latestScan") : (date => weeklyPeriod ? t("view.weeklyLabel", { date }) : date)(selectedDate.replace("weekly:", "").replace(/^(\d{4})(\d{2})(\d{2})$/, "$1.$2.$3"))}</span>
                                <ChevronDown size={12} className="shrink-0 text-neutral-400" />
                            </div>
                            <select
                                id="screener-date"
                                aria-label={datesError ? t("view.dateAriaFailed") : t("view.dateAria")}
                                value={selectedDate}
                                onChange={event => {
                                    setSelectedDate(event.target.value);
                                    setDisplayCount(DAILY_PAGE_SIZE);
                                }}
                                disabled={datesLoading || datesError}
                                className="absolute inset-0 h-full w-full cursor-pointer rounded-full opacity-0 disabled:cursor-wait"
                            >
                                <option value="latest">{t("view.latestScan")}</option>
                                {availableDates.map(date => (
                                    <option key={date} value={date}>{date.slice(0, 4)}.{date.slice(4, 6)}.{date.slice(6, 8)}</option>
                                ))}
                                {weeklyPeriods.length > 0 && <optgroup label={t("view.weeklyArchive")}>
                                    {weeklyPeriods.map(period => (
                                        <option key={period} value={`weekly:${period}`}>{t("view.weeklyStart", { date: `${period.slice(0, 4)}.${period.slice(4, 6)}.${period.slice(6, 8)}` })}</option>
                                    ))}
                                </optgroup>}
                            </select>
                        </div>
                </div>
            </div>}

            <div ref={bindDiscoveryLocation} className={cn("service-container pt-2 md:pt-5", styles.discoveryPage)} data-map={draftRecipe.progression || undefined} data-results={resultsSheet && resultsOpen || undefined}>
                {!draftRecipe.progression && <div className={styles.progressionNotice}>
                    <span>{discoveryText('legacyProgressionNotice')}</span>
                    <button type="button" className={styles.actionQuiet} disabled={sessionStatus === 'loading'} onClick={startProgression}>
                        {discoveryText('startProgression')}
                    </button>
                </div>}
                {progressionIneligible && <div className={styles.progressionNotice} role="status">
                    <span>{discoveryText('progressionIneligible')}</span>
                    {sharedDiscovery && !startedProgression && <button type="button" className={styles.actionQuiet} disabled={sessionStatus === 'loading'} onClick={startProgression}>
                        {discoveryText('resumeProgression')}
                    </button>}
                </div>}
                {resultsFailed && !scanLoading && <div role="alert" className="mb-3 flex flex-wrap items-center gap-2 text-sm">
                    <span>{discoveryText('failed')}</span>
                    <button type="button" onClick={handleRefresh} className={styles.action}>{t("retry")}</button>
                </div>}
                <div className={styles.discoveryLayout}>
                    {!draftRecipe.progression && <div className={styles.discoveryToolbar}>{marketGroup}</div>}
                    <DiscoveryEditor userId={accountId} country={country} recipe={draftRecipe} onChange={editDraft} points={points} blocked={progressionIneligible} canReset={isAdmin} marketCountFor={marketCountFor}
                        signupBonus={trial && sessionStatus === 'unauthenticated' ? signupBonus : undefined}
                        applyLabel={savesFromBar ? discoveryText(saveState ? SAVE_LABELS[saveState] : 'saveBuild') : undefined}
                        applyState={savesFromBar ? saveState : undefined}
                        countFor={recipe => trial ? trialDraft?.data?.counts[discoveryCode(country, recipe)] ?? null
                            : scanLoading || resultsFailed ? null : applyDiscovery(baseList, country, recipe).length}
                        droppedFor={trial || scanLoading || resultsFailed ? undefined : (from, to) => droppedByDiscovery(baseList, country, from, to, DROPPED_SHOWN)}
                        raceFor={raceReady ? (from, to) => rankSteps(baseList, country, [{ label: discoveryText('raceNow'), recipe: from }, { label: discoveryText('raceAfter'), recipe: to }], KEYSTONE_RACE_SIZE, raceName) : undefined}
                        stocks={<LiveStocks t={discoveryText} markets={shownMarkets} size={LIVE_SIZE} disabled={discoveryOverBudget} onOpen={openPreviewStock} onShowAll={applyRecipe} />}
                        market={mobile ? marketSelect : marketGroup} onShowAll={showResults} selectedLand={selectedLand} onSelectLand={setSelectedLand} onHero={setHeroLand} world={{ isOpen: isWorldOpen, needsSave: !!accountId && needsSave, onEnter: entry => void enterWorld(entry) }} isle={country === 'KR' ? { lead: led?.code === draftCode ? led.lead : null, onOpen: () => setIsleOpen(true) } : undefined} onApply={applyFromBar} />
                    <div className={styles.discoverySide}>
                        {draftRecipe.progression
                            ? <HeroPanel country={country} recipe={draftRecipe} points={points} count={draftCount} land={heroLand} userId={accountId}
                                attendance={isLoggedIn ? attendance : null} signup={trial && sessionStatus !== 'loading' ? { bonus: signupBonus, done: isLoggedIn } : undefined} />
                            : <DiscoveryRecords country={country} recipe={draftRecipe} points={points} />}
                        {draftRecipe.progression && sessionStatus !== 'loading' && <ForgeButton userId={accountId} country={country} recipe={draftRecipe} onSelectLand={setSelectedLand} onExpedition={() => setExpeditionOpen(true)} />}
                        {draftRecipe.progression && sessionStatus !== 'loading' && <ExpeditionButton userId={accountId} attendance={attendance} country={country} recipe={draftRecipe} build={draftToSave}
                            blocked={discoveryOverBudget} mailing={{ settings: mailing, buildSaved: !!accountBuild, confirmToken: mailingConfirm && /^[a-f0-9-]{36}$/.test(mailingConfirm) ? mailingConfirm : null,
                                onSettings: setMailingUpdate, onReload: () => { setMailingUpdate(undefined); retryMailing(); } }}
                            wearing={{ blocked: build => !isAdmin && dropsLands(build), wear: wearBuild }}
                            open={expeditionOpen} initialView={expeditionLink ?? 'now'} onOpen={() => setExpeditionOpen(true)}
                            onClose={() => setExpeditionOpen(false)} onSettled={() => { if (expeditionLink) router.replace(SCREENER_PATH, { scroll: false }); }} />}
                        <BuildPreview t={discoveryText} disabled={discoveryOverBudget} markets={shownMarkets} onOpen={openPreviewStock}
                            onShowAll={applyRecipe} />
                    </div>
                    {worldEntry && <WorldMap entry={worldEntry} onEntered={onWorldEntered} onClose={() => setWorldEntry(null)} />}
                    {isleOpen && <IsleSheet userId={accountId} code={draftCode} hasLands={recipePoints(draftRecipe) > 0} isBlocked={discoveryOverBudget} onLead={onLead} onClose={() => setIsleOpen(false)} />}
                    {spoils.relics[0] && <RelicFound key={spoils.relics[0].id} t={discoveryText} relic={spoils.relics[0]}
                        onKeep={() => setSpoils(current => ({ ...current, relics: current.relics.slice(1) }))} />}
                    {!spoils.relics[0] && spoils.transform && <HeroTransform t={discoveryText} transform={spoils.transform}
                        onClose={() => setSpoils(current => ({ ...current, transform: undefined }))} />}
                    {appliedRecipe && !appliedProgressionIneligible && <BuildResults t={discoveryText} ref={resultsRef} country={country} rows={accessibleList} total={matchedTotal} scanDate={scanDate}
                        open={resultsSheet ? resultsOpen : undefined} onClose={closeResults}
                        markets={bothMarkets ? previewMarkets.map(market => ({ country: market.country, label: market.label })) : undefined} onMarket={applyRecipe}
                        limit={displayCount} onMore={hasMore ? showMore : undefined} lands={resultsSheet && <RecipeLands country={country} recipe={appliedRecipe} />} notice={resultsOutdated ? discoveryText('reapply') : undefined}
                        status={isLoading ? 'loading' : filteredList.length > 0 ? 'ready'
                            : resultsFailed ? { message: t("view.scanLoadFailed"), retry: { label: t("retry"), run: handleRefresh } }
                            : { message: `${t("noMatch")}. ${discoveryText('editNotice')}` }}
                        footer={lockedMore}
                        share={{ strategy: appliedStrategy ? discoveryText(`collectionStrategies.${appliedStrategy}.name`) : recipeTitle(appliedRecipe, discoveryText, strategyText), path: `/build?r=${discoveryCode(country, appliedRecipe)}` }}
                        actions={{
                            nameOf: row => stockName(row as { ticker: string; name: string; eng_name?: string }),
                            isWatched: row => isWatched(row.ticker, row.name),
                            onToggleWatch: row => void handleToggleLike(row.ticker, row.name),
                            analysisHref: row => analysisHref(country === 'US' ? row.ticker : row.name, returnPath),
                            onOpenAnalysis: rememberPosition,
                        }} />}
                    {pickingMarket && <MarketSheet t={discoveryText} value={marketView} options={marketChoices()} onPick={pickMarket} onClose={() => setPickingMarket(false)} />}
                    {choosingMarket && <>
                        <div className={styles.marketChoiceDim} onClick={() => setChoosingMarket(false)} aria-hidden="true" />
                        <div role="dialog" aria-modal="true" aria-labelledby="market-choice-title" className={styles.marketChoice}
                            onKeyDown={event => { if (event.key === 'Escape') setChoosingMarket(false); }}>
                            <SheetHead className={styles.marketChoiceHead} closeLabel={discoveryText('close')} onClose={() => setChoosingMarket(false)}>
                                <h3 id="market-choice-title">{discoveryText('chooseMarket')}</h3>
                            </SheetHead>
                            {(['KR', 'US'] as const).map((market, index) => <button key={market} type="button" autoFocus={index === 0}
                                className="service-button min-h-12 px-4 text-base font-semibold" onClick={() => { setChoosingMarket(false); applyRecipe(market); }}>
                                {discoveryText('marketResults', { market: marketLabel(market) })}
                            </button>)}
                        </div>
                    </>}
                </div>
            </div>
        </div>
    );
}

export default function ScreenerPage(props: ScreenerScreenProps) {
    return (
        <Suspense fallback={
            <div className="flex items-center justify-center min-h-screen bg-surface-canvas dark:bg-surface-dark-canvas">
                <Loader2 className="animate-spin text-brand-ink" size={24} />
            </div>
        }>
            <ScreenerContent {...props} />
        </Suspense>
    );
}
