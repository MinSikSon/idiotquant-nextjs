import { createTranslator } from "next-intl";
import { isLocale, type Locale } from "@/i18n/locales";
import { koTranslate, type Translate } from "@/lib/utils/libText";

// lib/features 의 오류·안내 문구(사전 features.*). React 밖이라 useTranslations 를 못 쓴다.
// 한국어 사전은 바로 읽고, 다른 언어 사전은 처음 필요할 때(대개 오류가 났을 때) 그 언어 것만 불러온다.
const ko = koTranslate("features");
const loaded = new Map<Locale, Translate>([["ko", ko]]);

/** 화면 언어. 루트 레이아웃이 <html lang> 에 적는다. 서버·테스트에서는 한국어다. */
export function screenLocale(): Locale {
    const lang = typeof document === "undefined" ? undefined : document.documentElement.lang;
    return isLocale(lang) ? lang : "ko";
}

async function translator(locale: Locale): Promise<Translate> {
    const cached = loaded.get(locale);
    if (cached) return cached;
    try {
        const messages = (locale === "en" ? await import("@/messages/en.json") : await import("@/messages/ja.json")).default;
        const t = createTranslator({ locale, messages, namespace: "features" }) as unknown as Translate;
        loaded.set(locale, t);
        return t;
    } catch {
        // 네트워크가 끊겨 사전 조각을 못 받으면 한국어로 보인다.
        return ko;
    }
}

/** 지금 화면 언어의 문구. */
export async function featureText(key: string, values?: Record<string, string | number | Date>): Promise<string> {
    return (await translator(screenLocale()))(key, values);
}

/** 동기로 읽어야 하는 자리(리듀서 등). 그 언어 사전을 이미 불러왔으면 그 언어로, 아니면 한국어로 읽는다. */
export function featureTextSync(key: string, values?: Record<string, string | number | Date>): string {
    return (loaded.get(screenLocale()) ?? ko)(key, values);
}
