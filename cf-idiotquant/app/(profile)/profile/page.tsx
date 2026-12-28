"use client";

import { useSession, signOut } from "next-auth/react";
import { redirect } from "next/navigation";
import { useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { ChevronRight, Star, UserRound } from "lucide-react";
import { PAGE_WIDTH, PageHeader } from "@/components/pageHeader";
import TradingOrderReviewBanner from "@/components/balance/tradingOrderReviewBanner";
import { useViewAsUser, setViewAsUser } from "@/lib/viewAsUser";
import { cn } from "@/lib/utils";
import { ResearchPassBadge } from "@/components/research-pass-badge";
import { useStockSearchModal } from "@/components/stock-search-provider";
import { passDaysLeft } from "@/lib/researchAccess";

import { useClientQuery } from "@/lib/utils/clientQuery";
import { useAttendance } from "@/components/attendance";
import { HeroScene } from "@/components/hero";
import { ATTENDANCE_XP, BONUS_POINTS, daysToNextLevel } from "@/lib/attendance";
import landStyles from "@/app/(screener)/screener/components/land.module.css";
import styles from "./profile.module.css";

const PANEL = cn(landStyles.wood, styles.panel);
const KEY = cn("service-button-quiet", landStyles.woodKey, styles.key);
const SAVE = cn("service-button-quiet", landStyles.woodKey, styles.save);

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
    const viewAsUser = useViewAsUser();
    const realAdmin = (session?.user as any)?.role === "admin";
    const isMasterUser = realAdmin && session?.user?.name === process.env.NEXT_PUBLIC_MASTER && !viewAsUser;
    const isAdmin = realAdmin && !viewAsUser;

    const DELETE_CONFIRM_PHRASE = t("deletePhrase");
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
            <div className={cn(PROFILE_CONTAINER, "pb-8")}>
                <div className={cn(landStyles.woodTones, styles.board)}>
                    {session?.user?.id && <TradingOrderReviewBanner key={session.user.id} />}
                    <section aria-label={t("summaryAria")}>
                        <HeroScene className={styles.scene} />
                        <div className={cn(landStyles.woodSign, styles.sign)}>
                            <p className={styles.name}>{displayName}</p>
                            <ResearchPassBadge subject={t("passSubject")} className={styles.badge} />
                            {earlyAccessSince != null && <p className={styles.member}>
                                <Star aria-hidden size={12} />
                                <span>{t("earlyAccess", { date: dateLong(earlyAccessSince) })}</span>
                            </p>}
                        </div>
                    </section>
                    <AttendanceCard />
                    <section aria-labelledby="account-settings" className={PANEL}>
                        <h2 id="account-settings" className={landStyles.woodSign}>{t("accountSettings")}</h2>
                        {(session.user?.name || session.user?.email || isMasterUser) && <div className={styles.row}>
                            {session.user?.name && <p className="[overflow-wrap:anywhere]">{session.user.name}</p>}
                            {session.user?.email && <p className={cn(styles.quiet, "break-all")}>{session.user.email}</p>}
                            {isMasterUser && <p className={styles.quiet}>ADMIN</p>}
                        </div>}
                        <div className={styles.row}>
                            <label htmlFor="account-nickname" className={styles.quiet}>{t("nickname")}</label>
                            <div className={styles.field}>
                                <input
                                    id="account-nickname"
                                    value={nicknameInput}
                                    onChange={event => { setNicknameInput(event.target.value); setNicknameMessage(""); }}
                                    maxLength={20}
                                    minLength={2}
                                    autoComplete="nickname"
                                    className={styles.input}
                                    placeholder={t("nicknamePlaceholder")}
                                />
                                <button
                                    type="button"
                                    onClick={saveNickname}
                                    disabled={savingNickname || !nicknameCanChange || nicknameInput.trim() === nickname}
                                    className={SAVE}
                                >{savingNickname ? t("saving") : t("save")}</button>
                            </div>
                            <p role="status" className={cn(styles.quiet, "min-h-5")}>
                                {nicknameMessage || (nicknameUnlimited
                                    ? t("nicknameUnlimited")
                                    : nicknameCanChange
                                        ? t("nicknameMonthly")
                                        : t("nicknameNext", { when: nextNicknameChangeLabel ?? t("nicknameInAMonth") }))}
                            </p>
                        </div>
                        <Link href="/screener?mailing=1" className={KEY}>
                            {t("mailingLink")}
                            <ChevronRight size={16} aria-hidden="true" />
                        </Link>
                        {(process.env.NEXT_PUBLIC_PAYAPP_CHECKOUT === "true" || process.env.NEXT_PUBLIC_PADDLE_CHECKOUT === "true" || process.env.NEXT_PUBLIC_PADDLE_SANDBOX_CHECKOUT === "true" || process.env.NEXT_PUBLIC_TOSS_TEST_CHECKOUT === "true") && (
                            <Link href="/billing" className={KEY}>
                                {t("billingLink")}
                                <span className={styles.end}>
                                    {researchExpiresAt ? t("daysLeft", { days: passDaysLeft(researchExpiresAt) }) : researchGranted ? t("inUse") : t("buyPass")}
                                    <ChevronRight size={16} aria-hidden="true" />
                                </span>
                            </Link>
                        )}
                    </section>

                    {realAdmin && <section aria-labelledby="admin-settings" className={PANEL}>
                        <h2 id="admin-settings" className={landStyles.woodSign}>Admin</h2>
                        {isAdmin && <Link href="/admin" className={KEY}>
                            {t("adminDashboard")}
                            <ChevronRight size={16} aria-hidden="true" />
                        </Link>}
                        <button type="button" onClick={() => setViewAsUser(!viewAsUser)} aria-pressed={viewAsUser} className={KEY}>
                            <span className="min-w-0">
                                {t("viewAsUser")}
                                <span className={cn(styles.quiet, "block")}>{viewAsUser ? t("viewAsUserOn") : t("viewAsUserOff")}</span>
                            </span>
                            <span aria-hidden="true" className={styles.switch} />
                        </button>
                    </section>}

                    <section aria-labelledby="account-actions" className={PANEL}>
                        <h2 id="account-actions" className={landStyles.woodSign}>{t("account")}</h2>
                        <button type="button" onClick={() => signOut({ callbackUrl: "/" })} className={KEY}>
                            {t("signOut")}
                            <ChevronRight size={16} aria-hidden="true" />
                        </button>
                        {!showDanger && !confirmingDelete ? (
                            <button type="button" onClick={openAccountSettings} className={KEY}>
                                {t("moreSettings")}
                                <ChevronRight size={16} aria-hidden="true" />
                            </button>
                        ) : !confirmingDelete ? (
                            <button type="button" onClick={() => setConfirmingDelete(true)} disabled={realAdmin} className={KEY}>
                                <span>
                                    <span className={styles.danger}>{t("withdraw")}</span>
                                    <span className={cn(styles.quiet, "block")}>{realAdmin ? t("withdrawAdmin") : t("withdrawNote")}</span>
                                </span>
                                <ChevronRight size={16} aria-hidden="true" />
                            </button>
                        ) : (
                            <div className={styles.row}>
                                <p className={styles.danger}>{t("confirmTitle")}</p>
                                <p className={cn(styles.quiet, "mb-3 mt-1")}>
                                    {t.rich("confirmBody", { b: chunks => <b>{chunks}</b> })}
                                </p>
                                <div role="status" className={cn(styles.quiet, "mb-3 empty:hidden")}>
                                    {cooldownDays === null && t("cooldownLoading")}
                                    {cooldownDays === "unavailable" && t("cooldownUnavailable")}
                                    {typeof cooldownDays === "number" && cooldownDays > 0 && (
                                        <>{t.rich("cooldown", { days: cooldownDays, b: chunks => <b>{chunks}</b> })}</>
                                    )}
                                </div>
                                {process.env.NEXT_PUBLIC_PADDLE_CHECKOUT === "true" && <p className={cn(styles.quiet, "mb-3")}>
                                    {t.rich("paddleNote", { link: chunks => <Link href="/billing" className="underline">{chunks}</Link> })}
                                </p>}
                                <label htmlFor="delete-confirm" className={styles.quiet}>
                                    {t.rich("deleteType", { phrase: DELETE_CONFIRM_PHRASE, b: chunks => <span className={styles.danger}>{chunks}</span> })}
                                </label>
                                <input
                                    id="delete-confirm"
                                    type="text"
                                    value={deleteConfirmText}
                                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                                    disabled={deleting}
                                    placeholder={DELETE_CONFIRM_PHRASE}
                                    autoFocus
                                    className={cn(styles.input, "mt-1.5")}
                                />
                                <div className={styles.actions}>
                                    <button type="button" onClick={cancelDelete} disabled={deleting} className={SAVE}>{t("cancel")}</button>
                                    <button
                                        type="button"
                                        onClick={handleDeleteAccount}
                                        disabled={deleting || cooldownDays === null || deleteConfirmText.trim() !== DELETE_CONFIRM_PHRASE}
                                        className={cn(SAVE, styles.delete)}
                                    >
                                        {deleting ? t("deleting") : t("deleteForever")}
                                    </button>
                                </div>
                            </div>
                        )}
                    </section>
                </div>
            </div>
        </div>
    );
}

function AttendanceCard() {
    const t = useTranslations("attendance");
    const level = useAttendance();
    if (!level) return null;
    return (
        <section aria-labelledby="attendance-level" className={PANEL}>
            <h2 id="attendance-level" className={landStyles.woodSign}>{t("level", { level: level.level })}</h2>
            <div className={styles.row}>
                <div className={styles.spread}>
                    {level.need ? <>
                        <span>{level.xp} / {level.need} XP</span>
                        <span>{t("daysToNext", { days: daysToNextLevel(level) })}</span>
                    </> : <span>{t("maxLevel")}</span>}
                </div>
                <div aria-hidden="true" className={styles.bar}><i style={{ width: `${level.need ? level.xp / level.need * 100 : 100}%` }} /></div>
                <p className={styles.quiet}>{t("howItWorks", { xp: ATTENDANCE_XP })}</p>
                {level.nextBonus && <p className={styles.bonus}>{t("bonus", { level: level.nextBonus, points: BONUS_POINTS })}</p>}
            </div>
        </section>
    );
}
