'use client';

import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { kstDay } from '@/lib/attendance';
import { updateAttendance } from '@/components/attendance';
import { CARDS_DEALT, MAX_PICKS, exploreDungeon, isExpeditionLocation, staminaAt, type BattleTurn, type DungeonRun, type ExpeditionLocation, type ExpeditionPlay, type StaminaExpeditionState, type StaminaResult } from '@/lib/staminaExpedition';
import { refreshForge } from './useForge';

type Command = { action: 'play' } & ExpeditionPlay
    | { action: 'upgrade'; expectedSword: number };
type Answer = { state?: StaminaExpeditionState; result?: StaminaResult; error?: string };
type View = Answer & { run?: DungeonRun; facing?: boolean; turn?: BattleTurn; loading: boolean; pending: boolean };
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
        if (run && isExpeditionLocation(run.location) && typeof run.seed === 'string' && Number.isSafeInteger(run.hp) && Number.isSafeInteger(run.startedAt) && Array.isArray(run.picks) && run.picks.length) return run as DungeonRun;
    } catch {}
}

function currentRun(store: Store, { seed, sword }: StaminaExpeditionState): Partial<View> {
    const { run = savedRun(store), facing } = store.view;
    if (run?.seed === seed) return { run, facing: facing ?? exploreDungeon(run, sword).engaged };
    keepRun(store, undefined);
    return run ? { run: undefined, facing: undefined, turn: undefined } : {};
}

async function load(store: Store) {
    if (store.view.loading || store.view.pending) return;
    publish(store, { loading: true, error: undefined });
    const response = await fetch(path, { cache: 'no-store' }).catch(() => null);
    const answer: Answer | null = await response?.json().catch(() => null) ?? null;
    publish(store, response?.ok && answer?.state
        ? { loading: false, state: answer.state, ...currentRun(store, answer.state) }
        : { loading: false, error: 'unavailable' });
}

const fightCommand = (run: DungeonRun): Command => ({ action: 'play', choice: 'fight', ...run });

function enter(store: Store, location: ExpeditionLocation) {
    const { state, run, pending, loading } = store.view;
    if (!state || run || pending || loading) return;
    const startedAt = Math.round(state.now + performance.now() - store.receivedAt), hp = staminaAt(state, startedAt);
    if (hp > 0) publish(store, { run: { location, seed: state.seed, startedAt, hp, picks: [] }, facing: true, turn: undefined, result: undefined, error: undefined });
}

function pick(store: Store, card: number) {
    const { state, run, facing, pending, loading } = store.view;
    if (!state || !run || !facing || pending || loading || card >= CARDS_DEALT || run.picks.length >= MAX_PICKS) return;
    const next: DungeonRun = { ...run, picks: [...run.picks, card] }, { last, over } = exploreDungeon(next, state.sword);
    keepRun(store, next);
    publish(store, { run: next, turn: last, facing: !last?.beaten && !over, error: undefined });
    if (over) void submit(store, store.userId, fightCommand(next), last);
}

function leave(store: Store) {
    const { run, pending } = store.view;
    if (!run || pending) return;
    if (run.picks.length) void submit(store, store.userId, fightCommand(run));
    else publish(store, { run: undefined, facing: undefined });
}

async function submit(store: Store, userId: string, command: Command, turn?: BattleTurn) {
    if (store.view.pending || store.view.loading) return;
    const sameCommand = JSON.stringify(store.retry?.command) === JSON.stringify(command);
    const id = sameCommand && store.retry ? store.retry.id : crypto.randomUUID();
    store.retry = { command, id };
    publish(store, { pending: true, error: undefined, result: undefined, turn });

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
        publish(store, { ...answer, pending: false, run: undefined, facing: undefined, ...!answer.result && { turn: undefined } });
    } else {
        publish(store, { pending: false, turn: undefined, error: 'unavailable' });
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
        if (store && !store.view.pending && !store.view.run && store.view.result?.kind === 'expedition') publish(store, { result: undefined, turn: undefined });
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
        enter: (location: ExpeditionLocation) => { if (store) enter(store, location); },
        advance: () => { if (store?.view.run) publish(store, { facing: true, turn: undefined }); },
        pick: (card: number) => { if (store) pick(store, card); },
        leave: () => { if (store) leave(store); },
        upgrade: (expectedSword: number) => {
            if (!store || !userId) return;
            if (store.view.run) publish(store, { error: 'exploring' });
            else void submit(store, userId, { action: 'upgrade', expectedSword });
        },
    };
}
