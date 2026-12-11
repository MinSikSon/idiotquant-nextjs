"use client";

import { useClientQuery } from "@/lib/utils/clientQuery";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import Link from "next/link";
import OpenDartUsage from "./OpenDartUsage";
import { Shield, ArrowRight, BookOpen, Clock, CreditCard, Mail } from "lucide-react";
import { cn } from "@/lib/utils";
import { PageHeader, PAGE_WIDTH } from "@/components/pageHeader";

// 가입자 목록은 /admin/billing 의 회원 목록 한 곳에서 본다. 여기는 숫자만 센다.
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

  return (
    <>
      <PageHeader
        width="content"
        icon={<Shield size={18} />}
        title={t("title")}
        mobileTitleInNavigation
        meta={t("meta")}
      />
      <main className={cn(PAGE_WIDTH.data, "service-content flex flex-col gap-5")}>

      {/* 관리 메뉴 링크 */}
      <div className="flex flex-wrap gap-2">
        <Link
          href="/admin/ticker-map"
          className="flex min-h-11 items-center gap-2 px-4 py-2 bg-surface-card dark:bg-surface-dark-card border border-neutral-200 dark:border-border-subtle-dark rounded-[var(--radius-control)] text-sm font-semibold text-neutral-700 dark:text-neutral-300 hover:border-brand hover:text-brand-ink transition-colors group"
        >
          <BookOpen size={13} className="text-neutral-600 dark:text-neutral-300 group-hover:text-brand-ink transition-colors" />
          {t("tickerMap")}
          <ArrowRight size={11} className="text-neutral-300 group-hover:text-brand-ink transition-colors" />
        </Link>
        <Link
          href="/admin/billing"
          className="flex min-h-11 items-center gap-2 rounded-[var(--radius-control)] border border-neutral-200 bg-surface-card px-4 py-2 text-sm font-semibold text-neutral-700 transition-colors hover:border-brand hover:text-brand-ink dark:border-border-subtle-dark dark:bg-surface-dark-card dark:text-neutral-300"
        >
          <CreditCard size={14} aria-hidden="true" />
          {t("billing")}
          <ArrowRight size={11} aria-hidden="true" />
        </Link>
        <Link
          href="/admin/mailing"
          className="flex min-h-11 items-center gap-2 rounded-[var(--radius-control)] border border-neutral-200 bg-surface-card px-4 py-2 text-sm font-semibold text-neutral-700 transition-colors hover:border-brand hover:text-brand-ink dark:border-border-subtle-dark dark:bg-surface-dark-card dark:text-neutral-300"
        >
          <Mail size={14} aria-hidden="true" />
          {t("mailing")}
          <ArrowRight size={11} aria-hidden="true" />
        </Link>
      </div>

      <Link href="/admin/trading" className="flex min-h-11 items-center justify-between gap-3 rounded-[var(--radius-panel)] border border-neutral-200 bg-surface-card p-4 text-sm font-semibold text-neutral-800 hover:border-brand dark:border-border-subtle-dark dark:bg-surface-dark-card dark:text-neutral-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink">
        {t("trading")} <ArrowRight size={14} />
      </Link>

      <OpenDartUsage />

      {/* 재가입 쿨다운 설정 */}
      <div className="bg-surface-card dark:bg-surface-dark border border-neutral-200/70 dark:border-surface-dark-border rounded-[var(--radius-panel)] p-5">
        <div className="flex items-center gap-2 mb-1">
          <Clock size={14} className="text-neutral-600 dark:text-neutral-300" />
          <span className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">{t("cooldown")}</span>
        </div>
        <p className="text-xs text-neutral-600 dark:text-neutral-300 mb-3">{t("cooldownHint")}</p>
        <div className="flex items-center gap-2 flex-wrap">
          <input
            type="number"
            min={0}
            max={3650}
            value={cooldownDays}
            onChange={(e) => setCooldownDays(e.target.value)}
            className="min-h-11 w-28 px-3 py-2 rounded-[var(--radius-control)] border border-neutral-200 dark:border-border-subtle-dark bg-surface-card dark:bg-surface-dark-card text-base text-neutral-800 dark:text-neutral-200 outline-none focus:border-brand-ink focus-visible:ring-2 focus-visible:ring-brand-ink"
          />
          <span className="text-sm text-neutral-500 dark:text-neutral-400">{t("days")}</span>
          <button
            onClick={saveCooldown}
            disabled={cooldownSaving || cooldownDays === ""}
            className="ml-1 min-h-11 px-4 py-2 rounded-[var(--radius-control)] text-sm font-semibold text-brand-on bg-brand hover:bg-brand-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink"
          >
            {cooldownSaving ? t("saving") : t("save")}
          </button>
          {cooldownMsg && <span className="text-xs text-neutral-500 dark:text-neutral-400">{cooldownMsg}</span>}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: t("totalMembers"),  value: users.length },
          { label: t("proPlan"),   value: users.filter(u => u.plan === "pro").length },
          { label: t("business"),   value: users.filter(u => u.plan === "business").length },
          { label: t("admins"),     value: users.filter(u => u.role === "admin").length },
        ].map(stat => (
          <div key={stat.label} className="bg-surface-card dark:bg-surface-dark border border-neutral-200/70 dark:border-surface-dark-border rounded-[var(--radius-panel)] p-4">
            <p className="text-xs text-neutral-600 dark:text-neutral-300 mb-1">{stat.label}</p>
            <p className="text-2xl font-black text-neutral-900 dark:text-white">
              {loading ? "—" : stat.value}
            </p>
          </div>
        ))}
      </div>
      {error && <p role="alert" className="text-sm text-red-500">{t("countFailed")} {error}</p>}
      </main>
    </>
  );
}
