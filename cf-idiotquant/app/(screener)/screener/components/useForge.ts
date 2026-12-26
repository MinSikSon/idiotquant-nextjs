'use client';

import { useSyncExternalStore } from 'react';
import { craftable, enhanceable, makeGear, pastCooldown, pastReadyAt, pickLands, tripCooldown, tripReadyAt, type Enhanced } from '../land/forge';
import { landSkill, type HeroSkillId } from '../land/skills';
import type { StarNodeId } from '../starBuild';
import type { ForgeView } from '@/lib/server/forge';

type Action = { action: 'pick'; lands: StarNodeId[] } | { action: 'past' } | { action: 'craft' | 'enhance'; gear: HeroSkillId };
type Answer = { state?: ForgeView; result?: Enhanced; error?: string };
type Change = (forge: Forge) => Forge;
export type Forge = ForgeView & { offset: number };
export type Forging = { gear?: HeroSkillId };
export type Outcome = { gear: HeroSkillId; kind: Enhanced['kind'] | 'made' | 'striking' };
type Shown = { forge?: Forge; failed: boolean; error?: string | true; outcome?: Outcome };
type Store = { shown: Shown; confirmed?: Forge; pending: Change[]; loading?: Promise<void>; queue: Promise<unknown>; listeners: Set<() => void> };

const SECOND = 1_000;
const LAND_TICK = 30 * SECOND;
const STRIKE_MS = 350;
const HOUR = 3_600_000;
const NOTHING: Shown = { failed: false };

const stores = new Map<string, Store>();
const noStore = () => () => {};
const nothing = () => NOTHING;

function publish(store: Store, change: Partial<Omit<Shown, 'forge'>> = {}) {
    const forge = store.confirmed && store.pending.reduce((forge, apply) => apply(forge), store.confirmed);
    store.shown = { ...store.shown, ...change, forge };
    for (const listener of store.listeners) listener();
}

const withOffset = (state: ForgeView): Forge => ({ ...state, offset: state.now - Date.now() });

function load(store: Store) {
    return store.loading ??= fetch('/api/user/forge', { cache: 'no-store' })
        .then(response => response.ok ? response.json() as Promise<{ state: ForgeView }> : Promise.reject(new Error('forge_unavailable')))
        .then(({ state }) => { store.confirmed = withOffset(state); publish(store, { failed: false }); }, () => publish(store, { failed: true }))
        .finally(() => { store.loading = undefined; });
}

function storeFor(userId: string) {
    let store = stores.get(userId);
    if (!store) stores.set(userId, store = { shown: NOTHING, pending: [], queue: Promise.resolve(), listeners: new Set() });
    return store;
}

const inTurn = (store: Store, run: () => Promise<unknown>) => store.queue = store.queue.then(run);

export function refreshForge(userId: string) {
    const store = stores.get(userId);
    if (store) void inTurn(store, async () => { await store.loading; await load(store); });
}

