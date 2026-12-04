"use client";

import { useState, useSyncExternalStore } from "react";

type Loader<T> = (signal: AbortSignal) => Promise<T>;

type Result<T> = { data: T; error?: never } | { data?: never; error: unknown };

const pending = () => undefined;

function createQuery<T>(load: Loader<T> | null) {
    const listeners = new Set<() => void>();
    let result: Result<T> | undefined;
    let inFlight: AbortController | undefined;

    function publish(next?: Result<T>) {
        result = next;
        for (const listener of listeners) listener();
    }

    function run() {
        if (!load || inFlight || !listeners.size) return;
        const request = new AbortController();
        inFlight = request;
        const finish = (next: Result<T>) => {
            if (inFlight !== request) return;
            inFlight = undefined;
            publish(next);
        };
        void Promise.resolve().then(() => load(request.signal)).then(
            data => finish({ data }),
            error => finish({ error }),
        );
    }

    return {
        subscribe(listener: () => void) {
            listeners.add(listener);
            if (!result) run();
            return () => {
                listeners.delete(listener);
                queueMicrotask(() => {
                    if (listeners.size || !inFlight) return;
                    const request = inFlight;
                    inFlight = undefined;
                    request.abort();
                });
            };
        },
        getSnapshot: () => result,
        retry() {
            if (!load || inFlight || !listeners.size) return;
            publish();
            run();
        },
    };
}

/**
 * A read scoped to a stable loader. Subscription starts the request after
 * commit, and repeated subscriptions reuse the pending response. A different
 * loader or revision gets a fresh snapshot, so a late response cannot overwrite it.
 */
export function useClientQuery<T>(load: Loader<T> | null, revision: number | string = 0) {
    const [entry, setEntry] = useState(() => ({ load, revision, query: createQuery(load) }));
    const current = entry.load === load && entry.revision === revision
        ? entry : { load, revision, query: createQuery(load) };
    if (current !== entry) setEntry(current);
    const { query } = current;
    const result = useSyncExternalStore(query.subscribe, query.getSnapshot, pending);
    return { result, retry: query.retry };
}
