'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { RESET_LIMITS, guestResetsUsed, kstDay } from '../resets';

/** 오늘 남은 초기화 횟수. left 가 null 이면 아직 모르거나 불러오지 못했다. consume 은 한 번을 쓰고 성공 여부를 돌려준다. */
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

/** 비로그인은 브라우저에, 회원은 서버(D1)에 센다. signedIn 이 null 이면 로그인 여부를 아직 모르는 때라 세지 않는다. */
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
