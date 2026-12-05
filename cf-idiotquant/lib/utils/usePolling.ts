"use client";

import { useCallback, useSyncExternalStore } from "react";

const noSnapshot = () => undefined;

type PollingScope = {
    load: ((signal: AbortSignal) => void | Promise<void>) | null;
    interval: number | null;
    event: "visibilitychange" | "focus" | null;
    repeat: boolean;
    revision: number | string;
};

function subscribeToPolling({ load, interval, event, repeat }: PollingScope) {
    if (!load) return () => {};
    let controller = new AbortController();
    let inFlight: AbortSignal | undefined;
    async function run(signal: AbortSignal) {
        if (inFlight === signal || signal.aborted || !load) return;
        inFlight = signal;
        try {
            await load(signal);
        } finally {
            if (inFlight === signal) inFlight = undefined;
        }
    }
    function refresh() {
        if (event === "visibilitychange" && document.hidden) return;
        if (interval === null) {
            // A new focus supersedes an outstanding focus-driven read.
            controller.abort();
            controller = new AbortController();
        }
        void run(controller.signal);
    }
    if (event) {
        const initialSignal = controller.signal;
        queueMicrotask(() => { void run(initialSignal); });
    }
    const target = event === "focus" ? window : document;
    const timer = repeat && interval !== null ? window.setInterval(refresh, interval) : undefined;
    if (repeat && event) target.addEventListener(event, refresh);
    return () => {
        controller.abort();
        if (timer !== undefined) window.clearInterval(timer);
        if (event) target.removeEventListener(event, refresh);
    };
}

/** Refresh on the configured timer and browser event. Timer-only polling waits for the first tick. */
export function usePolling(
    load: PollingScope["load"],
    interval: PollingScope["interval"],
    event: PollingScope["event"],
    repeat = true,
    revision: PollingScope["revision"] = 0,
) {
    const subscribe = useCallback(() => subscribeToPolling({ load, interval, event, repeat, revision }), [load, interval, event, repeat, revision]);
    useSyncExternalStore(subscribe, noSnapshot, noSnapshot);
}
