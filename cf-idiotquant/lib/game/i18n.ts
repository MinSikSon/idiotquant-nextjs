
import { createTranslator } from "next-intl";
import ko from "../../messages/ko.json" with { type: "json" };
import en from "../../messages/en.json" with { type: "json" };
import ja from "../../messages/ja.json" with { type: "json" };
import type { Locale } from "@/i18n/locales";

const dicts = { ko, en, ja } as const;
let current: Locale = "ko";

export function setGameLocale(locale: Locale): void { current = locale; }
export function gameLocale(): Locale { return current; }

type Namespace = "game" | "gameSituations" | "gameChapters" | "gameClients" | "gameScene";
export type GameT = ((key: string, values?: Record<string, string | number>) => string) & { raw: (key: string) => unknown };

const cache = new Map<string, GameT>();

export function gameT(ns: Namespace): GameT {
    const key = `${current}:${ns}`;
    let t = cache.get(key);
    if (!t) {
        t = createTranslator({ locale: current, messages: dicts[current], namespace: ns }) as unknown as GameT;
        cache.set(key, t);
    }
    return t;
}

export function st(key: string, values?: Record<string, string | number>): string {
    if (!values) return gameT("gameScene")(key);
    return gameT("gameScene")(key, Object.fromEntries(Object.entries(values).map(([k, v]) => [k, String(v)])));
}

export function localize<T extends { id: string }, K extends keyof T & string>(
    ns: Namespace, group: string, keys: readonly K[], rows: readonly (Omit<T, K> & { id: string })[],
): readonly T[] {
    for (const row of rows) {
        for (const key of keys) {
            Object.defineProperty(row, key, {
                get: () => gameT(ns).raw(`${group}${row.id}.${key}`),
                enumerable: true,
            });
        }
    }
    return rows as readonly T[];
}
