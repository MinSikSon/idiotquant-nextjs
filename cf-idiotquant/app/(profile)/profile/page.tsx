"use client";

import { useSession, signOut } from "next-auth/react";
import { redirect } from "next/navigation";
import { useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { LogOut, Eye, DollarSign, ChevronRight, ShieldCheck, Trash2, EyeOff, Star, UserRound } from "lucide-react";
import { PAGE_WIDTH, PageHeader } from "@/components/pageHeader";
import TradingOrderReviewBanner from "@/components/balance/tradingOrderReviewBanner";
import UsageCard from "@/components/profile/usageCard";
import { useViewAsUser, setViewAsUser } from "@/lib/viewAsUser";
import { cn } from "@/lib/utils";
import { ResearchPassBadge } from "@/components/research-pass-badge";
import { useStockSearchModal } from "@/components/stock-search-provider";
import { passDaysLeft } from "@/lib/researchAccess";

import { useClientQuery } from "@/lib/utils/clientQuery";

type Nickname = { nickname?: string; canChange?: boolean; unlimited?: boolean; nextChangeAt?: number | null };

async function loadNickname(signal: AbortSignal): Promise<Nickname> {
    const response = await fetch("/api/user/nickname", { signal });
    if (!response.ok) throw new Error("Nickname unavailable");
    return response.json();
}

async function loadEarlyAccess(signal: AbortSignal): Promise<{ since: number | null }> {
    const response = await fetch("/api/user/early-access", { signal });
    if (!response.ok) throw new Error("Early access unavailable");
    return response.json();
}

const PROFILE_CONTAINER = cn(PAGE_WIDTH.content, "lg:!max-w-screen-lg");

export default function ProfilePage() {
    const t = useTranslations("profile");
    const locale = useLocale();
    const dateLong = (seconds: number) => new Intl.DateTimeFormat(locale === "ko" ? "ko-KR" : locale === "en" ? "en-US" : "ja-JP", { dateStyle: "long", timeZone: "Asia/Seoul" }).format(new Date(seconds * 1000));
    const { data: session, status } = useSession();
    const { result: nicknameResult } = useClientQuery(status === "authenticated" ? loadNickname : null);
    const { result: earlyAccessResult } = useClientQuery(status === "authenticated" ? loadEarlyAccess : null);
    const earlyAccessSince = earlyAccessResult?.data?.since ?? null;
    const { researchGranted, researchExpiresAt } = useStockSearchModal();
    const [savedNickname, setSavedNickname] = useState<Nickname>();
    const [nicknameDraft, setNicknameInput] = useState<string>();
    const [nicknameMessage, setNicknameMessage] = useState("");
    const nicknameInfo = savedNickname ?? nicknameResult?.data;
    const nickname = nicknameInfo?.nickname ?? "";
    const nicknameInput = nicknameDraft ?? nickname;
    const nicknameCanChange = nicknameInfo?.canChange !== false;
    const nicknameUnlimited = nicknameInfo?.unlimited === true;
    const nicknameNextChangeAt = nicknameInfo?.nextChangeAt ?? null;
    const [savingNickname, setSavingNickname] = useState(false);
    // 관리자가 일반 사용자 화면을 보는 중인가. 스위치는 **접히지 않는다** — 이 화면의
    // 관리자 칸이 통째로 사라지면 켜 놓고 끌 자리가 없어진다(lib/viewAsUser.ts).
    const viewAsUser = useViewAsUser();
    const realAdmin = (session?.user as any)?.role === "admin";
    // 이름은 **자격이 아니다.** 카카오·구글 프로필 이름은 본인이 아무 값으로나 바꿀 수
    // 있고, 같은 이름을 쓰는 다른 계정도 있다 — 실제로 일반 계정으로 로그인했는데 이름이
    // 같아 Admin 배지가 떴다. 이름은 "여러 관리자 중 그 한 명" 을 가리는 데만 쓰고,
    // 관리자인지 아닌지는 **역할**로 판단한다.
    const isMasterUser = realAdmin && session?.user?.name === process.env.NEXT_PUBLIC_MASTER && !viewAsUser;
    const isAdmin = realAdmin && !viewAsUser;

    const DELETE_CONFIRM_PHRASE = t("deletePhrase");
    // 회원 탈퇴는 한 단계 안에 둔다. 가입 직후 화면에서 가장 큰 액션이 계정 삭제일 이유가 없다.
    // 경로를 없애는 것이 아니라 실수로 누를 자리에서 치우는 것이다.
    const [showDanger, setShowDanger] = useState(false);
    const [confirmingDelete, setConfirmingDelete] = useState(false);
    const [deleteConfirmText, setDeleteConfirmText] = useState("");
    const [deleting, setDeleting] = useState(false);
    const [cooldownDays, setCooldownDays] = useState<number | "unavailable" | null>(null);

    const handleDeleteAccount = async () => {
        if (deleteConfirmText.trim() !== DELETE_CONFIRM_PHRASE) return;
        setDeleting(true);
        try {
            const res = await fetch("/api/proxy/user/delete-account", { method: "DELETE" });
            if (!res.ok) throw new Error(String(res.status));
            await signOut({ callbackUrl: "/login" });
        } catch (e) {
            alert(t("deleteError"));
            setDeleting(false);
        }
    };

    const cancelDelete = () => {
        setConfirmingDelete(false);
        setDeleteConfirmText("");
    };

    const cooldownRequested = useRef(false);
    function openAccountSettings() {
        setShowDanger(true);
        if (realAdmin || cooldownRequested.current) return;
        cooldownRequested.current = true;
        void fetch("/api/proxy/user/withdraw-cooldown", { signal: AbortSignal.timeout(8000) })
            .then(response => {
                if (!response.ok) throw new Error("Cooldown unavailable");
                return response.json();
            })
            .then(result => {
                const days = result?.days == null ? NaN : Number(result.days);
                setCooldownDays(Number.isInteger(days) && days >= 0 ? days : "unavailable");
            })
            .catch(() => setCooldownDays("unavailable"));
    }

    const saveNickname = async () => {
        const value = nicknameInput.trim();
        if (value.length < 2 || value.length > 20) {
            setNicknameMessage(t("nicknameLength"));
            return;
        }
        setSavingNickname(true);
        setNicknameMessage("");
        try {
            const response = await fetch("/api/user/nickname", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ nickname: value }),
            });
            const data = await response.json();
            if (response.status === 429) {
                setSavedNickname({ nickname, canChange: false, nextChangeAt: data.nextChangeAt });
            }
            if (!response.ok) throw new Error(data.error ?? t("nicknameSaveFailed"));
            setSavedNickname(data);
            setNicknameInput(undefined);
            setNicknameMessage(t("saved"));
        } catch (error) {
            setNicknameMessage(error instanceof Error ? error.message : t("nicknameSaveFailed"));
        } finally {
            setSavingNickname(false);
        }
    };

    if (status === "unauthenticated") redirect("/login");

    if (status === "loading") {
        return (
            <div className="min-h-screen bg-surface-canvas dark:bg-surface-dark-canvas flex items-center justify-center">
                <div className="w-8 h-8 rounded-full border-2 border-neutral-300 border-t-brand motion-safe:animate-spin" />
            </div>
        );
    }

    if (!session) return null;

    const displayName = nickname || session.user?.name || t("title");
    const initial = Array.from(displayName)[0].toUpperCase();
    const nextNicknameChangeLabel = nicknameNextChangeAt == null
        ? null
        : dateLong(nicknameNextChangeAt);

    return (
        <div className="landing-style-page min-h-screen bg-surface-canvas dark:bg-surface-dark-canvas">
            <PageHeader
                containerClassName={PROFILE_CONTAINER}
                icon={<UserRound size={18} />}
                title={t("title")}
                mobileTitleInNavigation
                mobileTitleOnScroll
            />
            {/* 관리자 미리보기 배지가 화면 아래에 떠 있으면 마지막 줄을 가리지 않게 그만큼 띄운다. */}
            <div className={cn(PROFILE_CONTAINER, realAdmin && viewAsUser ? "pb-24" : "pb-8")}>
                <div className="mx-auto max-w-xl">
                    {session?.user?.id && <TradingOrderReviewBanner key={session.user.id} />}
                    <section aria-label={t("summaryAria")} className="flex items-center gap-4 px-5 py-5 sm:gap-6 sm:py-8">
                        <div aria-hidden="true" className="grid size-[4.5rem] shrink-0 place-items-center rounded-full border border-brand/30 bg-brand-light text-2xl font-semibold text-brand-ink dark:bg-brand-muted sm:size-24 sm:text-3xl">
                            {initial}
                        </div>
                        <div className="min-w-0">
                            <p className="text-2xl font-semibold leading-tight tracking-tight text-neutral-900 [overflow-wrap:anywhere] dark:text-neutral-50 sm:text-3xl">
                                {displayName}
                            </p>
                            <ResearchPassBadge subject={t("passSubject")} className="mt-1.5" />
                            {earlyAccessSince != null && (
                                <p className="mt-1 flex items-start gap-1 text-xs text-neutral-600 dark:text-neutral-400">
                                    <Star aria-hidden size={12} className="mt-0.5 shrink-0" />
                                    <span>{t("earlyAccess", { date: dateLong(earlyAccessSince) })}</span>
                                </p>
                            )}
                        </div>
                    </section>
                    <section aria-labelledby="account-settings" className="divide-y divide-neutral-200 dark:divide-border-subtle-dark">
                        <h2 id="account-settings" className="border-t border-neutral-200 px-5 py-3 text-sm font-semibold dark:border-border-subtle-dark">{t("accountSettings")}</h2>
                        {/* Profile card */}
                        <div className="overflow-hidden">
                            {(session.user?.name || session.user?.email || isMasterUser) && (
                                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-5 py-4 text-sm text-neutral-600 dark:text-neutral-300">
                                    {session.user?.name && <p className="break-words [overflow-wrap:anywhere]">{session.user.name}</p>}
                                    {session.user?.email && <p className="break-all">{session.user.email}</p>}
                                    {isMasterUser && (
                                        <span className="rounded bg-brand-light px-1.5 py-0.5 text-xs font-semibold uppercase text-brand-ink dark:bg-brand-muted">Admin</span>
                                    )}
                                </div>
                            )}
                            <div className="border-t border-neutral-100 dark:border-border-subtle-dark px-5 py-4">
                                <label htmlFor="account-nickname" className="mb-2 block text-xs font-semibold text-neutral-600 dark:text-neutral-300">{t("nickname")}</label>
                                <div className="flex items-center gap-2">
                                    <input
                                        id="account-nickname"
                                        value={nicknameInput}
                                        onChange={event => { setNicknameInput(event.target.value); setNicknameMessage(""); }}
                                        maxLength={20}
                                        minLength={2}
                                        autoComplete="nickname"
                                        className="min-h-11 min-w-0 flex-1 rounded border border-neutral-300 bg-white px-3 text-base text-neutral-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-ink dark:border-border-subtle-dark dark:bg-surface-dark-muted dark:text-neutral-50"
                                        placeholder={t("nicknamePlaceholder")}
                                    />
                                    <button
                                        type="button"
                                        onClick={saveNickname}
                                        disabled={savingNickname || !nicknameCanChange || nicknameInput.trim() === nickname}
                                        className="service-button min-h-11 bg-brand px-4 text-sm font-semibold text-brand-on disabled:cursor-not-allowed disabled:opacity-50"
                                    >{savingNickname ? t("saving") : t("save")}</button>
                                </div>
                                <p role="status" className="mt-2 min-h-5 text-xs text-neutral-500 dark:text-neutral-400">
                                    {nicknameMessage || (nicknameUnlimited
                                        ? t("nicknameUnlimited")
                                        : nicknameCanChange
                                            ? t("nicknameMonthly")
                                            : t("nicknameNext", { when: nextNicknameChangeLabel ?? t("nicknameInAMonth") }))}
                                </p>
                            </div>
                        </div>

                        <Link href="/mailing" className="flex min-h-11 items-center justify-between gap-3 px-5 py-3 text-sm font-semibold text-neutral-700 hover:bg-neutral-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-ink dark:text-neutral-300 dark:hover:bg-surface-dark-hover">
                            {t("mailingLink")}
                            <ChevronRight size={16} aria-hidden="true" />
                        </Link>
                        {(process.env.NEXT_PUBLIC_PAYAPP_CHECKOUT === "true" || process.env.NEXT_PUBLIC_PADDLE_CHECKOUT === "true" || process.env.NEXT_PUBLIC_PADDLE_SANDBOX_CHECKOUT === "true" || process.env.NEXT_PUBLIC_TOSS_TEST_CHECKOUT === "true") && (
                            <Link href="/billing" className="flex min-h-11 items-center justify-between gap-3 px-5 py-3 text-sm font-semibold text-neutral-700 hover:bg-neutral-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-ink dark:text-neutral-300 dark:hover:bg-surface-dark-hover">
                                {t("billingLink")}
                                <span className={cn("flex items-center gap-1 font-medium", researchGranted ? "text-neutral-600 dark:text-neutral-400" : "text-brand-ink")}>
                                    {researchExpiresAt ? t("daysLeft", { days: passDaysLeft(researchExpiresAt) }) : researchGranted ? t("inUse") : t("buyPass")}
                                    <ChevronRight size={16} aria-hidden="true" />
                                </span>
                            </Link>
                        )}

                        {/* Admin: Portfolio section */}
                        {isMasterUser && (
                            <div className="overflow-hidden">
                                <div className="px-5 pt-4 pb-1">
                                    <span className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 tracking-tight leading-tight">
                                        Portfolio
                                    </span>
                                </div>
                                <div className="divide-y divide-neutral-100 dark:divide-border-subtle-dark">
                                    <Link
                                        href="/balance-kr"
                                        className="flex items-center gap-3 px-5 py-3.5 hover:bg-neutral-100 dark:hover:bg-surface-dark-hover motion-safe:transition-colors group"
                                    >
                                        <div className="w-8 h-8 rounded-xl bg-surface-canvas dark:bg-surface-dark-muted flex items-center justify-center shrink-0">
                                            <Eye size={15} className="text-neutral-500 dark:text-neutral-400" />
                                        </div>
                                        <span className="flex-1 text-sm font-semibold text-neutral-700 dark:text-neutral-300">
                                            {t("krPortfolio")}
                                        </span>
                                        <ChevronRight size={14} className="text-neutral-300 dark:text-neutral-600 group-hover:text-neutral-500 dark:group-hover:text-neutral-400 motion-safe:transition-colors" />
                                    </Link>
                                    <Link
                                        href="/balance-us"
                                        className="flex items-center gap-3 px-5 py-3.5 hover:bg-neutral-100 dark:hover:bg-surface-dark-hover motion-safe:transition-colors group"
                                    >
                                        <div className="w-8 h-8 rounded-xl bg-surface-canvas dark:bg-surface-dark-muted flex items-center justify-center shrink-0">
                                            <DollarSign size={15} className="text-neutral-500 dark:text-neutral-400" />
                                        </div>
                                        <span className="flex-1 text-sm font-semibold text-neutral-700 dark:text-neutral-300">
                                            {t("usPortfolio")}
                                        </span>
                                        <ChevronRight size={14} className="text-neutral-300 dark:text-neutral-600 group-hover:text-neutral-500 dark:group-hover:text-neutral-400 motion-safe:transition-colors" />
                                    </Link>
                                </div>
                            </div>
                        )}

                        {/* 오늘 남은 무료 한도. 미리보기(viewAsUser) 중에는 접는다 — 일반 사용자에게
                            보일 화면을 확인하는 모드이므로, 관리자에게만 보이는 칸은 그때 없어야 한다. */}
                        {isAdmin && <UsageCard />}

                        {/* Admin section — 미리보기 중에도 이 칸만은 남는다(끌 자리가 필요하다) */}
                        {realAdmin && (
                            <div className="overflow-hidden">
                                <div className="px-5 pt-4 pb-1">
                                    <span className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 tracking-tight leading-tight">
                                        Admin
                                    </span>
                                </div>
                                <div className="divide-y divide-neutral-100 dark:divide-border-subtle-dark">
                                    {isAdmin && (
                                        <Link
                                            href="/admin"
                                            className="flex items-center gap-3 px-5 py-3.5 hover:bg-neutral-100 dark:hover:bg-surface-dark-hover motion-safe:transition-colors group"
                                        >
                                            <div className="w-8 h-8 rounded-xl bg-brand-light dark:bg-brand-muted/50 flex items-center justify-center shrink-0">
                                                <ShieldCheck size={15} className="text-brand-ink" />
                                            </div>
                                            <span className="flex-1 text-sm font-semibold text-neutral-700 dark:text-neutral-300">
                                                {t("members")}
                                            </span>
                                            <ChevronRight size={14} className="text-neutral-300 dark:text-neutral-600 group-hover:text-neutral-500 dark:group-hover:text-neutral-400 motion-safe:transition-colors" />
                                        </Link>
                                    )}

                                    {/* 일반 사용자 화면으로 보기 — 관리자 전용 메뉴와 조회 기능을 접어 두고 본다.
                                        권한은 그대로다: 주소를 직접 치면 관리자 화면이 열린다. */}
                                    <button
                                        type="button"
                                        onClick={() => setViewAsUser(!viewAsUser)}
                                        aria-pressed={viewAsUser}
                                        className="flex w-full items-center gap-3 px-5 py-3.5 text-left hover:bg-neutral-100 dark:hover:bg-surface-dark-hover motion-safe:transition-colors"
                                    >
                                        <div className={cn(
                                            "w-8 h-8 rounded-xl flex items-center justify-center shrink-0",
                                            viewAsUser
                                                ? "bg-brand-light dark:bg-brand-muted/50"
                                                : "bg-surface-canvas dark:bg-surface-dark-muted",
                                        )}>
                                            <EyeOff size={15} className={viewAsUser ? "text-brand-ink" : "text-neutral-500 dark:text-neutral-400"} />
                                        </div>
                                        <span className="flex-1 min-w-0">
                                            <span className="block text-sm font-semibold text-neutral-700 dark:text-neutral-300">
                                                {t("viewAsUser")}
                                            </span>
                                            <span className="block text-xs text-neutral-600 dark:text-neutral-400">
                                                {viewAsUser
                                                    ? t("viewAsUserOn")
                                                    : t("viewAsUserOff")}
                                            </span>
                                        </span>
                                        <span className={cn(
                                            "relative h-6 w-11 shrink-0 rounded-full motion-safe:transition-colors",
                                            viewAsUser ? "bg-brand" : "bg-neutral-200 dark:bg-surface-dark-border",
                                        )}>
                                            <span className={cn(
                                                "absolute top-0.5 h-5 w-5 rounded-full bg-white shadow motion-safe:transition-all",
                                                viewAsUser ? "left-[22px]" : "left-0.5",
                                            )} />
                                        </span>
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Account actions */}
                        <div className="overflow-hidden">
                            <div className="px-5 pt-4 pb-1">
                                <span className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 tracking-tight leading-tight">
                                    {t("account")}
                                </span>
                            </div>
                            <button
                                onClick={() => signOut({ callbackUrl: "/" })}
                                className="service-button-quiet flex items-center gap-3 w-full px-5 py-3.5 hover:bg-red-50 dark:hover:bg-red-950/20 motion-safe:transition-colors group text-left"
                            >
                                <div className="w-8 h-8 rounded-xl bg-surface-canvas dark:bg-surface-dark-muted flex items-center justify-center shrink-0 group-hover:bg-red-100 dark:group-hover:bg-red-950/30 motion-safe:transition-colors">
                                    <LogOut size={15} className="text-neutral-500 dark:text-neutral-400 group-hover:text-red-500 dark:group-hover:text-red-400 motion-safe:transition-colors" />
                                </div>
                                <span className="flex-1 text-sm font-semibold text-neutral-700 dark:text-neutral-300 group-hover:text-red-600 dark:group-hover:text-red-400 motion-safe:transition-colors">
                                    {t("signOut")}
                                </span>
                            </button>

                            <div className="border-t border-neutral-200/70 dark:border-border-subtle-dark" />

                            {/* 탈퇴는 접어 둔다 — 로그아웃 바로 아래에서 가장 큰 빨간 버튼일 이유가 없다.
                                열려 있는 동안에는 지금과 똑같이 동작한다. */}
                            {!showDanger && !confirmingDelete ? (
                                <button
                                    onClick={openAccountSettings}
                                    className="service-button-quiet min-h-11 w-full px-5 py-3 text-left text-xs font-semibold text-neutral-600 dark:text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300 motion-safe:transition-colors"
                                >
                                    {t("moreSettings")}
                                </button>
                            ) : !confirmingDelete ? (
                                // 잠금은 미리보기와 무관하게 **실제 역할**로 판단한다 — 화면을
                                // 접었다고 못 하던 일이 되면 안 된다.
                                <button
                                    onClick={() => setConfirmingDelete(true)}
                                    disabled={realAdmin}
                                    className="service-button-quiet flex items-center gap-3 w-full px-5 py-3.5 hover:bg-red-50 dark:hover:bg-red-950/20 motion-safe:transition-colors group text-left disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                                >
                                    <div className="w-8 h-8 rounded-xl bg-surface-canvas dark:bg-surface-dark-muted flex items-center justify-center shrink-0 group-hover:bg-red-100 dark:group-hover:bg-red-950/30 motion-safe:transition-colors">
                                        <Trash2 size={15} className="text-red-400 group-hover:text-red-500 dark:group-hover:text-red-400 motion-safe:transition-colors" />
                                    </div>
                                    <div className="flex-1">
                                        <span className="block text-sm font-semibold text-red-600 dark:text-red-400">
                                            {t("withdraw")}
                                        </span>
                                        <span className="block text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
                                            {realAdmin ? t("withdrawAdmin") : t("withdrawNote")}
                                        </span>
                                    </div>
                                </button>
                            ) : (
                                <div className="px-5 py-4 bg-red-50/60 dark:bg-red-950/20">
                                    <p className="text-sm font-semibold text-red-600 dark:text-red-400 mb-1">
                                        {t("confirmTitle")}
                                    </p>
                                    <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-400 mb-3">
                                        {t.rich("confirmBody", { b: chunks => <b>{chunks}</b> })}
                                    </p>
                                    <div role="status" className="empty:hidden mb-3 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                                        {cooldownDays === null && t("cooldownLoading")}
                                        {cooldownDays === "unavailable" && t("cooldownUnavailable")}
                                        {typeof cooldownDays === "number" && cooldownDays > 0 && (
                                            <>{t.rich("cooldown", { days: cooldownDays, b: chunks => <b>{chunks}</b> })}</>
                                        )}
                                    </div>
                                    {process.env.NEXT_PUBLIC_PADDLE_CHECKOUT === "true" && <p className="mb-3 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                                        {t.rich("paddleNote", { link: chunks => <Link href="/billing" className="font-semibold underline">{chunks}</Link> })}
                                    </p>}
                                    <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1.5">
                                        {t.rich("deleteType", { phrase: DELETE_CONFIRM_PHRASE, b: chunks => <span className="font-semibold text-red-600 dark:text-red-400">{chunks}</span> })}
                                    </label>
                                    <input
                                        type="text"
                                        value={deleteConfirmText}
                                        onChange={(e) => setDeleteConfirmText(e.target.value)}
                                        disabled={deleting}
                                        placeholder={DELETE_CONFIRM_PHRASE}
                                        autoFocus
                                        className="min-h-11 w-full px-3 py-2 rounded border border-red-200 dark:border-red-900/50 bg-surface-card dark:bg-surface-dark-muted text-base text-neutral-800 dark:text-neutral-200 outline-none focus:border-red-400 dark:focus:border-red-600 mb-3"
                                    />
                                    <div className="flex gap-2">
                                        <button
                                            onClick={cancelDelete}
                                            disabled={deleting}
                                            className="flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold text-neutral-700 dark:text-neutral-300 bg-neutral-100 dark:bg-surface-dark-muted hover:bg-neutral-200 dark:hover:bg-surface-dark-hover motion-safe:transition-colors disabled:opacity-50"
                                        >
                                            {t("cancel")}
                                        </button>
                                        <button
                                            onClick={handleDeleteAccount}
                                            disabled={deleting || cooldownDays === null || deleteConfirmText.trim() !== DELETE_CONFIRM_PHRASE}
                                            className="flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-red-600 hover:bg-red-700 motion-safe:transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                                        >
                                            {deleting ? t("deleting") : t("deleteForever")}
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </section>
                </div>
            </div>
        </div>
    );
}
