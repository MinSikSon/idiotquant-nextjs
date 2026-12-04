"use client";

import { useSyncExternalStore } from "react";

function createClock(interval: number) {
    const listeners = new Set<() => void>();
    let timer: ReturnType<typeof setInterval> | undefined;
    let now = 0;
    return {
        subscribe(listener: () => void) {
            if (!timer) {
                now = Date.now();
                timer = setInterval(() => {
                    now = Date.now();
                    for (const notify of listeners) notify();
                }, interval);
            }
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
                if (listeners.size) return;
                clearInterval(timer);
                timer = undefined;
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
