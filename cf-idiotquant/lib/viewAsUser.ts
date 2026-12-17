"use client";


import { useSyncExternalStore } from "react";

const KEY = "iq:viewAsUser";
const EVENT = "iq:viewAsUser";

export function readViewAsUser(): boolean {
    try {
        return window.localStorage.getItem(KEY) === "1";
    } catch {
        return false;
    }
}

export function setViewAsUser(on: boolean): void {
    try {
        if (on) window.localStorage.setItem(KEY, "1");
        else window.localStorage.removeItem(KEY);
    } catch {
    }
    window.dispatchEvent(new Event(EVENT));
}

function subscribe(listener: () => void) {
    window.addEventListener(EVENT, listener);
    window.addEventListener("storage", listener);
    return () => {
        window.removeEventListener(EVENT, listener);
        window.removeEventListener("storage", listener);
    };
}

export function useViewAsUser(): boolean {
    return useSyncExternalStore(subscribe, readViewAsUser, () => false);
}
