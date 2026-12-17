import { formatKrw } from "@/i18n/money";
import type { Locale } from "@/i18n/locales";
import { billingDate, formatBillingAmount } from "@/lib/utils/billingFormat";
import type { ResearchPath } from "@/lib/researchAccess";

const tags = { ko: "ko-KR", en: "en-US", ja: "ja-JP" } as const;

export const billingDateFor = (locale: Locale) =>
    locale === "ko" ? billingDate : new Intl.DateTimeFormat(tags[locale], { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Seoul" });

export const dayDateFor = (locale: Locale) =>
    new Intl.DateTimeFormat(tags[locale], { dateStyle: "medium", timeZone: "Asia/Seoul" });

export function amountFor(locale: Locale, money: { amount: number; currency: string }) {
    if (locale === "ko") return formatBillingAmount(money);
    const formatter = new Intl.NumberFormat(tags[locale], { style: "currency", currency: money.currency });
    const digits = ["isk", "ugx"].includes(money.currency) ? 2 : formatter.resolvedOptions().maximumFractionDigits ?? 2;
    return formatter.format(money.amount / 10 ** digits);
}

export const wonFor = (locale: Locale, amount: number) =>
    locale === "ko" ? `${amount.toLocaleString("ko-KR")}원` : formatKrw(amount, locale); // i18n-ignore 한국어 표기

export const researchKey = (path: ResearchPath) => path.slice(1) as "search" | "screener" | "analyze" | "compare" | "backtest";
