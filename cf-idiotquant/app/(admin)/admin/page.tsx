"use client";

import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import Link from "next/link";
import OpenDartUsage from "./OpenDartUsage";
import { Users, Shield, ArrowRight, BookOpen, Clock, CreditCard, Mail } from "lucide-react";
import { cn } from "@/lib/utils";
import { PageHeader, PAGE_WIDTH } from "@/components/pageHeader";

interface UserRow {
  id: string;
  name: string | null;
  nickname?: string | null;
  email: string | null;
  plan: string;
  role: string;
  createdAt: number | null;
  lastLoginAt: number | null;
  /**
   * 어떤 문으로 들어왔는가. 워커가 `accounts.provider` 를 이어 붙여 준다 — `"kakao,google"`.
   *
   * **한 사람이 둘을 다 가질 수 있다.** 같은 이메일이면 계정이 하나로 합쳐지므로
   * (`allowDangerousEmailAccountLinking`) 카카오로 가입한 사람이 구글로도 들어올 수 있고,
   * 그때 이 값에 둘이 함께 온다. 옛 워커가 이 필드를 안 주면 `undefined` 다.
   */
  providers?: string | null;
}

const PROVIDER_LABEL: Record<string, string> = {
  kakao: "카카오",
  google: "구글",
};

// 카카오는 자기 노란색, 구글은 흰 바탕 — 로그인 버튼과 같은 색이라 눈으로 바로 이어진다.
const PROVIDER_CLASS: Record<string, string> = {
  kakao: "bg-[#FEE500] text-[#191919]",
  google: "bg-white text-[#1f1f1f] border border-neutral-300",
};

const PLAN_LABEL: Record<string, string> = {
  free: "Free",
  pro: "Pro",
  business: "Business",
};

const PLAN_CLASS: Record<string, string> = {
  free: "bg-neutral-100 dark:bg-surface-dark-muted text-neutral-500 dark:text-neutral-400",
  pro: "bg-brand-light dark:bg-brand-muted/50 text-brand-ink dark:text-brand-ink",
  business: "bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400",
};

