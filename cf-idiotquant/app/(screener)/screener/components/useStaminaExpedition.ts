'use client';

import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { kstDay } from '@/lib/attendance';
import { updateAttendance } from '@/components/attendance';
import { exploreDungeon, isExpeditionLocation, staminaAt, type BattleCard, type DungeonRun, type ExpeditionLocation, type ExpeditionPlay, type Floor, type StaminaExpeditionState, type StaminaResult } from '@/lib/staminaExpedition';
import { refreshForge } from './useForge';

type Command = { action: 'play' } & ExpeditionPlay
    | { action: 'upgrade'; expectedSword: number };
type Answer = { state?: StaminaExpeditionState; result?: StaminaResult; error?: string };
type Battle = { floor: Floor; cards: readonly BattleCard[]; hits: readonly number[]; hp: number };
type View = Answer & { run?: DungeonRun; battle?: Battle; loading: boolean; pending: boolean };
type Store = {
    userId: string;
    view: View;
    listeners: Set<() => void>;
    receivedAt: number;
    retry?: { command: Command; id: string };
};

const path = '/api/user/expedition/stamina';
const empty: View = { loading: false, pending: false };
const stores = new Map<string, Store>();
const emptyView = () => empty;

function storeFor(userId: string) {
    let store = stores.get(userId);
    if (!store) {
        store = { userId, view: empty, listeners: new Set(), receivedAt: 0 };
        stores.set(userId, store);
    }
    return store;
}

function publish(store: Store, change: Partial<View>) {
    if (change.state) store.receivedAt = performance.now();
    store.view = { ...store.view, ...change };
    for (const listener of store.listeners) listener();
}

const runKey = (userId: string) => `dungeon-run:${userId}`;

function keepRun({ userId }: Store, run: DungeonRun | undefined) {
    try {
        if (run) localStorage.setItem(runKey(userId), JSON.stringify(run));
        else localStorage.removeItem(runKey(userId));
    } catch {}
}

function savedRun({ userId }: Store): DungeonRun | undefined {
    try {
        const run = JSON.parse(localStorage.getItem(runKey(userId)) ?? 'null') as Partial<DungeonRun> | null;
        if (run && isExpeditionLocation(run.location) && typeof run.seed === 'string' && Number.isSafeInteger(run.hp) && Array.isArray(run.starts) && run.starts.length) return run as DungeonRun;
    } catch {}
}

function currentRun(store: Store, seed: string): Partial<View> {
    const run = store.view.run ?? savedRun(store);
    if (run?.seed === seed) return { run };
    keepRun(store, undefined);
    return run ? { run: undefined, battle: undefined } : {};
}

async function load(store: Store) {
    if (store.view.loading || store.view.pending) return;
    publish(store, { loading: true, error: undefined });
    const response = await fetch(path, { cache: 'no-store' }).catch(() => null);
    const answer: Answer | null = await response?.json().catch(() => null) ?? null;
    publish(store, response?.ok && answer?.state
        ? { loading: false, state: answer.state, ...currentRun(store, answer.state.seed) }
        : { loading: false, error: 'unavailable' });
}

const fightCommand = (run: DungeonRun): Command => ({ action: 'play', choice: 'fight', ...run });

function fight(store: Store, location: ExpeditionLocation) {
    const { state, run, pending, loading } = store.view;
    if (!state || pending || loading) return;
    const starts = run?.starts ?? [], now = Math.round(state.now + performance.now() - store.receivedAt);
    const startedAt = Math.max(now, (starts.at(-1) ?? 0) + 1), hp = run?.hp ?? staminaAt(state, startedAt);
    if (hp < 1) return;
    const next: DungeonRun = { location: run?.location ?? location, seed: state.seed, hp, starts: [...starts, startedAt] };
    const explored = exploreDungeon(next, state.sword);
    const battle = { ...explored.battle, floor: starts.length as Floor };
    keepRun(store, next);
    publish(store, { run: next, battle, result: undefined, error: undefined });
    if (explored.over) void submit(store, store.userId, fightCommand(next), battle);
}

async function submit(store: Store, userId: string, command: Command, battle?: Battle) {
    if (store.view.pending || store.view.loading) return;
    const sameCommand = JSON.stringify(store.retry?.command) === JSON.stringify(command);
    const id = sameCommand && store.retry ? store.retry.id : crypto.randomUUID();
    store.retry = { command, id };
    publish(store, { pending: true, error: undefined, result: undefined, battle });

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
            if (command.action === 'upgrade' || (answer.result?.kind === 'expedition' && (answer.result.logs > 0 || answer.result.gearLoss))) refreshForge(userId);
        }
        keepRun(store, undefined);
        publish(store, { ...answer, pending: false, run: undefined, ...!answer.result && { battle: undefined } });
    } else {
        publish(store, { pending: false, battle: undefined, error: 'unavailable' });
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
    const settle = useCallback(() => {
        if (store && !store.view.pending && !store.view.run && store.view.result?.kind === 'expedition') publish(store, { result: undefined, battle: undefined });
    }, [store]);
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
        settle,
        retryUpgrade: store && userId && retry?.action === 'upgrade' && !view.pending
            ? () => { void submit(store, userId, retry); }
            : undefined,
        reload: () => { if (store) void load(store); },
        unsaved: !view.pending && retry?.action === 'play' && retry.choice === 'fight',
        scout: (location: ExpeditionLocation) => {
            if (store && userId) void submit(store, userId, { action: 'play', location, choice: 'safe' });
        },
        fight: (location: ExpeditionLocation) => { if (store) fight(store, location); },
        leave: () => {
            if (store && userId && store.view.run) void submit(store, userId, fightCommand(store.view.run));
        },
        upgrade: (expectedSword: number) => {
            if (!store || !userId) return;
            if (store.view.run) publish(store, { error: 'exploring' });
            else void submit(store, userId, { action: 'upgrade', expectedSword });
        },
    };
}
