export const mailingMarkets = [
    { id: "KR", label: "국내주식", flag: "🇰🇷" },
    { id: "US", label: "미국주식", flag: "🇺🇸" },
] as const;

export const mailingCriteria = ["흑자 기업", "이익 대비 저렴한 주가", "자산 대비 저렴한 주가", "활발한 거래"];

export function readMailingPreference(value: unknown) {
    return typeof value === "string" && /^(KR|US|KR,US):[01]{4}$/.test(value) ? value : null;
}
