import { formatKrw } from "@/i18n/money";
import type { Locale } from "@/i18n/locales";
import { categoryLabel, presetsOf, type LedgerKind, type StoredCategory } from "@/lib/features/ledger/categories";

/** 원화 금액. 한국어는 기존 표기 그대로, 영어·일본어는 formatKrw. */
export const wonIn = (n: number, locale: Locale) =>
    locale === "ko" ? `${n.toLocaleString("ko-KR")}원` : formatKrw(n, locale); // i18n-ignore 한국어 표기

const compactNumber = (n: number, locale: Exclude<Locale, "ko">) =>
    new Intl.NumberFormat(locale === "en" ? "en-US" : "ja-JP", { notation: "compact", maximumFractionDigits: 1 }).format(n);

/** 달력 칸용. 한국어는 만·천으로 접는다. */
export function compactCell(n: number, locale: Locale) {
    if (locale !== "ko") return compactNumber(n, locale);
    if (n >= 10000) {
        const man = n / 10000;
        // 100만이 넘어가면 소수점이 오히려 읽기를 방해한다
        return `${man >= 100 ? Math.round(man) : Math.round(man * 10) / 10}만`; // i18n-ignore 한국어 표기
    }
    if (n >= 1000) return `${Math.round(n / 1000)}천`; // i18n-ignore 한국어 표기
    return String(n);
}

/** 축과 막대 라벨용. 한국어는 만·억까지 접는다. */
export function compactAxis(n: number, locale: Locale) {
    const abs = Math.abs(n);
    const sign = n < 0 ? "−" : "";
    if (locale !== "ko") return `${sign}${compactNumber(abs, locale)}`;
    if (abs >= 100_000_000) {
        const eok = abs / 100_000_000;
        return `${sign}${eok >= 100 ? Math.round(eok) : Math.round(eok * 10) / 10}억`; // i18n-ignore 한국어 표기
    }
    if (abs >= 10_000) {
        const man = abs / 10_000;
        return `${sign}${man >= 100 ? Math.round(man) : Math.round(man * 10) / 10}만`; // i18n-ignore 한국어 표기
    }
    return `${sign}${abs.toLocaleString("ko-KR")}`;
}

type Translate = (key: string, values?: Record<string, string | number>) => string;

const intlLocale = (locale: Locale) => (locale === "ko" ? "ko-KR" : locale === "en" ? "en-US" : "ja-JP");

/** 'YYYY-MM' 의 월 자리표시자. monthName 은 사전의 월 이름(3월 · Mar · 3月). */
export function monthParams(t: Translate, month: string) {
    return { monthName: t(`monthName.${Number(month.slice(5, 7))}`), year: Number(month.slice(0, 4)), yy: month.slice(2, 4) };
}

/** 일요일부터 시작하는 요일 약자. 한국어는 일월화수목금토. */
export function weekdays(locale: Locale): string[] {
    const f = new Intl.DateTimeFormat(intlLocale(locale), { weekday: "short", timeZone: "UTC" });
    return Array.from({ length: 7 }, (_, i) => f.format(new Date(Date.UTC(2023, 0, 1 + i))));
}

/** 프리셋 항목의 이름은 사전에서, 사용자가 만든 항목은 그대로. */
export function localizedCategoryLabel(t: Translate, kind: LedgerKind, key: string, custom: StoredCategory[]) {
    if (presetsOf(kind).some((c) => c.key === key)) return t(`cat.${kind}.${key}`);
    if (kind === "expense" && key === "invest") return t("cat.expense.invest");
    if (key.startsWith("cat:") && !custom.some((c) => `cat:${c.id}` === key)) return t("cat.deleted");
    return categoryLabel(kind, key, custom);
}
