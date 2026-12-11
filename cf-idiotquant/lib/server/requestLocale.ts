import { createTranslator } from "next-intl";
import { defaultLocale, isLocale, localeCookie, type Locale } from "@/i18n/locales";
import ko from "../../messages/ko.json" with { type: "json" };
import en from "../../messages/en.json" with { type: "json" };
import ja from "../../messages/ja.json" with { type: "json" };

const messages = { ko, en, ja };

/** 요청 쿠키에서 화면 언어를 읽는다. next/headers 를 거치지 않아 라우트를 직접 부르는 테스트에서도 같게 동작한다. */
export function requestLocale(request: Pick<Request, "headers">): Locale {
    const saved = request.headers.get("cookie")?.split(/;\s*/).find(part => part.startsWith(`${localeCookie}=`))?.slice(localeCookie.length + 1);
    return isLocale(saved) ? saved : defaultLocale;
}

export const serverMessages = (locale: Locale) => messages[locale];

/** API 가 사용자에게 돌려주는 오류 문장. */
export function errorText(locale: Locale = defaultLocale) {
    return createTranslator({ locale, messages: messages[locale], namespace: "errors" });
}
