import { createTranslator } from "next-intl";
import ko from "@/messages/ko.json" with { type: "json" };

/** React 밖 함수가 받는 번역 함수. 화면은 useTranslations(이름공간) 결과를 넘긴다. */
export type Translate = (key: string, values?: Record<string, string | number | Date>) => string;

/** 번역 함수를 받지 않은 호출부(기존 화면·서버)는 한국어 사전으로 그대로 쓴다. */
export function koTranslate(namespace: keyof typeof ko): Translate {
    return createTranslator({ locale: "ko", messages: ko, namespace }) as unknown as Translate;
}
