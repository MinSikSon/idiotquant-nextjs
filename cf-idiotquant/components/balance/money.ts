import { useLocale } from "next-intl";
import { formatKrw } from "@/i18n/money";
import type { Locale } from "@/i18n/locales";

export function wonText(value: number, locale: Locale) {
  const n = Number(value) || 0;
  return locale === "ko" ? `₩${Math.round(n).toLocaleString("ko-KR")}` : formatKrw(n, locale);
}

export function useWon() {
  const locale = useLocale() as Locale;
  return (value: number) => wonText(value, locale);
}

export function wonUnitText(value: number, locale: Locale) {
  return locale === "ko" ? `${value.toLocaleString()}원` : formatKrw(value, locale); // i18n-ignore
}

export function useWonUnit() {
  const locale = useLocale() as Locale;
  return (value: number) => wonUnitText(value, locale);
}