async function send(body: Action): Promise<Answer> {
    const response = await fetch('/api/user/forge', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
    return await response?.json().catch(() => null) as Answer | null ?? {};
}

function act(store: Store, body: Action, options: { change?: Change; outcome?: Outcome; least?: number } = {}) {
    const { change, outcome, least = 0 } = options;
    if (change) store.pending = [...store.pending, change];
    publish(store, { error: undefined, outcome });
    void inTurn(store, async () => {
        const [answer] = await Promise.all([send(body), new Promise(done => setTimeout(done, least))]);
        store.pending = store.pending.filter(waiting => waiting !== change);
        if (answer.state) store.confirmed = withOffset(answer.state);
        const settled = answer.result && body.action === 'enhance' ? { outcome: { gear: body.gear, kind: answer.result.kind } } : outcome && !answer.state ? { outcome: undefined } : {};
        publish(store, { ...settled, ...!answer.state && { error: answer.error ?? true } });
        if (!answer.state) await load(store);
    });
}

export function useForge(userId: string | undefined) {
    const store = userId ? storeFor(userId) : null;
    const shown = useSyncExternalStore(store ? listener => {
        store.listeners.add(listener);
        if (!store.shown.forge && !store.shown.failed) void load(store);
        return () => { store.listeners.delete(listener); };
    } : noStore, store ? () => store.shown : nothing, nothing);
    return {
        ...shown,
        retry: () => { if (store) void load(store); },
        forget: () => { if (store && store.shown.outcome?.kind !== 'striking') publish(store, { error: undefined, outcome: undefined }); },
        pick: (lands: StarNodeId[]) => {
            if (!store?.shown.forge || !lands.length) return;
            const at = Date.now() + store.shown.forge.offset;
            act(store, { action: 'pick', lands }, { change: forge => pickLands(forge, lands, at), outcome: store.shown.outcome?.kind === 'striking' ? store.shown.outcome : undefined });
        },
        leavePast: () => {
            if (!store?.shown.forge) return;
            const past = Date.now() + store.shown.forge.offset;
            act(store, { action: 'past' }, { change: forge => ({ ...forge, past }) });
        },
        craft: (gear: HeroSkillId) => { if (store) act(store, { action: 'craft', gear }, { change: forge => makeGear(forge, gear), outcome: { gear, kind: 'made' } }); },
        enhance: (gear: HeroSkillId) => { if (store && store.shown.outcome?.kind !== 'striking') act(store, { action: 'enhance', gear }, { outcome: { gear, kind: 'striking' }, least: STRIKE_MS }); },
    };
}

const forging = { value: null as Forging | null, listeners: new Set<() => void>() };

export function openForge(value: Forging | null) {
    forging.value = value;
    for (const listener of forging.listeners) listener();
}

export const useForging = () => useSyncExternalStore(listener => {
    forging.listeners.add(listener);
    return () => { forging.listeners.delete(listener); };
}, () => forging.value, () => null);

const clock = { now: 0, landNow: 0, timer: undefined as ReturnType<typeof setInterval> | undefined, listeners: new Set<() => void>() };

function watchClock(listener: () => void) {
    clock.listeners.add(listener);
    if (!clock.timer) {
        clock.now = clock.landNow = Date.now();
        clock.timer = setInterval(() => {
            clock.now = Date.now();
            if (clock.now - clock.landNow >= LAND_TICK) clock.landNow = clock.now;
            for (const each of clock.listeners) each();
        }, SECOND);
    }
    return () => {
        clock.listeners.delete(listener);
        if (clock.listeners.size || !clock.timer) return;
        clearInterval(clock.timer);
        clock.timer = undefined;
    };
}

export function useLandWait(forge: Forge | undefined) {
    const now = useSyncExternalStore(watchClock, () => clock.landNow, () => 0) + (forge?.offset ?? 0);
    return (land: StarNodeId) => {
        const gear = landSkill(land);
        return forge && gear ? Math.min(Math.max(0, tripReadyAt(forge, land, gear) - now), tripCooldown(forge.gear[gear])) : 0;
    };
}

export const landShare = (forge: Forge, land: StarNodeId, wait: number) => 1 - wait / tripCooldown(forge.gear[landSkill(land)!]);

export function usePastWait(forge: Forge | undefined) {
    const whole = forge ? pastCooldown(forge.gear) : 0;
    const left = () => forge ? Math.min(Math.max(0, Math.ceil((pastReadyAt(forge) - clock.now - forge.offset) / SECOND) * SECOND), whole) : 0;
    const wait = useSyncExternalStore(watchClock, left, () => 0);
    return { wait, share: whole ? 1 - wait / whole : 1 };
}

export function durationText(t: (key: string, values: Record<string, number>) => string, duration: number) {
    const total = Math.ceil(duration / SECOND), minutes = Math.floor(total / 60), seconds = total % 60;
    return [minutes > 0 && t('forge.minutes', { minutes }), seconds > 0 && t('forge.seconds', { seconds })].filter(Boolean).join(' ');
}

export const waitText = (t: (key: string, values: Record<string, number>) => string, wait: number) => wait < HOUR
    ? t('forge.minutes', { minutes: Math.max(1, Math.ceil(wait / 60_000)) }) : t('forge.hours', { hours: Math.ceil(wait / HOUR) });

export const canWork = (forge: Forge, gear: HeroSkillId) => craftable(forge, gear) || enhanceable(forge, gear);
