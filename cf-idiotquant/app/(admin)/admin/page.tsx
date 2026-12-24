"use client";

import { useClientQuery } from "@/lib/utils/clientQuery";
import { useSession } from "next-auth/react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import Link from "next/link";
import OpenDartUsage from "./OpenDartUsage";
import { Shield, ChevronRight, BookOpen, ChartCandlestick, CreditCard, Mail } from "lucide-react";
import { cn } from "@/lib/utils";
import { PageHeader, PAGE_WIDTH } from "@/components/pageHeader";
import styles from "./dashboard.module.css";

interface UserRow {
  id: string;
  plan: string;
  role: string;
}

const loadUsers = (signal: AbortSignal) => fetch("/api/proxy/admin/users", { signal })
  .then(response => response.json() as Promise<{ success: true; users: UserRow[] } | { success: false; error?: string }>);
const loadCooldown = (signal: AbortSignal) => fetch("/api/proxy/user/withdraw-cooldown", { signal })
  .then(response => response.json() as Promise<{ days?: number }>);

export default function AdminPage() {
  const t = useTranslations("admin.dashboard");
  const locale = useLocale();
  const { data: session, status } = useSession();
  const isAdmin = (session?.user as { role?: string } | undefined)?.role === "admin";
  const { result: usersResult } = useClientQuery(isAdmin ? loadUsers : null);
  const { result: cooldownResult } = useClientQuery(isAdmin ? loadCooldown : null);
  const users = usersResult?.data?.success ? usersResult.data.users : [];
  const loading = !usersResult;
  const error = usersResult?.error ? String(usersResult.error)
    : usersResult?.data && !usersResult.data.success ? usersResult.data.error ?? t("loadFailed") : null;
  const [editedCooldown, setCooldownDays] = useState<string>();
  const cooldownDays = editedCooldown ?? (cooldownResult?.data?.days == null ? "" : String(cooldownResult.data.days));
  const [cooldownSaving, setCooldownSaving] = useState(false);
  const [cooldownMsg, setCooldownMsg] = useState<string | null>(null);

  const saveCooldown = async () => {
    setCooldownSaving(true);
    setCooldownMsg(null);
    try {
      const res = await fetch("/api/proxy/user/withdraw-cooldown", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ days: Number(cooldownDays) }),
      });
      const d = await res.json();
      if (res.ok && d?.success) {
        setCooldownDays(String(d.days));
        setCooldownMsg(t("saved"));
      } else {
        setCooldownMsg(d?.error ?? t("saveFailed"));
      }
    } catch (e) {
      setCooldownMsg(t("saveFailed"));
    } finally {
      setCooldownSaving(false);
    }
  };

  if (status === "loading") {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-sm text-neutral-600 dark:text-neutral-300">
        {t("checking")}
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-sm text-red-500">
        {t("noAccess")}
      </div>
    );
  }

  const stats = [
    { label: t("totalMembers"), value: users.length },
    { label: t("proPlan"), value: users.filter(u => u.plan === "pro").length },
    { label: t("business"), value: users.filter(u => u.plan === "business").length },
    { label: t("admins"), value: users.filter(u => u.role === "admin").length },
  ];
  const links = [
    { href: "/admin/billing", label: t("billing"), icon: CreditCard },
    { href: "/admin/mailing", label: t("mailing"), icon: Mail },
    { href: "/admin/ticker-map", label: t("tickerMap"), icon: BookOpen },
    { href: "/admin/trading", label: t("trading"), icon: ChartCandlestick },
  ];

  return (
    <>
      <PageHeader icon={<Shield size={18} />} title={t("title")} mobileTitleInNavigation />
      <main className={cn(PAGE_WIDTH.data, styles.dashboard)}>
        <dl className={cn(styles.panel, styles.grid)} aria-busy={loading}>
          {stats.map(({ label, value }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{loading || error ? "—" : t.rich("memberCount", {
                count: value.toLocaleString(locale),
                number: content => <strong>{content}</strong>,
              })}</dd>
            </div>
          ))}
        </dl>
        {error && <p role="alert" className="text-sm text-red-500">{t("countFailed")} {error}</p>}

        <nav className={cn(styles.panel, styles.grid)} aria-label={t("title")}>
          {links.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href}>
              <Icon size={17} aria-hidden="true" />
              <span>{label}</span>
              <ChevronRight size={14} aria-hidden="true" />
            </Link>
          ))}
        </nav>

        <OpenDartUsage />

        <section className={cn(styles.panel, styles.row, styles.setting)}>
          <div>
            <h2><label htmlFor="cooldown-days">{t("cooldown")}</label></h2>
            <p id="cooldown-hint">{t("cooldownHint")}</p>
          </div>
          <div>
            <div className={styles.controls}>
              <input
                id="cooldown-days"
                aria-describedby="cooldown-hint"
                type="number"
                min={0}
                max={3650}
                value={cooldownDays}
                onChange={e => setCooldownDays(e.target.value)}
              />
              <span>{t("days")}</span>
              <button
                type="button"
                onClick={saveCooldown}
                disabled={cooldownSaving || cooldownDays === ""}
                className="bg-brand text-brand-on hover:bg-brand-hover"
              >
                {cooldownSaving ? t("saving") : t("save")}
              </button>
            </div>
            {cooldownMsg && <p role="status">{cooldownMsg}</p>}
          </div>
        </section>
      </main>
    </>
  );
}
