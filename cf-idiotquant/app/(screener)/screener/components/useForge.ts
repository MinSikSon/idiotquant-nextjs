'use client';

import { useSyncExternalStore } from 'react';
import { GEARS, gearTier, type Enhanced } from '../land/forge';
import type { HeroGear } from '../land/heroes';
import type { HeroSkillId } from '../land/skills';
import type { StarNodeId } from '../starBuild';
import type { ForgeView, Haul } from '@/lib/server/forge';

export type ForgeAction = { action: 'trip'; land: StarNodeId | 'all' } | { action: 'craft'; gear: HeroSkillId } | { action: 'enhance'; gear: HeroSkillId };
export type ForgeAnswer = { state?: ForgeView; hauls?: Haul[]; result?: Enhanced; error?: string };
export type Forge = ForgeView & { offset: number };
type Store = { forge?: Forge; failed: boolean; loading: boolean; listeners: Set<() => void> };

const stores = new Map<string, Store>();
const noStore = () => () => {};
const nothing = () => undefined;

function publish(store: Store, forge?: Forge) {
    store.forge = forge;
    for (const listener of store.listeners) listener();
}

const withOffset = (state: ForgeView): Forge => ({ ...state, offset: state.now - Date.now() });

function load(store: Store) {
    if (store.loading) return;
    store.loading = true;
    store.failed = false;
    fetch('/api/user/forge', { cache: 'no-store' })
        .then(response => response.ok ? response.json() as Promise<{ state: ForgeView }> : Promise.reject(new Error('forge_unavailable')))
        .then(({ state }) => publish(store, withOffset(state)), () => { store.failed = true; publish(store, store.forge); })
        .finally(() => { store.loading = false; });
}

function storeFor(userId: string) {
    let store = stores.get(userId);
    if (!store) stores.set(userId, store = { failed: false, loading: false, listeners: new Set() });
    return store;
}

export function useForge(userId: string | undefined) {
    const store = userId ? storeFor(userId) : null;
    const forge = useSyncExternalStore(store ? listener => {
        store.listeners.add(listener);
        if (!store.forge && !store.failed) load(store);
        return () => { store.listeners.delete(listener); };
    } : noStore, store ? () => store.forge : nothing, nothing);
    return {
        forge,
        failed: !!store?.failed && !forge,
        retry: () => { if (store) load(store); },
        async act(body: ForgeAction): Promise<ForgeAnswer> {
            if (!store) return {};
            const response = await fetch('/api/user/forge', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
            const answer = await response?.json().catch(() => null) as ForgeAnswer | null;
            if (answer?.state) publish(store, withOffset(answer.state));
            else load(store);
            return answer ?? {};
        },
    };
}

export const forgeGear = (forge: Pick<ForgeView, 'gear'> | undefined): HeroGear =>
    Object.fromEntries(GEARS.map(gear => {
        const plus = forge?.gear[gear];
        return [gear, plus === undefined ? 0 : gearTier(plus)];
    })) as HeroGear;
