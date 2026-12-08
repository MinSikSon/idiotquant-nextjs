import { EMPTY_BUILD, buildDigits, readBuildDigits, type Build } from "@/app/(screener)/screener/build";

export const mailingMarkets = [
    { id: "KR", label: "국내주식", flag: "🇰🇷" },
    { id: "US", label: "미국주식", flag: "🇺🇸" },
] as const;

export type MailingMarket = (typeof mailingMarkets)[number]["id"];

/** 온보딩의 옛 조건 선택에만 남아 있다. 메일 조건은 투자 빌드로 정한다. */
export const mailingCriteria = ["흑자 기업", "이익 대비 저렴한 주가", "자산 대비 저렴한 주가"];

/** 메일 조건은 "시장:빌드 숫자" 한 줄이다. 예: KR,US:21010110000 */
export const DEFAULT_MAILING_PREFERENCE = `KR,US:${buildDigits(EMPTY_BUILD)}`;

export function mailingPreference(markets: MailingMarket[], build: Build) {
    return `${[...markets].sort().join(",")}:${buildDigits(build)}`;
}

export function parseMailingPreference(value: unknown) {
    const match = typeof value === "string" ? /^(KR|US|KR,US):(\d+)$/.exec(value) : null;
    const build = match && readBuildDigits(match[2]);
    return build ? { markets: match[1].split(",") as MailingMarket[], build } : null;
}

export function readMailingPreference(value: unknown) {
    return parseMailingPreference(value) ? value as string : null;
}