export default function AdminPage() {
  const { data: session, status } = useSession();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [cooldownDays, setCooldownDays] = useState("");
  const [cooldownSaving, setCooldownSaving] = useState(false);
  const [cooldownMsg, setCooldownMsg] = useState<string | null>(null);

  const isAdmin = (session?.user as any)?.role === "admin";

  useEffect(() => {
    if (!isAdmin) return;
    fetch("/api/proxy/admin/users")
      .then(r => r.json())
      .then(data => {
        if (data.success) setUsers(data.users);
        else setError(data.error ?? "불러오기 실패");
      })
      .catch(e => setError(String(e)))
      .finally(() => setLoading(false));

    fetch("/api/proxy/user/withdraw-cooldown")
      .then(r => r.json())
      .then(d => { if (d?.days != null) setCooldownDays(String(d.days)); })
      .catch(() => {});
  }, [isAdmin]);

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
        setCooldownMsg("저장되었습니다");
      } else {
        setCooldownMsg(d?.error ?? "저장 실패");
      }
    } catch (e) {
      setCooldownMsg("저장 실패");
    } finally {
      setCooldownSaving(false);
    }
  };

  if (status === "loading") {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-sm text-neutral-600 dark:text-neutral-300">
        권한 확인 중…
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-sm text-red-500">
        접근 권한이 없습니다.
      </div>
    );
  }

  return (
    <>
      <PageHeader
        width="content"
        icon={<Shield size={18} />}
        title="어드민 대시보드"
        mobileTitleInNavigation
        meta="카카오 가입 회원 현황"
      />
      <main className={cn(PAGE_WIDTH.data, "service-content flex flex-col gap-5")}>

      {/* 관리 메뉴 링크 */}
      <div className="flex flex-wrap gap-2">
        <Link
          href="/admin/ticker-map"
          className="flex min-h-11 items-center gap-2 px-4 py-2 bg-surface-card dark:bg-surface-dark-card border border-neutral-200 dark:border-border-subtle-dark rounded-[var(--radius-control)] text-sm font-semibold text-neutral-700 dark:text-neutral-300 hover:border-brand hover:text-brand-ink transition-colors group"
        >
          <BookOpen size={13} className="text-neutral-600 dark:text-neutral-300 group-hover:text-brand-ink transition-colors" />
          종목명 매핑 관리
          <ArrowRight size={11} className="text-neutral-300 group-hover:text-brand-ink transition-colors" />
        </Link>
        <Link
          href="/admin/billing"
          className="flex min-h-11 items-center gap-2 rounded-[var(--radius-control)] border border-neutral-200 bg-surface-card px-4 py-2 text-sm font-semibold text-neutral-700 transition-colors hover:border-brand hover:text-brand-ink dark:border-border-subtle-dark dark:bg-surface-dark-card dark:text-neutral-300"
        >
          <CreditCard size={14} aria-hidden="true" />
          구독관리
          <ArrowRight size={11} aria-hidden="true" />
        </Link>
        <Link
          href="/admin/mailing"
          className="flex min-h-11 items-center gap-2 rounded-[var(--radius-control)] border border-neutral-200 bg-surface-card px-4 py-2 text-sm font-semibold text-neutral-700 transition-colors hover:border-brand hover:text-brand-ink dark:border-border-subtle-dark dark:bg-surface-dark-card dark:text-neutral-300"
        >
          <Mail size={14} aria-hidden="true" />
          발송 종목 관리
          <ArrowRight size={11} aria-hidden="true" />
        </Link>
      </div>

      <Link href="/admin/trading" className="flex min-h-11 items-center justify-between gap-3 rounded-[var(--radius-panel)] border border-neutral-200 bg-surface-card p-4 text-sm font-semibold text-neutral-800 hover:border-brand dark:border-border-subtle-dark dark:bg-surface-dark-card dark:text-neutral-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink">
        자동매매 운영 현황 <ArrowRight size={14} />
      </Link>

      <OpenDartUsage />

      {/* 재가입 쿨다운 설정 */}
      <div className="bg-surface-card dark:bg-surface-dark border border-neutral-200/70 dark:border-surface-dark-border rounded-[var(--radius-panel)] p-5">
        <div className="flex items-center gap-2 mb-1">
          <Clock size={14} className="text-neutral-600 dark:text-neutral-300" />
          <span className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">재가입 쿨다운</span>
        </div>
        <p className="text-xs text-neutral-600 dark:text-neutral-300 mb-3">탈퇴 후 같은 카카오 계정의 재가입을 막을 기간(일). 0이면 제한 없음.</p>
        <div className="flex items-center gap-2 flex-wrap">
          <input
            type="number"
            min={0}
            max={3650}
            value={cooldownDays}
            onChange={(e) => setCooldownDays(e.target.value)}
            className="min-h-11 w-28 px-3 py-2 rounded-[var(--radius-control)] border border-neutral-200 dark:border-border-subtle-dark bg-surface-card dark:bg-surface-dark-card text-base text-neutral-800 dark:text-neutral-200 outline-none focus:border-brand-ink focus-visible:ring-2 focus-visible:ring-brand-ink"
          />
          <span className="text-sm text-neutral-500 dark:text-neutral-400">일</span>
          <button
            onClick={saveCooldown}
            disabled={cooldownSaving || cooldownDays === ""}
            className="ml-1 min-h-11 px-4 py-2 rounded-[var(--radius-control)] text-sm font-semibold text-brand-on bg-brand hover:bg-brand-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink"
          >
            {cooldownSaving ? "저장 중…" : "저장"}
          </button>
          {cooldownMsg && <span className="text-xs text-neutral-500 dark:text-neutral-400">{cooldownMsg}</span>}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "전체 회원",  value: users.length },
          { label: "Pro 플랜",   value: users.filter(u => u.plan === "pro").length },
          { label: "Business",   value: users.filter(u => u.plan === "business").length },
          { label: "어드민",     value: users.filter(u => u.role === "admin").length },
        ].map(stat => (
          <div key={stat.label} className="bg-surface-card dark:bg-surface-dark border border-neutral-200/70 dark:border-surface-dark-border rounded-[var(--radius-panel)] p-4">
            <p className="text-xs text-neutral-600 dark:text-neutral-300 mb-1">{stat.label}</p>
            <p className="text-2xl font-black text-neutral-900 dark:text-white">
              {loading ? "—" : stat.value}
            </p>
          </div>
        ))}
      </div>

      {/* User Table */}
      <div className="bg-surface-card dark:bg-surface-dark border border-neutral-200/70 dark:border-surface-dark-border rounded-[var(--radius-panel)] overflow-hidden">
        <div className="flex items-center gap-2 px-5 py-4 border-b border-neutral-100 dark:border-surface-dark-hover">
          <Users size={14} className="text-neutral-600 dark:text-neutral-300" />
          {/* 문이 둘이 됐으므로 "카카오 가입자" 가 아니다 — 가입 경로는 줄마다 배지로 적는다 */}
          <span className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">가입자 목록</span>
          {!loading && (
            <span className="ml-auto text-xs text-neutral-600 dark:text-neutral-300">{users.length}명</span>
          )}
        </div>

        {loading && (
          <div className="p-10 text-center text-sm text-neutral-600 dark:text-neutral-300">불러오는 중…</div>
        )}
        {error && (
          <div className="p-10 text-center text-sm text-red-500">{error}</div>
        )}
        {!loading && !error && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-neutral-100 dark:border-surface-dark-hover bg-surface-canvas dark:bg-surface-dark-card">
                  <th className="text-left px-5 py-3 text-xs font-semibold text-neutral-600 dark:text-neutral-300 uppercase tracking-wider">기존 이름 / 닉네임</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-neutral-600 dark:text-neutral-300 uppercase tracking-wider">이메일</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-neutral-600 dark:text-neutral-300 uppercase tracking-wider">가입 경로</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-neutral-600 dark:text-neutral-300 uppercase tracking-wider">플랜</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-neutral-600 dark:text-neutral-300 uppercase tracking-wider">역할</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-neutral-600 dark:text-neutral-300 uppercase tracking-wider">가입일</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-neutral-600 dark:text-neutral-300 uppercase tracking-wider">마지막 로그인</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-[#2c2b27]">
                {users.map(u => (
                  <tr key={u.id} className="hover:bg-surface-canvas dark:hover:bg-surface-dark-card transition-colors">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-neutral-100 dark:bg-surface-dark-muted flex items-center justify-center text-xs font-black text-neutral-600 dark:text-neutral-300 shrink-0">
                          {u.name?.[0] ?? "?"}
                        </div>
                        <div className="min-w-0">
                          <span className="block font-medium text-neutral-800 dark:text-neutral-200">{u.name ?? "—"}</span>
                          {u.nickname && <span className="mt-0.5 block text-xs text-neutral-500 dark:text-neutral-400">닉네임: {u.nickname}</span>}
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-neutral-500 dark:text-neutral-400 text-xs">{u.email ?? "—"}</td>
                    <td className="px-5 py-3">
                      {/* 둘 다 있으면 둘 다 보인다 — 같은 이메일이면 계정이 합쳐지기 때문이다.
                          옛 워커가 providers 를 안 주면 이 칸은 "—" 로 비워 둔다. */}
                      <div className="flex items-center gap-1">
                        {(u.providers ?? "").split(",").filter(Boolean).map(p => (
                          <span
                            key={p}
                            className={cn(
                              "text-xs font-extrabold px-1.5 py-0.5 rounded whitespace-nowrap",
                              PROVIDER_CLASS[p] ?? "bg-neutral-100 dark:bg-surface-dark-muted text-neutral-500 dark:text-neutral-400"
                            )}
                          >
                            {PROVIDER_LABEL[p] ?? p}
                          </span>
                        ))}
                        {!u.providers && <span className="text-xs text-neutral-600 dark:text-neutral-300">—</span>}
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <span className={cn(
                        "text-xs font-extrabold px-1.5 py-0.5 rounded uppercase tracking-tight",
                        PLAN_CLASS[u.plan] ?? PLAN_CLASS.free
                      )}>
                        {PLAN_LABEL[u.plan] ?? u.plan}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      {u.role === "admin" ? (
                        <span className="text-xs font-extrabold px-1.5 py-0.5 rounded uppercase tracking-tight bg-red-50 dark:bg-red-950/30 text-red-500 dark:text-red-400">
                          Admin
                        </span>
                      ) : (
                        <span className="text-xs text-neutral-600 dark:text-neutral-300">user</span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-neutral-600 dark:text-neutral-300 text-xs">
                      {u.createdAt ? new Date(u.createdAt * 1000).toLocaleDateString("ko-KR") : "—"}
                    </td>
                    <td className="px-5 py-3 text-neutral-600 dark:text-neutral-300 text-xs">
                      {u.lastLoginAt ? new Date(u.lastLoginAt * 1000).toLocaleDateString("ko-KR") : "—"}
                    </td>
                  </tr>
                ))}
                {users.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-5 py-10 text-center text-neutral-600 dark:text-neutral-300 text-sm">가입자 없음</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
      </main>
    </>
  );
}
