"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { signOut } from "next-auth/react";
import { Filter, Heart, LockKeyhole, LogOut, Moon, Sun, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { AttendanceBar, useAttendance } from "@/components/attendance";
import AuthButton from "@/components/authButton";
import { HeroScene } from "@/components/hero";
import { LanguageSelect } from "@/components/language-select";
import { StockSearchTrigger, useStockSearchModal } from "@/components/stock-search-provider";
import { daysToNextLevel } from "@/lib/attendance";
import { WATCHLIST_HREF } from "@/lib/investmentFlow";
import { passDaysLeft } from "@/lib/researchAccess";
import { setTheme, useTheme } from "@/lib/themePreference";
import { cn } from "@/lib/utils";
import styles from "./menu-board.module.css";

const MenuBuildStatus = dynamic(() => import("@/components/menu-status").then(module => module.MenuBuildStatus), { ssr: false });
const MenuWatchlistStatus = dynamic(() => import("@/components/menu-status").then(module => module.MenuWatchlistStatus), { ssr: false });

export type MenuBoardLink = { href: string; label: string; icon: LucideIcon; locked: ReactNode };

const card = cn("navigation-menu-link", styles.card);

export function MenuBoard({ open, status, userName, badge, pathname, links }: {
  open: boolean;
  status: "authenticated" | "unauthenticated" | "loading";
  userName?: string | null;
  badge: ReactNode;
  pathname: string;
  links: MenuBoardLink[];
}) {
  const t = useTranslations("nav");
  const pass = useTranslations("common.passBadge");
  const themeText = useTranslations("theme");
  const login = useTranslations("login");
  const attendance = useTranslations("attendance");
  const level = useAttendance();
  const theme = useTheme();
  const { researchGranted, researchExpiresAt } = useStockSearchModal();
  const signedIn = status === "authenticated";
  const current = (href: string) => pathname === href || pathname.startsWith(`${href}/`) ? "page" as const : undefined;
  const ThemeIcon = theme === "dark" ? Moon : Sun;

  return <div className={styles.board}>
    <nav aria-label={t("allServices")}>
      <StockSearchTrigger variant="board" />
      <div className={styles.cards}>
        <Link href="/screener" aria-current={current("/screener")} className={cn(card, styles.wide, styles.build)}>
          <span className={styles.head}><b>{t("discoverStocks")}</b><Filter size={18} aria-hidden="true" /></span>
          {signedIn ? open && <MenuBuildStatus /> : <small className={styles.hint}>{t("board.buildHint")}</small>}
        </Link>
        {signedIn && <Link href={WATCHLIST_HREF} aria-current={current(WATCHLIST_HREF)} className={card}>
          <span className={styles.head}><b>{t("board.watchlist")}</b><Heart size={18} aria-hidden="true" /></span>
          {open && <MenuWatchlistStatus />}
        </Link>}
        {signedIn && <Link href="/profile" aria-current={current("/profile")} className={cn(card, styles.account)}>
          <span className={styles.head}><b>{userName || t("account")}</b>{badge}</span>
          {level && <>
            <span className={styles.level}>{t.rich("board.level", { level: level.level, n: chunks => <b>{chunks}</b> })}</span>
            <AttendanceBar level={level} className="mb-1.5 mt-2.5 shrink-0" />
            <small>{level.need ? t("board.nextLevel", { days: daysToNextLevel(level) }) : attendance("maxLevel")}</small>
          </>}
          <span className={styles.pass}>
            {researchExpiresAt
              ? t.rich("board.passDaysLeft", { days: passDaysLeft(researchExpiresAt), n: chunks => <b>{chunks}</b> })
              : researchGranted ? t("board.passActive") : <><LockKeyhole size={14} aria-hidden="true" className="mr-1 inline" />{pass("locked")}</>}
          </span>
          <HeroScene className={styles.scene} />
        </Link>}
        {status === "unauthenticated" && pathname !== "/login" && <div className={cn(styles.wide, styles.signIn)}>
          <AuthButton callbackUrl={open ? `${pathname}${window.location.search}` : pathname} />
          <p>{login.rich("consent", { terms: text => <Link href="/terms">{text}</Link>, privacy: text => <Link href="/privacy">{text}</Link> })}</p>
        </div>}
        {status === "loading" && <p role="status" className={cn(styles.wide, "px-1 py-3 text-sm text-[var(--service-muted)]")}>{t("checkingAccount")}</p>}
      </div>
      {links.length > 0 && <div className={styles.links}>
        {links.map(({ href, label, icon: Icon, locked }) => <Link key={href} href={href} aria-current={current(href)} className={cn("navigation-menu-link", styles.link)}>
          <Icon size={17} strokeWidth={1.8} aria-hidden="true" className="shrink-0" />
          <span className="min-w-0 flex-1">{label}</span>
          {locked}
        </Link>)}
      </div>}
    </nav>
    <div className={styles.strip}>
      <button type="button" aria-label={theme === "dark" ? themeText("toLight") : themeText("toDark")} onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
        <ThemeIcon size={20} aria-hidden="true" />{t("board.theme")}
      </button>
      <LanguageSelect />
      {signedIn && <button type="button" onClick={() => signOut({ callbackUrl: "/" })}>
        <LogOut size={20} aria-hidden="true" />{t("signOut")}
      </button>}
    </div>
  </div>;
}
