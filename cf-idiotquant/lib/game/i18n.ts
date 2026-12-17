// 트레이딩 게임의 언어.
//
// Phaser 씬과 core 의 순수 함수는 React 밖이라 useTranslations 를 못 쓴다. 판은 한 페이지에
// 하나뿐이므로 언어를 모듈에 하나 두고, 게임을 켤 때(`config.ts` 의 preBoot) 정한다.
// 정하지 않으면 한국어다 — 테스트와 기존 화면이 그대로 돈다.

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
