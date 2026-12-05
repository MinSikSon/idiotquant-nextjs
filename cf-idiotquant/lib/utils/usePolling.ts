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
    const period = repeat ? interval : null;
    let timer: number | undefined;
    function cancelTimer() {
        if (timer === undefined) return;
        window.clearTimeout(timer);
        timer = undefined;
    }
    function scheduleNext() {
        if (period === null || controller.signal.aborted || document.hidden) return;
        timer = window.setTimeout(() => {
            timer = undefined;
            void run(controller.signal);
        }, period);
    }
    async function run(signal: AbortSignal) {
        if (inFlight === signal || signal.aborted || !load) return;
        if (period !== null) {
            if (document.hidden) return;
            cancelTimer();
        }
        inFlight = signal;
        try {
            await load(signal);
        } finally {
            if (inFlight === signal) inFlight = undefined;
            scheduleNext();
        }
    }
    function refresh() {
        if (interval === null) {
            // A new focus supersedes an outstanding focus-driven read.
            controller.abort();
            controller = new AbortController();
        }
        void run(controller.signal);
    }
    function onVisibility() {
        if (document.hidden) cancelTimer();
        else refresh();
    }
    if (event) {
        const initialSignal = controller.signal;
        queueMicrotask(() => { void run(initialSignal); });
    } else {
        scheduleNext();
    }
    const refreshOnVisibility = period !== null || (repeat && event === "visibilitychange");
    const refreshOnFocus = repeat && event === "focus";
    if (refreshOnVisibility) document.addEventListener("visibilitychange", onVisibility);
    if (refreshOnFocus) window.addEventListener("focus", refresh);
    return () => {
        controller.abort();
        cancelTimer();
        if (refreshOnVisibility) document.removeEventListener("visibilitychange", onVisibility);
        if (refreshOnFocus) window.removeEventListener("focus", refresh);
    };
}

/** Periodic reads run while visible. Timer-only polling waits for the first tick on mount. */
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
