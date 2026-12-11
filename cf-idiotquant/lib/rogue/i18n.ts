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
import type { ReactNode } from "react";
import ko from "../../messages/ko.json" with { type: "json" };

type Values = Record<string, string | number | boolean | null | undefined>;
type Translate = ((key: string, values?: Record<string, string>) => string) & {
    rich: (key: string, values?: Record<string, string | ((chunks: ReactNode) => ReactNode)>) => ReactNode;
};
type RichValues = Record<string, string | number | boolean | null | undefined | ((chunks: ReactNode) => ReactNode)>;

const korean = createTranslator({ locale: "ko", messages: ko }) as unknown as Translate;

function make(locale: string, messages: object): Translate {
    return createTranslator({
        locale,
        messages: messages as typeof ko,
        // 사전에 빠진 키는 한국어로 — 키 이름이 화면에 새어 나가지 않게.
        onError: () => {},
        getMessageFallback: ({ key, namespace }) => korean(namespace ? `${namespace}.${key}` : key),
    }) as unknown as Translate;
}

let current: Translate = korean;
let currentLocale = "ko";
let currentMessages: object = ko;

/** 숫자도 글자로 넘긴다 — ICU 가 `1234` 를 `1,234` 로 바꾸면 한국어 문장이 원래와 달라진다. */
function stringify(values?: Values): Record<string, string> | undefined {
    if (!values) return undefined;
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(values)) out[k] = String(v);
    return out;
}

export function tr(key: string, values?: Values): string {
    return current(key, stringify(values));
}

/**
 * 강조 태그가 섞인 화면 문장(`<t0>배낭</t0>을 연다`). 태그 값은 그 조각을 그리는 함수다.
 * 글 값은 JSX 가 그리는 대로 바꾼다 — `false`·`null`·`undefined` 는 아무것도 안 그린다.
 */
export function trRich(key: string, values: RichValues = {}): ReactNode {
    const out: Record<string, string | ((chunks: ReactNode) => ReactNode)> = {};
    for (const [k, v] of Object.entries(values)) {
        out[k] = typeof v === "function" ? v : v === false || v === true || v == null ? "" : String(v);
    }
    return current.rich(key, out);
}

/** 지금 화면 언어 — `Intl` 에 넘기는 값. */
export function rogueLocale(): string {
    return currentLocale;
}

/** 저장·비교에 쓰는 한국어 원문을 꺼낸다(표의 getter 도 이 안에서는 한국어를 낸다). */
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

/** 한국어 원문 → 사전 키. 인자 없는 `rogue*` 문구만 담는다. */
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

/**
 * 한국어 원문 그대로 들고 다니는 글(메뉴 이름표, 네트워크 안내 따위)을 지금 언어로.
 *
 * 그 글이 비교 키이거나 다른 곳이 원문으로 찾는 자리라서 코드에는 한국어로 남는다. 화면에 낼 때
 * 사전에서 같은 원문을 찾아 바꾼다. 사전에 없는 글은 그대로 낸다.
 */
export function trText(text: string): string {
    if (currentLocale === "ko") return text;
    const key = koreanIndex().get(text);
    if (key) return tr(key);
    for (const [re, k, names] of patterns()) {
        const m = re.exec(text);
        if (m) return tr(k, Object.fromEntries(names.map((n, i) => [n, m[i + 1]])));
    }
    return text;
}

/**
 * 값이 끼는 원문(`방이 다 찼다(최대 {max}명)…`)을 되찾는 틀. 수가 많으면 기록 한 줄마다
 * 다 돌아야 하므로 `rogueUi.net` 아래의 네트워크 안내만 담는다.
 */
let netPatterns: [RegExp, string, string[]][] | null = null;
function patterns(): [RegExp, string, string[]][] {
    if (netPatterns) return netPatterns;
    netPatterns = [];
    for (const [k, v] of Object.entries(ko.rogueUi.net)) {
        if (!v.includes("{")) continue;
        const names: string[] = [];
        const source = v.replace(/''/g, "'").split(/\{(\w+)\}/).map((part, i) => {
            if (i % 2) { names.push(part); return "(.+?)"; }
            return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        }).join("");
        netPatterns.push([new RegExp(`^${source}$`), `rogueUi.net.${k}`, names]);
    }
    return netPatterns;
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
