"use client";

import { ChevronRight, CircleCheck, LoaderCircle, Mail, X } from "lucide-react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { defaultLocale, isLocale, localeNames } from "@/i18n/locales";
import { useCallback, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { DEFAULT_MAILING_PREFERENCE, mailingMarkets, mailingPreference, parseMailingPreference, scanAgeDays, shortScanDate, STALE_SCAN_DAYS } from "@/lib/mailingPreferences";
import { MAILING_PICKS_PER_MARKET, buildSetting, keptAppliedLevels, withAppliedLevel, type Build, type ConditionId } from "@/app/(screener)/screener/build";
import { useBuildText } from "@/app/(screener)/screener/buildText";
import { InvestmentBuild } from "@/app/(screener)/screener/components/InvestmentBuild";
import { BuildAchievements, type Achievement } from "@/app/(screener)/screener/components/BuildAchievements";
import { useClientQuery } from "@/lib/utils/clientQuery";
import { apiRequest } from "@/lib/features/apiRequest";
import { useMobilePageHeader } from "@/components/mobile-page-header";
import { EARLY_ACCESS } from "@/lib/researchAccess";
import PlanPicker, { usePlanPicker } from "@/app/(profile)/billing/PlanPicker";
import MailingLivePreview, { type LivePick } from "./MailingLivePreview";
import styles from "./settings.module.css";

type Preview = { count: number; stocks: LivePick[]; counts: Record<string, number>; scanDate?: string | null };

type Settings = { accountEmail: string | null; recipient: string | null; pendingRecipient: string | null; cloudflarePending?: boolean; recipientNeedsVerification?: boolean; preference?: string; locale?: string | null;
    /** 투자 빌드 포인트. 기본 10에 업적(achievements)마다 1씩 더한다. */
    points?: number; achievements?: Achievement[];
    /** 구독을 시작한 시각(초). 받고 있을 때만 온다. 구독 1주·4주·8주 업적을 여기서 센다. */
    subscribedAt?: number };

/** 저장된 조건이 옛 형식이거나 깨져 있으면 기본 조건으로 연다. */
const readSaved = (value?: string) => parseMailingPreference(value) ? value! : DEFAULT_MAILING_PREFERENCE;

/** 로그인 전(signedIn=false)에는 시장과 빌드만 찍고 요금제 창으로 넘긴다. 요금제를 골라 로그인하고 돌아오면(autoSubscribe)
 *  가입한 메일로 그 빌드를 바로 신청하고, 유료를 골랐으면 next 로 결제를 이어 간다. */
export default function MemberMailingSettings({ signedIn, confirmToken, initialPreference, autoSubscribe, next }: {
    signedIn: boolean; confirmToken: string | null; initialPreference: string | null; autoSubscribe: boolean; next: string | null;
}) {
    const router = useRouter();
    const t = useTranslations("mailingSettings");
    const locale = useLocale();
    const [settings, setSettings] = useState<Settings | null>(null);
    const ready = !signedIn || settings !== null;
    const [email, setEmail] = useState("");
    const [preference, setPreference] = useState(initialPreference ?? DEFAULT_MAILING_PREFERENCE);
    const { markets, build, applied } = parseMailingPreference(preference) ?? parseMailingPreference(DEFAULT_MAILING_PREFERENCE)!;
    // 미리보기 숫자는 시장 하나만 센다. 둘 다 고르면 국내 기준이다.
    const previewCountry = markets.includes("KR") ? "KR" : "US";
    const buildText = useBuildText(markets[0] ?? "KR");
    // 낮추거나 꺼 둔 스킬까지 담은 빌드 설정. 후보 수도 이 문자열로 찾는다.
    const digits = buildSetting(build, applied);
    const previewUrl = `/api/mailing-preview?country=${previewCountry}&build=${digits}`;
    const loadPreview = useCallback((signal: AbortSignal) =>
        fetch(previewUrl, { signal })
            .then(response => response.ok ? response.json() as Promise<Preview> : null), [previewUrl]);
    const { result: previewResult } = useClientQuery(ready ? loadPreview : null, `${previewCountry}:${digits}:${locale}`);
    // 둘 다 고르면 미국 후보 수도 따로 센다.
    const bothMarkets = markets.length > 1;
    const usPreviewUrl = `/api/mailing-preview?country=US&build=${digits}`;
    const loadUsCount = useCallback((signal: AbortSignal) =>
        fetch(usPreviewUrl, { signal })
            .then(response => response.ok ? response.json() as Promise<Preview> : null), [usPreviewUrl]);
    const { result: usPreviewResult } = useClientQuery(ready && bothMarkets ? loadUsCount : null, `US:${digits}`);
    const [counts, setCounts] = useState<Record<string, number>>({});
    const [seenPreview, setSeenPreview] = useState(previewResult);
    const [seenUsPreview, setSeenUsPreview] = useState(usPreviewResult);
    // 시장마다 스캔 날짜가 다를 수 있어 후보 수 옆에 시장별 기준일을 붙인다. 스캔이 멈춰 오래됐으면 'N일 전'으로 적는다. 빌드를 바꿔 다시 받는 동안에도 마지막 날짜를 둔다.
    const [scanDates, setScanDates] = useState<Partial<Record<"KR" | "US", string>>>({});
    // 빌드를 바꾸는 동안 데스크톱 미리보기가 비지 않게 시장마다 마지막 결과를 둔다.
    const [picks, setPicks] = useState<Partial<Record<"KR" | "US", Preview>>>({});
    const mergeCounts = (country: "KR" | "US", fresh?: Preview | null) => {
        if (!fresh) return;
        setCounts(current => ({ ...current, ...Object.fromEntries(Object.entries(fresh.counts).map(([key, value]) => [`${country}:${key}`, value])) }));
        setPicks(current => ({ ...current, [country]: fresh }));
        const age = scanAgeDays(fresh.scanDate);
        const date = age !== null && age > STALE_SCAN_DAYS ? t("scanDaysAgo", { days: age }) : shortScanDate(fresh.scanDate);
        if (date) setScanDates(current => current[country] === date ? current : { ...current, [country]: date });
    };
    if (previewResult !== seenPreview) {
        setSeenPreview(previewResult);
        mergeCounts(previewCountry, previewResult?.data);
    }
    if (usPreviewResult !== seenUsPreview) {
        setSeenUsPreview(usPreviewResult);
        mergeCounts("US", usPreviewResult?.data);
    }
    // full 스킬은 적용 레벨을 낮춰 뒀어도 찍은 레벨 그대로 센다(스킬 창의 레벨 줄).
    const settingFor = (variant: Build, full?: ConditionId) =>
        buildSetting(variant, full ? withAppliedLevel(variant, applied, full, variant[full] ?? 0) : applied);
    const countFor = (variant: Build, full?: ConditionId) => counts[`${previewCountry}:${settingFor(variant, full)}`] ?? null;
    const marketCountFor = bothMarkets ? (variant: Build, full?: ConditionId) => [
        { label: t("countKR"), date: scanDates.KR, count: counts[`KR:${settingFor(variant, full)}`] ?? null },
        { label: t("countUS"), date: scanDates.US, count: counts[`US:${settingFor(variant, full)}`] ?? null },
    ] : undefined;
    const form = useRef<HTMLFormElement>(null);
    const [pendingAction, setPendingAction] = useState<string | null>(null);
    const busy = pendingAction !== null;
    const sendingTest = pendingAction === "send-now";
    const flashTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const [flash, setFlash] = useState("");
    const showFlash = useCallback((message: string) => {
        clearTimeout(flashTimer.current);
        setFlash(message);
        flashTimer.current = setTimeout(() => setFlash(""), 4000);
    }, []);
    // 업적으로 포인트가 늘었으면 안내 칩 끝에 붙인다.
    const withGain = useCallback((message: string, before: Settings | null | undefined, after: Settings) => {
        const gained = (after.points ?? 0) - (before?.points ?? after.points ?? 0);
        const note = gained > 0 ? t("flashAchievement", { count: gained }) : "";
        return message && note ? `${message} · ${note}` : message || note;
    }, [t]);
    // 주소의 next 는 신청을 마치면 지운다. 결제로 이어 가는 버튼은 그 뒤에도 남긴다.
    const [payNext] = useState(next);
    const loadSettings = useCallback(async () => {
        const loaded = await apiRequest("/billing/mailing");
        const current: Settings | undefined = loaded?.success ? loaded.data : undefined;
        const target = current?.recipient ?? current?.accountEmail;
        // 요금제를 고르고 로그인해 돌아왔으면 가입한 메일(이미 받는 주소가 있으면 그 주소)로 찍은 빌드를 바로 신청한다.
        if (!autoSubscribe || !initialPreference || !current || !target || current.pendingRecipient
            || (current.recipient && current.preference === initialPreference)) return loaded;
        const result = await apiRequest("/billing/mailing", { method: "POST", body: { action: "subscribe", email: target, preference: initialPreference, locale } });
        if (!result.success) return { ...loaded, autoError: result.error };
        window.history.replaceState(null, "", "/mailing");
        showFlash(withGain(result.data.pendingRecipient ? t("flashVerify") : t("flashSubscribed"), current, result.data));
        return { ...result, autoSubscribed: true };
    }, [autoSubscribe, initialPreference, locale, showFlash, t, withGain]);
    const { result: loadedSettings, retry } = useClientQuery(signedIn ? loadSettings : null, initialPreference ?? "");
    const [appliedSettings, setAppliedSettings] = useState(loadedSettings);
    const loading = signedIn && !loadedSettings;
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [sendResult, setSendResult] = useState<{ message: string; error: boolean } | null>(null);
    const [checkingTest, setCheckingTest] = useState(false);
    const mounted = useRef(false);
    const stopPolling = useRef<(() => void) | null>(null);
    const attachSettings = useCallback((node: HTMLElement | null) => {
        if (!node) return;
        mounted.current = true;
        return () => {
            mounted.current = false;
            stopPolling.current?.();
            clearTimeout(flashTimer.current);
        };
    }, []);
    const header = useMobilePageHeader();
    const planPicker = usePlanPicker();
    const [statusHidden, setStatusHidden] = useState(false);
    // 신청한 사람은 받는 곳·시장을 거의 안 바꾸므로 모바일에서 한 장으로 접어 둔다.
    const [editingSettings, setEditingSettings] = useState(false);
    const [mailSheetOpen, setMailSheetOpen] = useState(false);

    // 모바일에서 상태 카드가 헤더 뒤로 지나가면 신청 상태를 헤더에 띄운다.
    const statusBox = useRef<HTMLDivElement | null>(null);
    const observeStatus = useCallback((status: HTMLDivElement | null) => {
        statusBox.current = status;
        const bar = document.querySelector<HTMLElement>("[data-navigation-header]");
        if (!status || !bar) return;
        const update = () => setStatusHidden(status.getBoundingClientRect().bottom <= bar.getBoundingClientRect().bottom);
        update();
        window.addEventListener("scroll", update, { passive: true });
        window.addEventListener("resize", update);
        return () => {
            window.removeEventListener("scroll", update);
            window.removeEventListener("resize", update);
        };
    }, []);

    if (loadedSettings !== appliedSettings) {
        setAppliedSettings(loadedSettings);
        if (loadedSettings?.data?.success) {
            const next: Settings = loadedSettings.data.data;
            setSettings(next);
            setPreference(initialPreference ?? readSaved(next.preference));
            setEmail(next.pendingRecipient ?? next.recipient ?? next.accountEmail ?? "");
            if (loadedSettings.data.autoSubscribed) setNotice(next.pendingRecipient ? t("noticeVerify") : t("noticeSubscribed"));
            if (loadedSettings.data.autoError) setError(loadedSettings.data.autoError);
        } else if (loadedSettings) {
            setError(loadedSettings.data?.error ?? t("loadError"));
        }
    }

    function pollTestStatus(id: string, recipient: string) {
        setCheckingTest(true);
        const startedAt = Date.now();
        let active = true;
        let timer: ReturnType<typeof setTimeout>;
        function finish(message: string, error: boolean) {
            setSendResult({ message, error });
            stopPolling.current?.();
            setCheckingTest(false);
        }
        async function checkStatus() {
            const result = await apiRequest(`/billing/mailing?testRequestId=${encodeURIComponent(id)}`);
            if (!active) return;
            const elapsed = Date.now() - startedAt;
            if (result.success && result.data.status === "sent") {
                finish(t("testSent", { recipient }), false);
            } else if (result.success && result.data.status === "failed") {
                finish(t("testFailed"), true);
            } else if ((result.success && result.data.status === "unknown")
                || elapsed >= 600_000 || [400, 401, 403, 404].includes(result.status)) {
                finish(t("testUnknown"), true);
            } else {
                timer = setTimeout(checkStatus, elapsed < 60_000 ? 2000 : 10_000);
            }
        }
        stopPolling.current = () => {
            active = false;
            clearTimeout(timer);
            stopPolling.current = null;
        };
        void checkStatus();
    }

    async function update(body: { action: "send-now" | "unsubscribe" | "confirm" | "subscribe" | "check-verification"; email?: string; token?: string; preference?: string }) {
        if (busy) return;
        setPendingAction(body.action);
        setError("");
        setNotice("");
        if (body.action === "send-now") {
            setSendResult(null);
            stopPolling.current?.();
            setCheckingTest(false);
        }
        // 메일과 서버 안내 문구를 화면 언어로 받는다.
        const result = await apiRequest("/billing/mailing", { method: "POST", body: { ...body, locale } });
        if (!mounted.current) return;
        setPendingAction(null);
        if (body.action === "send-now") {
            setSendResult({
                message: result.success
                    ? result.status === 202
                        ? t("testAccepted", { recipient: result.data.recipient })
                        : t("testSent", { recipient: result.data.recipient })
                    : result.error,
                error: !result.success,
            });
            if (result.success && result.status === 202 && typeof result.data.requestId === "string") {
                pollTestStatus(result.data.requestId, result.data.recipient);
            }
            return;
        }
        if (!result.success) {
            setError(result.error);
            return;
        }
        const next: Settings = result.data;
        const before = settings;
        setSettings(next);
        // 해제는 받는 주소만 지운다. 칸까지 비우면 가입 이메일이 없는 계정은 다시 신청할 주소가 사라진다.
        if (body.action !== "unsubscribe") setEmail(next.pendingRecipient ?? next.recipient ?? next.accountEmail ?? "");
        if (body.action === "subscribe" && next.preference !== body.preference) {
            setError(t("saveFailed"));
            return;
        }
        if (body.action === "subscribe") {
            setEditingSettings(false);
            showFlash(withGain(next.pendingRecipient ? t("flashVerify") : subscribedNow ? t("flashSaved") : t("flashSubscribed"), before, next));
            setNotice(next.pendingRecipient ? t("noticeVerify") : subscribedNow ? t("noticeSaved") : t("noticeSubscribed"));
        }
        if (body.action === "unsubscribe") {
            setSendResult(null);
            stopPolling.current?.();
            setCheckingTest(false);
            showFlash(t("flashUnsubscribed"));
            setNotice(t("noticeUnsubscribed"));
        }
        if (body.action === "check-verification") {
            setNotice(next.pendingRecipient ? t("noticePending") : t("noticeChecked"));
        }
        if (confirmToken || (initialPreference && body.action === "subscribe")) router.replace("/mailing");
    }

    // 빌드 공유 업적. 이미 받았으면 다시 알리지 않는다.
    const claimShare = settings && !settings.achievements?.some(item => item.id === "share") ? async () => {
        const result = await apiRequest("/billing/mailing", { method: "POST", body: { action: "achieve", achievement: "share", locale } });
        if (!mounted.current || !result.success) return;
        const before = settings;
        setSettings(result.data);
        const message = withGain("", before, result.data);
        if (message) showFlash(message);
    } : undefined;

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (markets.length === 0) return;
        if (unchanged) {
            setNotice(t("noticeUnchanged"));
            return;
        }
        void update({ action: "subscribe", email: email.trim(), preference });
    }

    // 메일은 저장할 때의 서비스 언어로 나간다. 저장한 적 없으면 한국어. 언어를 바꾸면 다시 저장해야 바뀐다.
    const mailLocale = isLocale(settings?.locale) ? settings.locale : defaultLocale;
    const subscribedNow = Boolean(settings?.recipient && !settings.recipientNeedsVerification);
    const unchanged = subscribedNow && email.trim().toLowerCase() === settings?.recipient?.toLowerCase()
        && preference === readSaved(settings?.preference) && mailLocale === locale;

    const toggleMarket = (id: "KR" | "US", on: boolean) => {
        const next = new Set(markets);
        if (on) next.add(id);
        else next.delete(id);
        setPreference(mailingPreference([...next], build, applied));
    };

    // 인증을 마치기 전에는 메일이 오지 않으므로, 스크롤 위치와 상관없이 헤더에서 눈에 띄게 알린다.
    const needsVerification = Boolean(settings?.pendingRecipient);
    const chip = flash || (subscribedNow ? t("chipOn", { language: localeNames[mailLocale] }) : t("chipOff"));
    const showVerification = () => {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        statusBox.current?.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
    };

    // 데스크톱은 위에 신청 상태·받는 곳·시장을 한 줄로, 아래에 빌드와 내일 받을 메일을 나란히 둔다.
    // 모바일 순서를 지키려고 DOM 은 그대로 두고 칸 이름으로만 옮긴다.
    const welcomeShown = Boolean(settings && !settings.recipient && !settings.pendingRecipient && !autoSubscribe);
    const statusShown = Boolean(settings && (settings.recipient || settings.pendingRecipient || confirmToken));
    // 로그인 전에는 받는 곳·신청 상태가 없어 시장을 한 줄로 쓴다.
    const rows = !settings ? ["market market market", "build build mailhead", "build build mail"] : [
        welcomeShown && "welcome welcome welcome",
        statusShown ? "status recipient market" : "recipient recipient market",
        "build build mailhead",
        subscribedNow && "build build test",
        "build build mail",
    ].filter(Boolean) as string[];
    const desktopGrid = {
        "--mailing-areas": rows.map(row => `"${row}"`).join(" "),
        "--mailing-rows": rows.map((_, index) => index === rows.length - 1 ? "1fr" : "auto").join(" "),
    } as CSSProperties;
    const liveSections = markets.map(market => ({
        market,
        count: picks[market]?.count ?? null,
        stocks: picks[market]?.stocks ?? null,
    }));
    const liveBusy = previewResult === undefined || (bothMarkets && usPreviewResult === undefined);
    const settingsCollapsed = subscribedNow && !editingSettings;
    const livePreview = <MailingLivePreview buildName={buildText.buildName(build)} sections={liveSections} busy={liveBusy} />;
    // 데스크톱은 옆 칸에 이미 보이므로 그쪽으로 옮기고, 모바일은 아래에서 시트로 연다.
    const showMail = () => {
        if (window.matchMedia("(min-width: 1024px)").matches) {
            document.getElementById("mailing-live")?.scrollIntoView({ block: "start", behavior: "smooth" });
        } else setMailSheetOpen(true);
    };
    const closeMailSheet = useCallback(() => setMailSheetOpen(false), []);
    const attachMailSheet = useCallback((sheet: HTMLDivElement | null) => {
        if (!sheet) return;
        sheet.querySelector<HTMLButtonElement>("button")?.focus();
        const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") closeMailSheet(); };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [closeMailSheet]);

    const testButton = (
        <button type="button" onClick={() => void update({ action: "send-now" })} disabled={busy || checkingTest}
            className={`service-button inline-flex min-h-11 items-center gap-2 px-4 text-sm font-semibold ${sendingTest ? "disabled:opacity-100" : "disabled:opacity-50"}`}>
            {sendingTest
                ? <LoaderCircle aria-hidden="true" className="size-4 shrink-0 motion-safe:animate-spin" />
                : <Mail aria-hidden="true" className="size-4 shrink-0" />}
            <span className="inline-grid">
                <span aria-hidden={sendingTest} className={`col-start-1 row-start-1 ${sendingTest ? "invisible" : ""}`}>
                    {t("sendTest")}
                </span>
                {sendingTest && <span className="col-start-1 row-start-1 justify-self-start">{t("requesting")}</span>}
            </span>
        </button>
    );
    const testResult = <>
        <div role="status" className={sendResult && !sendResult.error
            ? "flex items-start gap-2 break-words text-sm font-medium text-emerald-800 dark:text-emerald-300"
            : "sr-only"}>
            {sendingTest && t("requestingStatus")}
            {sendResult && !sendResult.error && <>
                <CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <span className="min-w-0">{sendResult.message}</span>
            </>}
        </div>
        {sendResult?.error && <p role="alert" className="break-words text-sm">{sendResult.message}</p>}
    </>;
    const testMail = <div className="space-y-2">{testButton}{testResult}</div>;

    return (
        <main ref={attachSettings} style={ready ? desktopGrid : undefined}
            className={`${styles.page} mx-auto w-full max-w-3xl space-y-5 px-4 py-6 sm:px-6 lg:max-w-[1440px] lg:space-y-0 lg:px-6 ${ready ? styles.desktopGrid : ""}`}>
            <h1 className="sr-only">{t("title")}</h1>
            {settings && (flash || statusHidden || needsVerification) && header?.primaryActionTarget && createPortal(
                needsVerification && !flash
                    ? <button type="button" onClick={showVerification} className="relative flex min-h-11 items-center">
                        <span className="inline-flex min-h-8 items-center gap-1.5 whitespace-nowrap rounded-full border-2 border-neutral-900 bg-brand px-3 text-xs font-extrabold text-brand-on shadow-[0_0_0_4px_rgb(247_165_1/0.35)]">
                            <Mail aria-hidden="true" className="size-3.5 shrink-0" />{t("verifyNeeded")}
                        </span>
                        <span aria-hidden="true" className="absolute right-0 top-1.5 size-2.5 rounded-full border-2 border-neutral-900 bg-red-500" />
                    </button>
                    : <span aria-hidden="true" className={`inline-flex min-h-7 items-center whitespace-nowrap rounded-full border border-brand px-2.5 text-xs font-bold ${flash ? "bg-brand text-brand-on" : "text-brand-ink"}`}>{chip}</span>,
                header.primaryActionTarget,
            )}

            {loading && <p role="status" className="text-sm">{t("loading")}</p>}
            {ready && <>
                {/* 아직 한 번도 신청하지 않은 사람(대개 방금 가입한 사람)에게 무료·유료로 무엇을 쓸 수 있는지 먼저 알린다. */}
                {welcomeShown && (
                    <section aria-labelledby="mailing-welcome" className={`${styles.welcome} lg:[grid-area:welcome]`}>
                        <h2 id="mailing-welcome">{t("welcome")}</h2>
                        <p>{initialPreference ? t("welcomeShared", { name: buildText.buildName(build) }) : t("welcomeBody")}</p>
                        <ul>
                            <li data-on="true"><b>{t("freeTitle")}</b>{t("freeMail")}<br />{t("freeSchedule")}</li>
                            <li><b>{t("researchTitle")}</b>{t("researchTools")}<br />{EARLY_ACCESS ? t("earlyAccess") : t("paidPass")}</li>
                        </ul>
                        <div>
                            <button type="button" className="service-button min-h-11 bg-brand px-3 text-sm font-bold text-brand-on"
                                onClick={() => form.current?.querySelector<HTMLInputElement>("input[name=email]")?.focus()}>{t("startFree")}</button>
                            <button type="button" className="service-button min-h-11 px-3 text-sm font-semibold" onClick={planPicker.show}>{t("viewPlans")}</button>
                        </div>
                    </section>
                )}
                {planPicker.open && <PlanPicker onClose={planPicker.close}
                    mailing={signedIn ? undefined : { preference, name: buildText.buildName(build) }} />}
                {settings && <>
                <div ref={observeStatus} className={`space-y-2 ${statusShown ? "lg:self-stretch lg:[grid-area:status]" : "lg:hidden"}`}>
                    {subscribedNow && (
                        <div className={styles.stamp}>
                            <b aria-hidden="true">{t("stampTop")}<br />{t("stampBottom")}</b>
                            <p className="min-w-0">
                                <strong>{t("subscribed")}</strong>
                                <span className="break-all">{t("recipientAddress", { email: settings.recipient ?? "" })}</span>
                            </p>
                            <button type="button" onClick={() => void update({ action: "unsubscribe" })} disabled={busy}
                                className={`service-button-quiet ${styles.unsubscribe}`}>{t("unsubscribe")}</button>
                        </div>
                    )}
                    {subscribedNow && payNext && (
                        <a href={payNext} className="service-button flex min-h-11 items-center justify-center bg-brand px-4 text-sm font-bold text-brand-on">{t(EARLY_ACCESS ? "continueEarlyAccess" : "continuePayment")}</a>
                    )}
                    {settings.recipientNeedsVerification && !settings.pendingRecipient && (
                        <div className="flex items-center gap-2">
                            <p className="min-w-0 flex-1 break-keep text-sm">{t("reverify")}</p>
                            <button type="button" onClick={() => void update({ action: "unsubscribe" })} disabled={busy}
                                className={`service-button-quiet ${styles.unsubscribe}`}>{t("unsubscribe")}</button>
                        </div>
                    )}
                    {settings.pendingRecipient && (
                        <div className={`${styles.stamp} ${styles.pending}`}>
                            <Mail aria-hidden="true" className="size-5 shrink-0" />
                            <p className="min-w-0">
                                <strong>{t("pendingTitle")}</strong>
                                <span className="block break-all">{t("pendingAddress", { email: settings.pendingRecipient })}</span>
                                <span className="block break-keep">{settings.cloudflarePending ? t("pendingCloudflare") : t("pendingLink")}</span>
                            </p>
                            {!subscribedNow && <button type="button" onClick={() => void update({ action: "unsubscribe" })} disabled={busy}
                                className={`service-button-quiet ${styles.unsubscribe}`}>{t("unsubscribe")}</button>}
                        </div>
                    )}
                    {settings.pendingRecipient && settings.cloudflarePending && (
                        <button type="button" onClick={() => void update({ action: "check-verification" })} disabled={busy}
                            className="service-button min-h-11 px-4 text-sm font-semibold disabled:opacity-50">
                            {t("checkVerification")}
                        </button>
                    )}
                    {confirmToken && (
                        <button type="button" onClick={() => void update({ action: "confirm", token: confirmToken })} disabled={busy}
                            className="service-button min-h-11 bg-brand px-4 text-sm font-semibold text-brand-on disabled:opacity-50">
                            {t("confirm")}
                        </button>
                    )}
                </div>
                {subscribedNow && <div className="hidden lg:block lg:[grid-area:test]">{testMail}</div>}
                </>}

                <form ref={form} onSubmit={submit} className="space-y-4 lg:contents lg:space-y-0">
                    {settingsCollapsed && (
                        <div className={`${styles.card} ${styles.summary}`}>
                            {[
                                { step: 1, label: t("recipient"), value: email },
                                { step: 2, label: t("market"), value: markets.map(id => t(`count${id}`)).join(" · ") },
                            ].map(row => <button key={row.step} type="button" aria-expanded={false} onClick={() => setEditingSettings(true)}>
                                <i>{row.step}</i>{row.label}<span>{row.value}</span><ChevronRight aria-hidden="true" className="size-4 shrink-0" />
                            </button>)}
                        </div>
                    )}
                    {settings && <section aria-labelledby="mailing-recipient" className={`${styles.card} lg:self-stretch lg:[grid-area:recipient] ${settingsCollapsed ? "max-lg:hidden" : ""}`}>
                        <div className="flex items-center justify-between gap-2">
                            <h2 id="mailing-recipient" className={styles.step}><i>1</i>{t("recipient")}</h2>
                            {subscribedNow && <div className="lg:hidden">{testButton}</div>}
                        </div>
                        <input aria-label={t("emailLabel")} name="email" type="email" required maxLength={254} value={email} autoComplete="email" disabled={busy}
                            onChange={event => setEmail(event.target.value)} className={styles.input} />
                        <p className={styles.hint}>{t("emailHint")}</p>
                        {subscribedNow && <div className="mt-2 space-y-2 lg:hidden">{testResult}</div>}
                        {settings.accountEmail && email !== settings.accountEmail && (
                            <button type="button" onClick={() => setEmail(settings.accountEmail ?? "")} disabled={busy}
                                className="service-button mt-3 min-h-11 px-3 text-sm font-semibold disabled:opacity-50">{t("useAccountEmail")}</button>
                        )}
                    </section>}
                    <fieldset disabled={busy} className={`${styles.card} lg:self-stretch lg:[grid-area:market] ${settingsCollapsed ? "max-lg:hidden" : ""}`}>
                        <legend className="sr-only">{t("marketsLegend")}</legend>
                        <p aria-hidden="true" className={styles.step}><i>{signedIn ? 2 : 1}</i>{t("market")}<small>{t("marketHint")}</small></p>
                        <div className={styles.markets}>
                            {mailingMarkets.map(({ id }) => {
                                const on = markets.includes(id);
                                return <label key={id} className={styles.market} data-on={on}>
                                    <input type="checkbox" checked={on} onChange={event => toggleMarket(id, event.target.checked)} />
                                    <b aria-hidden="true">{on ? "✓" : ""}</b>
                                    <span>{t(`market${id}`)}<small>{t(`exchanges${id}`)}</small></span>
                                </label>;
                            })}
                        </div>
                    </fieldset>
                    <section aria-labelledby="mailing-build" className="space-y-2 lg:[grid-area:build]">
                        <h2 id="mailing-build" className={styles.step}><i>{signedIn ? 3 : 2}</i>{t("build")}<small>{t("buildHint")}</small></h2>
                        <InvestmentBuild country={previewCountry} initialBuild={build} guideRequest={0} countFor={countFor}
                            onBuildChange={next => setPreference(mailingPreference(markets, next, keptAppliedLevels(build, next, applied)))}
                            activation={{
                                appliedLevel: id => applied[id] ?? build[id] ?? 0,
                                apply: (id, level) => setPreference(mailingPreference(markets, build, withAppliedLevel(build, applied, id, level))),
                            }}
                            onApply={() => signedIn ? form.current?.requestSubmit() : planPicker.show()}
                            applyLabel={t("applyBuild")}
                            countLabel={scanDates[previewCountry] ? t("countLabelDated", { date: scanDates[previewCountry] }) : t("countLabel")} marketCountFor={marketCountFor}
                            onCountsClick={showMail} countsLabel={t("liveOpen")} countCap={MAILING_PICKS_PER_MARKET} guideEveryVisit={!signedIn}
                            points={settings?.points} onShare={claimShare}
                            pointsDetail={settings && <BuildAchievements achievements={settings.achievements ?? []} subscribedAt={settings.subscribedAt} />} />
                        {!signedIn && <p className={styles.hint}>{t("pointsHint")}</p>}
                        {markets.length === 0 && <p role="alert" className="text-sm">{t("pickMarket")}</p>}
                        <div role="status" aria-atomic="true">{notice && <p className="text-sm">{notice}</p>}</div>
                        {error && <p role="alert" className="text-sm font-semibold">{error}</p>}
                    </section>
                </form>
                <h2 id="mailing-live" className={`${styles.step} ${styles.liveHead} lg:scroll-mt-12 lg:[grid-area:mailhead]`}><i>{signedIn ? 4 : 3}</i>{t("liveTitle")}<small>{t("liveHint")}</small></h2>
                <section aria-labelledby="mailing-live" className={`${styles.live} hidden lg:block lg:[grid-area:mail]`}>
                    {livePreview}
                </section>
                {mailSheetOpen && <>
                    <div className={styles.sheetDim} onClick={closeMailSheet} aria-hidden="true" />
                    <div ref={attachMailSheet} role="dialog" aria-modal="true" aria-labelledby="mailing-sheet-title" className={styles.sheet}>
                        <div className={styles.sheetHead}>
                            <h2 id="mailing-sheet-title">{t("liveTitle")}</h2>
                            <button type="button" aria-label={t("close")} onClick={closeMailSheet} className="service-button-quiet inline-flex size-11 items-center justify-center rounded-full">
                                <X aria-hidden="true" className="size-5" />
                            </button>
                        </div>
                        {subscribedNow && testMail}
                        {livePreview}
                    </div>
                </>}
            </>}
            {error && !settings && (
                <div>
                    <p role="alert" className="text-sm">{error}</p>
                    <button type="button" className="min-h-11 text-sm font-semibold text-brand-ink"
                        onClick={() => { setError(""); retry(); }}>{t("reload")}</button>
                </div>
            )}
        </main>
    );
}
