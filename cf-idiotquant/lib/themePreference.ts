"use client";

import { useSyncExternalStore } from "react";

type Theme = "light" | "dark";
const listeners = new Set<() => void>();
let sessionTheme: Theme | undefined;

function readTheme(): Theme {
    if (sessionTheme) return sessionTheme;
    try { return localStorage.getItem("theme") === "light" ? "light" : "dark"; }
    catch { return "dark"; }
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
}

export function setTheme(theme: Theme) {
    sessionTheme = theme;
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.style.colorScheme = theme === "dark" ? "dark" : "only light";
    try { localStorage.setItem("theme", theme); } catch {  }
    for (const listener of listeners) listener();
}

export function useTheme(): Theme {
    return useSyncExternalStore(subscribe, readTheme, () => "dark");
}
