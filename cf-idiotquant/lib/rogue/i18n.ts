import { createTranslator } from "next-intl";
import ko from "../../messages/ko.json" with { type: "json" };

const koRogue = {
    rogueMonsters: ko.rogueMonsters,
    rogueRelics: ko.rogueRelics,
    rogueChampions: ko.rogueChampions,
    rogueDungeon: ko.rogueDungeon,
    rogueShop: ko.rogueShop,
    rogueHero: ko.rogueHero,
    rogueOrigins: ko.rogueOrigins,
    rogueItems: ko.rogueItems,
    rogueCodex: ko.rogueCodex,
};

type Values = Record<string, string | number | boolean | null | undefined>;
type Translate = (key: string, values?: Record<string, string>) => string;

const korean = createTranslator({ locale: "ko", messages: koRogue }) as unknown as Translate;

function make(locale: string, messages: object): Translate {
    return createTranslator({
        locale,
        messages: messages as typeof koRogue,
        onError: () => {},
        getMessageFallback: ({ key, namespace }) => korean(namespace ? `${namespace}.${key}` : key),
    }) as unknown as Translate;
}

let current: Translate = korean;
let currentLocale = "ko";
let currentMessages: object = koRogue;

function stringify(values?: Values): Record<string, string> | undefined {
    if (!values) return undefined;
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(values)) out[k] = String(v);
    return out;
}

export function tr(key: string, values?: Values): string {
    return current(key, stringify(values));
}

export function rogueLocale(): string {
    return currentLocale;
}

export function inKorean<T>(read: () => T): T {
    const saved = current;
    current = korean;
    try {
        return read();
    } finally {
        current = saved;
    }
}

export function setRogueLocale(locale: string, messages: object): void {
    if (locale === currentLocale && messages === currentMessages) return;
    currentLocale = locale;
    currentMessages = messages;
    current = locale === "ko" ? korean : make(locale, messages);
}

let byKorean: Map<string, string> | null = null;
function koreanIndex(): Map<string, string> {
    if (byKorean) return byKorean;
    byKorean = new Map();
    const visit = (node: unknown, path: string) => {
        if (typeof node === "string") {
            if (!node.includes("{") && !byKorean!.has(node.replace(/''/g, "'"))) byKorean!.set(node.replace(/''/g, "'"), path);
            return;
        }
        if (node && typeof node === "object") for (const [k, v] of Object.entries(node)) visit(v, path ? `${path}.${k}` : k);
    };
    visit(koRogue, "");
    return byKorean;
}

export function trText(text: string): string {
    if (currentLocale === "ko") return text;
    const key = koreanIndex().get(text);
    return key ? tr(key) : text;
}

export function corpseName(name: string): string {
    if (name === ko.rogueMonsters.human) return tr("rogueMonsters.human");
    const ch = Object.entries(ko.rogueMonsters.MONSTERS).find(([, def]) => def.name === name)?.[0];
    return ch ? tr(`rogueMonsters.MONSTERS.${ch}.name`) : name;
}
