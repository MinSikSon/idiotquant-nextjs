'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { RESET_LIMITS, guestResetsUsed, kstDay } from '../resets';

export type BuildResets = { left: number | null; consume: () => Promise<boolean> };

const GUEST_KEY = 'screener-build-resets';
const GUEST_EVENT = 'screener-build-resets';
type Count = { used: number; limit: number };

const readGuestUsed = () => guestResetsUsed(localStorage.getItem(GUEST_KEY), kstDay(Date.now()));
function subscribeGuest(onChange: () => void) {
    window.addEventListener('storage', onChange);
    window.addEventListener(GUEST_EVENT, onChange);
    return () => {
        window.removeEventListener('storage', onChange);
        window.removeEventListener(GUEST_EVENT, onChange);
    };
}

export function useBuildResets(signedIn: boolean | null): BuildResets {
    const guestUsed = useSyncExternalStore(subscribeGuest, readGuestUsed, () => null);
    const [member, setMember] = useState<Count | null>(null);

    useEffect(() => {
        if (!signedIn) return;
        let live = true;
        fetch('/api/user/screener-reset', { cache: 'no-store' })
            .then(response => response.ok ? response.json() as Promise<Count> : null)
            .then(next => { if (live) setMember(next); })
            .catch(() => { if (live) setMember(null); });
        return () => { live = false; };
    }, [signedIn]);

    const consume = useCallback(async () => {
        if (signedIn === null) return false;
        if (!signedIn) {
            const used = readGuestUsed();
            if (used >= RESET_LIMITS.guest) return false;
            localStorage.setItem(GUEST_KEY, JSON.stringify({ day: kstDay(Date.now()), used: used + 1 }));
            window.dispatchEvent(new Event(GUEST_EVENT));
            return true;
        }
        const response = await fetch('/api/user/screener-reset', { method: 'POST' }).catch(() => null);
        const next = await response?.json().catch(() => null) as Count | null;
        if (next && (response?.ok || response?.status === 429)) setMember(next);
        return !!response?.ok;
    }, [signedIn]);

    const left = signedIn === null ? null
        : signedIn ? member && Math.max(0, member.limit - member.used)
        : guestUsed === null ? null : Math.max(0, RESET_LIMITS.guest - guestUsed);
    return { left, consume };
}
