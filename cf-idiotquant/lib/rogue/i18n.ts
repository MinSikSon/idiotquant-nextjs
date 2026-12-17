/**
 * 게임 문구의 언어.
 *
 * 엔진(`game.ts` 의 `say` 따위)과 표(`items.ts` 의 이름 따위)는 React 밖에서 문장을 만든다.
 * 그래서 번역 함수를 인자로 넘기지 않고 **모듈 하나가 지금 언어를 든다** — 화면(`Rogue.tsx`)이
 * 그릴 때마다 `setRogueLocale()` 로 맞춘다. 맞추기 전(서버·테스트)에는 한국어다.
 *
 * 기록(`state.messages`)은 **만들어진 순간의 언어로** 저장된다. 옛 저장의 한글 기록은 그대로
 * 보이고, 언어를 바꾼 뒤의 기록부터 새 언어로 쌓인다. 기록을 키+인자로 들지 않는 까닭은
 * 기록이 저장 파일·협동 판 동기화·테스트에서 글자열로 읽히기 때문이다.
 *
 * 표의 이름은 getter 라 읽는 순간의 언어로 나온다. 저장하거나 비교하는 이름(시체의 종명 따위)은
 * `inKorean` 으로 한국어 원문을 꺼내 쓴다 — 언어마다 다른 값이 저장되면 옛 판과 어긋난다.
 */
import { createTranslator } from "next-intl";
import ko from "../../messages/ko.json" with { type: "json" };

type Values = Record<string, string | number | boolean | null | undefined>;
type Translate = (key: string, values?: Record<string, string>) => string;

const korean = createTranslator({ locale: "ko", messages: ko }) as unknown as Translate;

function make(locale: string, messages: object): Translate {
    return createTranslator({
        locale,
        messages: messages as typeof ko,
        onError: () => {},
        getMessageFallback: ({ key, namespace }) => korean(namespace ? `${namespace}.${key}` : key),
    }) as unknown as Translate;
}

let current: Translate = korean;
let currentLocale = "ko";
let currentMessages: object = ko;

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
    for (const [ns, v] of Object.entries(ko)) if (ns.startsWith("rogue")) visit(v, ns);
    return byKorean;
}

export function trText(text: string): string {
    if (currentLocale === "ko") return text;
    const key = koreanIndex().get(text);
    return key ? tr(key) : text;
}

/**
 * 시체의 종명을 지금 언어로.
 *
 * 시체에는 종명이 **한국어 원문으로** 저장된다(`inKorean`) — 언어마다 다른 이름이 저장되면
 * 「트롤 시체인가」 같은 비교가 옛 판과 어긋난다. 화면에 낼 때만 여기서 바꾼다. 몬스터 표를
 * 부르지 않고 사전으로 찾는 까닭은 `items.ts` 가 이걸 쓰기 때문이다(`monsters` → `shop` →
 * `items` 로 돌아오는 고리가 생긴다).
 */
export function corpseName(name: string): string {
    if (name === ko.rogueMonsters.human) return tr("rogueMonsters.human");
    const ch = Object.entries(ko.rogueMonsters.MONSTERS).find(([, def]) => def.name === name)?.[0];
    return ch ? tr(`rogueMonsters.MONSTERS.${ch}.name`) : name;
}
