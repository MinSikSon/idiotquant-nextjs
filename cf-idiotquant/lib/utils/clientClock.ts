"use client";

import { useSyncExternalStore } from "react";

function createClock(interval: number) {
    const listeners = new Set<() => void>();
    let timer: number | undefined;
    let now = 0;
    function cancelTick() {
        window.clearTimeout(timer);
        timer = undefined;
    }
    function scheduleTick() {
        if (!document.hidden) timer = window.setTimeout(tick, interval);
    }
    function tick() {
        cancelTick();
        if (document.hidden) return;
        now = Date.now();
        scheduleTick();
        for (const notify of listeners) notify();
    }
    return {
        subscribe(listener: () => void) {
            if (listeners.size === 0) {
                now = Date.now();
                document.addEventListener("visibilitychange", tick);
                scheduleTick();
            }
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
                if (listeners.size) return;
                document.removeEventListener("visibilitychange", tick);
                cancelTick();
                now = 0;
            };
        },
        getSnapshot: () => now,
    };
}

const second = createClock(1000);
const halfMinute = createClock(30000);
const getServerTime = () => 0;

export function useClientClock(interval: 1000 | 30000) {
    const clock = interval === 1000 ? second : halfMinute;
    return useSyncExternalStore(clock.subscribe, clock.getSnapshot, getServerTime);
}
