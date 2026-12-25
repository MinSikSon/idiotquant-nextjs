"use client";

import { useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { ChevronRight, Shield } from "lucide-react";
import { PageHeader, PAGE_WIDTH } from "@/components/pageHeader";
import { apiRequest } from "@/lib/features/apiRequest";
import { useClientQuery } from "@/lib/utils/clientQuery";
import { cn } from "@/lib/utils";
import { AdminShortcutList } from "../AdminShell";
import { useAdminTodos, type AdminTodo } from "../AdminTodos";
import { useBillingFormat } from "./billing/BillingMembers";
import styles from "./dashboard.module.css";

type UserRow = { id: string; plan: string; role: string };
type CloudflareUsage = { available: boolean; limits: Record<string, number>; used?: Record<string, number> };
type OpenDart = { limit: number; used: number; remaining: number };

const loadUsers = (signal: AbortSignal) => apiRequest("/admin/users", { signal })
  .then(result => result.success ? result.users as UserRow[] : Promise.reject());
const loadCloudflare = (signal: AbortSignal) => apiRequest("/admin/usage", { signal })
  .then(result => result.success ? result.data as CloudflareUsage : Promise.reject());
const loadOpenDart = (signal: AbortSignal) => fetch("/api/proxy/admin/opendart/usage", { cache: "no-store", signal })
  .then(response => response.json())
  .then(body => body.success ? body.data as OpenDart : Promise.reject());

type Confirming = { key: string; action: "approved" | "rejected" | "complete" };

function TodoRow({ todo, confirming, busy, onConfirm, onCancel, onRun }: {
  todo: AdminTodo;
  confirming: Confirming["action"] | null;
  busy: boolean;
  onConfirm: (action: Confirming["action"]) => void;
  onCancel: () => void;
  onRun: () => void;
}) {
  const t = useTranslations("admin.home");
  const order = useTranslations("admin.trading.orderReviews");
  const { date, amount } = useBillingFormat();
  const when = (value: string) => date.format(new Date(value));

  const text = (() => {
    switch (todo.kind) {
      case "cancellation": return {
        title: t("cancellation", { email: todo.email ?? todo.sessionId }),
        detail: [t("requestedAt", { date: when(todo.cancellation.requestedAt) }), todo.cancellation.reason].filter(Boolean).join(" · "),
      };
      case "refund": return {
        title: t("refund", { amount: amount({ amount: todo.refundAmount, currency: "krw" }) }),
        detail: [t("paidAt", { date: when(todo.paidAt) }), t("requestedAt", { date: when(todo.requestedAt) })].join(" · "),
      };
      case "orderReview": return {
        title: t("orderReview", { order: [todo.ticker, todo.side && order(todo.side), todo.quantity != null && order("shares", { count: todo.quantity })].filter(Boolean).join(" ") || order("noDetail") }),
        detail: todo.account ? order("account", { label: todo.account }) : order("accountUnknown"),
      };
      case "mailing": return { title: t("mailing", { email: todo.email }), detail: t("mailingDetail") };
    }
  })();

  const actions = (() => {
    if (todo.kind === "orderReview" || todo.kind === "mailing") {
      return <Link href={todo.kind === "mailing" ? "/admin/mailing" : "/admin/trading"} className={cn("service-button", styles.secondary)}>{t("review")}</Link>;
    }
    if (confirming) {
      return <>
        <button type="button" onClick={onCancel} disabled={busy}>{t("cancel")}</button>
        <button type="button" onClick={onRun} disabled={busy} className={styles.primary}>
          {busy ? t("working") : t(confirming === "complete" ? "confirmComplete" : confirming === "approved" ? "confirmApprove" : "confirmReject")}
        </button>
      </>;
    }
    if (todo.kind === "refund") return <button type="button" className={styles.primary} onClick={() => onConfirm("complete")}>{t("complete")}</button>;
    return <>
      <button type="button" onClick={() => onConfirm("rejected")}>{t("reject")}</button>
      <button type="button" className={styles.primary} onClick={() => onConfirm("approved")}>{t("approve")}</button>
    </>;
  })();

  return <li className={styles.todo}>
    <div><strong>{text.title}</strong><p>{text.detail}</p></div>
    <div className={styles.actions}>{actions}</div>
  </li>;
}

export default function AdminPage() {
  const t = useTranslations("admin.home");
  const shell = useTranslations("admin.shell");
  const locale = useLocale();
  const { loading, todos, failed, destinations, countFor, refresh } = useAdminTodos();
  const { result: users } = useClientQuery(loadUsers);
  const { result: cloudflare } = useClientQuery(loadCloudflare);
  const { result: openDart } = useClientQuery(loadOpenDart);
  const [confirming, setConfirming] = useState<Confirming | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "status" | "alert"; text: string } | null>(null);
  const number = (value: number) => value.toLocaleString(locale);

  async function run(todo: AdminTodo) {
    if (!confirming || busy) return;
    setBusy(true);
    setMessage(null);
    const result = todo.kind === "refund"
      ? await apiRequest("/billing/admin/payapp-refunds/complete", { method: "POST", body: { orderId: todo.orderId } })
      : todo.kind === "cancellation"
        ? await apiRequest("/billing/admin/cancellation", { method: "POST", body: { sessionId: todo.sessionId, decision: confirming.action } })
        : null;
    setBusy(false);
    setConfirming(null);
    if (result?.success || result?.status === 409) {
      setMessage({ tone: "status", text: t("done") });
      refresh();
    } else {
      setMessage({ tone: "alert", text: t("failed", { error: result?.error ?? "" }) });
    }
  }

  const userList = users?.data;
  const cloudflareShare = (() => {
    const usage = cloudflare?.data;
    if (!usage?.available || !usage.used) return null;
    const shares = Object.keys(usage.limits).map(key => (usage.used![key] ?? 0) / usage.limits[key]).filter(Number.isFinite);
    return shares.length ? Math.max(...shares) : null;
  })();
  const dart = openDart?.data;
  const percent = (share: number) => `${Math.round(share * 100)}%`;
  const dash = "—";
  const cards = [
    {
      href: "/admin/billing", label: t("cards.members"),
      value: userList ? t("cards.membersValue", { count: number(userList.length) }) : dash,
      note: userList ? t("cards.membersNote", { pro: number(userList.filter(user => user.plan === "pro").length), admins: number(userList.filter(user => user.role === "admin").length) }) : users?.error ? t("loadFailed") : "",
    },
    {
      href: "/admin/mailing", label: t("cards.mailing"),
      value: destinations ? t("cards.mailingValue", { count: number(destinations.registered - destinations.verified) }) : dash,
      note: destinations ? t("cards.mailingNote", { registered: number(destinations.registered), limit: number(destinations.limit) }) : failed.includes("mailing") ? t("loadFailed") : "",
    },
    {
      href: "/admin/trading", label: t("cards.trading"),
      value: failed.includes("trading") || loading ? dash : t("cards.tradingValue", { count: number(countFor("trading")) }),
      note: failed.includes("trading") ? t("loadFailed") : t("cards.tradingNote"),
    },
    {
      href: "/admin/usage", label: t("cards.cloudflare"),
      value: cloudflareShare == null ? dash : percent(cloudflareShare),
      note: cloudflare?.error || (cloudflare && cloudflareShare == null) ? t("loadFailed") : t("cards.cloudflareNote"),
    },
    {
      href: "/admin/usage", label: t("cards.openDart"),
      value: dart && dart.limit > 0 ? percent(dart.used / dart.limit) : dash,
      note: dart ? t("cards.openDartNote", { count: number(dart.remaining) }) : openDart?.error ? t("loadFailed") : "",
    },
  ];

  return (
    <>
      <PageHeader icon={<Shield size={18} />} title={shell("pages.home")} mobileTitle={shell("title")} mobileTitleInNavigation />
      <main className={cn(PAGE_WIDTH.data, styles.dashboard)}>
        <section aria-labelledby="admin-todos" aria-busy={loading} className={styles.panel}>
          <div className={styles.row}>
            <h2 id="admin-todos">{t("todos")}</h2>
            {!loading && <span>{t("todoCount", { count: todos.length })}</span>}
          </div>
          {message && <p role={message.tone} className={cn(styles.body, message.tone === "alert" && styles.error)}>{message.text}</p>}
          {loading && <p role="status" className={styles.body}>{t("loading")}</p>}
          {!loading && todos.length > 0 && <ul className={styles.todos}>
            {todos.map(todo => (
              <TodoRow key={todo.key} todo={todo}
                confirming={confirming?.key === todo.key ? confirming.action : null}
                busy={busy && confirming?.key === todo.key}
                onConfirm={action => { setMessage(null); setConfirming({ key: todo.key, action }); }}
                onCancel={() => setConfirming(null)}
                onRun={() => run(todo)} />
            ))}
          </ul>}
          {!loading && todos.length === 0 && failed.length === 0 && <p className={styles.body}>{t("none")}</p>}
          {failed.length > 0 && <p role="alert" className={cn(styles.body, styles.error)}>
            {t("sourceFailed", { sources: failed.map(source => shell(`pages.${source}`)).join(", ") })}
          </p>}
        </section>

        <nav aria-label={t("overview")} className={styles.cards}>
          {cards.map(card => (
            <Link key={card.label} href={card.href} className={cn("service-button", styles.card)}>
              <span>{card.label}</span>
              <strong>{card.value}</strong>
              <span>{card.note}</span>
              <ChevronRight size={14} aria-hidden="true" />
            </Link>
          ))}
        </nav>

        <AdminShortcutList />
      </main>
    </>
  );
}
