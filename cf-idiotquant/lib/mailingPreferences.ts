export const mailingMarkets = [
    { id: "KR", flag: "🇰🇷" },
    { id: "US", flag: "🇺🇸" },
] as const;

export const mailingCriteria = ["흑자 기업", "이익 대비 저렴한 주가", "자산 대비 저렴한 주가"];

export function shortScanDate(value: unknown) {
    return typeof value === "string" && /^\d{8}$/.test(value) ? `${value.slice(4, 6)}.${value.slice(6, 8)}` : null;
}
