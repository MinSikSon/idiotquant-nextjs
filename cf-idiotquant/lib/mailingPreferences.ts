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

/** 후보 수 옆에 붙이는 스캔 기준일. YYYYMMDD 를 MM.DD 로 줄인다. */
export function shortScanDate(value: unknown) {
    return typeof value === "string" && /^\d{8}$/.test(value) ? `${value.slice(4, 6)}.${value.slice(6, 8)}` : null;
}

/** 로그인 전 /mailing 에서 빌드를 찍고 요금제를 고르면, 로그인 뒤 이 주소로 돌아와 가입한 메일로 바로 신청한다.
 *  유료를 고르면 신청을 먼저 마치고 next 로 결제를 이어 간다. */
export function mailingSignupPath(preference: string, next?: string) {
    const query = new URLSearchParams({ preference, subscribe: "1" });
    if (next) query.set("next", next);
    return `/mailing?${query}`;
}

/** 신청 뒤 이어 갈 주소. 주소창으로 들어오는 값이라 우리 결제·분석 화면만 받는다. */
export function readMailingNext(value: unknown) {
    return typeof value === "string" && /^\/(billing|analyze)(\?[\w=&-]*)?$/.test(value) ? value : null;
}
