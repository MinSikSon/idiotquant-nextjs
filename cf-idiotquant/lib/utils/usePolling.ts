"use client";

import { useEffect } from "react";

/** Refresh on the configured timer and browser event. Timer-only polling waits for the first tick. */
export function usePolling(
    load: ((signal: AbortSignal) => void | Promise<void>) | null,
    interval: number | null,
    event: "visibilitychange" | "focus" | null,
    repeat = true,
    revision: number | string = 0,
) {
    useEffect(() => {
        if (!load) return;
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
        if (event) void run(controller.signal);
        const target = event === "focus" ? window : document;
        const timer = repeat && interval !== null ? window.setInterval(refresh, interval) : undefined;
        if (repeat && event) target.addEventListener(event, refresh);
        return () => {
            controller.abort();
            if (timer !== undefined) window.clearInterval(timer);
            if (event) target.removeEventListener(event, refresh);
        };
    }, [load, interval, event, repeat, revision]);
}
