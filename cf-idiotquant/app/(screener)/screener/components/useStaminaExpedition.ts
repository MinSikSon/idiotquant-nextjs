'use client';

import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { kstDay } from '@/lib/attendance';
import { updateAttendance } from '@/components/attendance';
import type { ExpeditionChoice, ExpeditionLocation, StaminaExpeditionState, StaminaResult } from '@/lib/staminaExpedition';
import { refreshForge } from './useForge';

type Command = { action: 'play'; location: ExpeditionLocation; choice: ExpeditionChoice }
    | { action: 'upgrade'; expectedSword: number };
type Answer = { state?: StaminaExpeditionState; result?: StaminaResult; error?: string };
type View = Answer & { loading: boolean; pending: boolean };
type Store = {
    view: View;
    listeners: Set<() => void>;
    retry?: { command: Command; id: string };
};

const path = '/api/user/expedition/stamina';
const empty: View = { loading: false, pending: false };
const stores = new Map<string, Store>();
const emptyView = () => empty;

function storeFor(userId: string) {
    let store = stores.get(userId);
    if (!store) {
        store = { view: empty, listeners: new Set() };
        stores.set(userId, store);
    }
    return store;
}

function publish(store: Store, change: Partial<View>) {
    store.view = { ...store.view, ...change };
    for (const listener of store.listeners) listener();
}

async function load(store: Store) {
    if (store.view.loading || store.view.pending) return;
    publish(store, { loading: true, error: undefined });
    const response = await fetch(path, { cache: 'no-store' }).catch(() => null);
    const answer: Answer | null = await response?.json().catch(() => null) ?? null;
    publish(store, response?.ok && answer?.state
        ? { loading: false, state: answer.state }
        : { loading: false, error: 'unavailable' });
}

async function submit(store: Store, userId: string, command: Command) {
    if (store.view.pending || store.view.loading) return;
    const sameCommand = JSON.stringify(store.retry?.command) === JSON.stringify(command);
    const id = sameCommand && store.retry ? store.retry.id : crypto.randomUUID();
    store.retry = { command, id };
    publish(store, { pending: true, error: undefined, result: undefined });

    const response = await fetch(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...command, id }),
    }).catch(() => null);
    const answer: Answer | null = await response?.json().catch(() => null) ?? null;
    if (response && response.status < 500 && answer) store.retry = undefined;

    if (answer?.state) {
        if (response?.ok) {
            updateAttendance(userId, answer.state.totalXp);
            if (command.action === 'upgrade' || (answer.result?.kind === 'expedition' && answer.result.logs > 0)) refreshForge(userId);
        }
        publish(store, { ...answer, pending: false });
    } else {
        publish(store, { pending: false, error: 'unavailable' });
    }
}

export function useStaminaExpedition(userId: string | undefined, enabled = true) {
    const store = userId && enabled ? storeFor(userId) : null;
    const subscribe = useCallback((listener: () => void) => {
        if (!store) return () => {};
        store.listeners.add(listener);
        if (store.listeners.size === 1) void load(store);
        return () => { store.listeners.delete(listener); };
    }, [store]);
    const view = useSyncExternalStore(subscribe, store ? () => store.view : emptyView, emptyView);
    const serverTime = view.state?.now;
    useEffect(() => {
        if (!store || serverTime === undefined) return;
        const refresh = () => void load(store);
        const midnight = Date.parse(`${kstDay(serverTime)}T00:00:00+09:00`) + 86_400_000;
        const timer = window.setTimeout(refresh, Math.max(1_000, midnight - serverTime + 1_000));
        window.addEventListener('focus', refresh);
        return () => {
            window.clearTimeout(timer);
            window.removeEventListener('focus', refresh);
        };
    }, [store, serverTime]);

    const retry = store?.retry?.command;
    return {
        ...view,
        fighting: view.pending && retry?.action === 'play' && retry.choice === 'fight',
        retryUpgrade: store && userId && retry?.action === 'upgrade' && !view.pending
            ? () => { void submit(store, userId, retry); }
            : undefined,
        reload: () => { if (store) void load(store); },
        play: (location: ExpeditionLocation, choice: ExpeditionChoice) => {
            if (store && userId) void submit(store, userId, { action: 'play', location, choice });
        },
        upgrade: (expectedSword: number) => {
            if (store && userId) void submit(store, userId, { action: 'upgrade', expectedSword });
        },
    };
}
