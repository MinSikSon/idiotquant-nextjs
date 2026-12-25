"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { apiRequest } from "@/lib/features/apiRequest";
import { useClientQuery } from "@/lib/utils/clientQuery";
import type { Cancellation } from "@/lib/utils/billingCancellation";
import type { AdminPageId } from "./adminNav";

export type AdminTodo =
    | { kind: "cancellation"; key: string; page: "requests"; sessionId: string; email: string | null; cancellation: Cancellation }
    | { kind: "refund"; key: string; page: "refunds"; orderId: string; refundAmount: number; paidAt: string; requestedAt: string }
    | { kind: "orderReview"; key: string; page: "trading"; ticker: string | null; side: "buy" | "sell" | null; quantity: number | null; account: string | null }
    | { kind: "mailing"; key: string; page: "mailing"; email: string };

export type MailingDestinations = { registered: number; verified: number; limit: number };

type Source = "requests" | "refunds" | "trading" | "mailing";
type Snapshot = { todos: AdminTodo[]; failed: Source[]; destinations: MailingDestinations | null };

type Loaded<T> = { ok: true; value: T } | { ok: false };

async function settle<T>(load: Promise<T>): Promise<Loaded<T>> {
    try {
        return { ok: true, value: await load };
    } catch {
        return { ok: false };
    }
}

function unwrap<T>(result: { success: boolean; data?: T }): T {
    if (!result.success || result.data === undefined) throw new Error();
    return result.data;
}

async function loadCancellations(signal: AbortSignal): Promise<AdminTodo[]> {
    const page = unwrap<{ subscriptions: { sessionId: string; email: string | null; cancellation: Cancellation | null }[] }>(
        await apiRequest("/billing/admin/subscriptions", { method: "POST", body: { offset: 0, accountId: null, requestStatus: "pending" }, signal }));
    return page.subscriptions.flatMap(({ sessionId, email, cancellation }) => cancellation?.status === "pending"
        ? [{ kind: "cancellation" as const, key: `cancellation:${sessionId}`, page: "requests" as const, sessionId, email, cancellation }]
        : []);
}

async function loadRefunds(signal: AbortSignal): Promise<AdminTodo[]> {
    const page = unwrap<{ refunds: { orderId: string; refundAmount: number; paidAt: string; requestedAt: string }[] }>(
        await apiRequest("/billing/admin/payapp-refunds", { method: "POST", body: { offset: 0 }, signal }));
    return page.refunds.map(({ orderId, refundAmount, paidAt, requestedAt }) => ({
        kind: "refund" as const, key: `refund:${orderId}`, page: "refunds" as const, orderId, refundAmount, paidAt, requestedAt,
    }));
}

async function loadOrderReviews(signal: AbortSignal): Promise<AdminTodo[]> {
    const response = await fetch("/api/proxy/admin/trading/order-reviews", { cache: "no-store", signal });
    const payload = await response.json().catch(() => null);
    if (!response.ok || payload?.success !== true || !Array.isArray(payload.data)) throw new Error();
    return (payload.data as { owner: string; created_at: number; account_label: string | null; ticker: string | null; side: "buy" | "sell" | null; quantity: number | null }[])
        .map(review => ({
            kind: "orderReview" as const, key: `orderReview:${review.owner}:${review.created_at}`, page: "trading" as const,
            ticker: review.ticker, side: review.side, quantity: review.quantity, account: review.account_label,
        }));
}

async function loadDestinations(signal: AbortSignal) {
    return unwrap<MailingDestinations & { addresses: { email: string; verified: boolean }[] }>(
        await apiRequest("/billing/mailing/stocks?destinations=1", { signal }));
}

async function loadSnapshot(signal: AbortSignal): Promise<Snapshot> {
    const [requests, refunds, trading, mailing] = await Promise.all([
        settle(loadCancellations(signal)), settle(loadRefunds(signal)), settle(loadOrderReviews(signal)), settle(loadDestinations(signal)),
    ]);
    const mailingTodos: AdminTodo[] = mailing.ok
        ? mailing.value.addresses.filter(address => !address.verified).map(({ email }) => ({ kind: "mailing" as const, key: `mailing:${email}`, page: "mailing" as const, email }))
        : [];
    const lists: [Source, Loaded<AdminTodo[]>][] = [["requests", requests], ["refunds", refunds], ["trading", trading]];
    return {
        todos: [...lists.flatMap(([, list]) => list.ok ? list.value : []), ...mailingTodos],
        failed: [...lists.filter(([, list]) => !list.ok).map(([source]) => source), ...(mailing.ok ? [] : ["mailing" as const])],
        destinations: mailing.ok ? { registered: mailing.value.registered, verified: mailing.value.verified, limit: mailing.value.limit } : null,
    };
}

type AdminTodosValue = {
    loading: boolean;
    todos: AdminTodo[];
    failed: Source[];
    destinations: MailingDestinations | null;
    countFor: (page: AdminPageId) => number;
    refresh: () => void;
};

const AdminTodosContext = createContext<AdminTodosValue | null>(null);

export function AdminTodosProvider({ children }: { children: ReactNode }) {
    const [revision, setRevision] = useState(0);
    const { result } = useClientQuery(loadSnapshot, revision);
    const snapshot = result?.data;
    const todos = snapshot?.todos ?? [];
    const value: AdminTodosValue = {
        loading: !result,
        todos,
        failed: snapshot?.failed ?? [],
        destinations: snapshot?.destinations ?? null,
        countFor: page => todos.filter(todo => todo.page === page).length,
        refresh: () => setRevision(value => value + 1),
    };
    return <AdminTodosContext.Provider value={value}>{children}</AdminTodosContext.Provider>;
}

export function useAdminTodos() {
    const value = useContext(AdminTodosContext);
    if (!value) throw new Error("useAdminTodos needs AdminTodosProvider");
    return value;
}
