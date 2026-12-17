
import { useSyncExternalStore } from "react";

export interface ApiLogEntry {
    id: number;
    at: number;
    method: string;
    url: string;
    status: number;
    ms: number;
    error?: string;
}

const LIMIT = 30;
const EMPTY: ApiLogEntry[] = [];
let entries: ApiLogEntry[] = EMPTY;
let nextId = 1;
const listeners = new Set<() => void>();

function emit() {
    for (const listener of listeners) listener();
}

export function recordApiCall(entry: Omit<ApiLogEntry, "id">): void {
    entries = [{ ...entry, id: nextId++ }, ...entries].slice(0, LIMIT);
    emit();
}

export function clearApiLog(): void {
    entries = EMPTY;
    emit();
}

export function readApiLog(): ApiLogEntry[] {
    return entries;
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
}

export function useApiLog(): ApiLogEntry[] {
    return useSyncExternalStore(subscribe, readApiLog, () => EMPTY);
}
