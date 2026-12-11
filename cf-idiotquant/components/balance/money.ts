import { useLocale } from "next-intl";
import { formatKrw } from "@/i18n/money";
import type { Locale } from "@/i18n/locales";

// 잔고·매매 패널들이 각자 두던 `₩1,234` 표기. 한국어는 그대로, 영어·일본어는 그 언어 관습으로 쓴다.
export function wonText(value: number, locale: Locale) {
  const n = Number(value) || 0;
  return locale === "ko" ? `₩${Math.round(n).toLocaleString("ko-KR")}` : formatKrw(n, locale);
}

export function useWon() {
  const locale = useLocale() as Locale;
  return (value: number) => wonText(value, locale);
}

// 한국어는 `1,234원` 꼴 그대로, 영어·일본어는 그 언어 관습으로 쓴다.
export function wonUnitText(value: number, locale: Locale) {
  return locale === "ko" ? `${value.toLocaleString()}원` : formatKrw(value, locale); // i18n-ignore
}

export function useWonUnit() {
  const locale = useLocale() as Locale;
  return (value: number) => wonUnitText(value, locale);
}
