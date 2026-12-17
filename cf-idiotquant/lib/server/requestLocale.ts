import { createTranslator } from "next-intl";
import { defaultLocale, isLocale, localeCookie, type Locale } from "@/i18n/locales";
import ko from "../../messages/ko.json" with { type: "json" };
import en from "../../messages/en.json" with { type: "json" };
import ja from "../../messages/ja.json" with { type: "json" };

const messages = { ko, en, ja };

export function requestLocale(request: Pick<Request, "headers">): Locale {
    const saved = request.headers.get("cookie")?.split(/;\s*/).find(part => part.startsWith(`${localeCookie}=`))?.slice(localeCookie.length + 1);
    return isLocale(saved) ? saved : defaultLocale;
}

export const serverMessages = (locale: Locale) => messages[locale];

export function errorText(locale: Locale = defaultLocale) {
    return createTranslator({ locale, messages: messages[locale], namespace: "errors" });
}
