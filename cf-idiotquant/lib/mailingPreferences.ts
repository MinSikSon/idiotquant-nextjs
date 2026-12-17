import { earlyAccessStartPath } from "@/lib/researchAccess";
import { EMPTY_BUILD, buildDigits, buildSetting, readBuildSetting, type AppliedLevels, type Build } from "@/app/(screener)/screener/build";

export const mailingMarkets = [
    { id: "KR", flag: "🇰🇷" },
    { id: "US", flag: "🇺🇸" },
] as const;

export type MailingMarket = (typeof mailingMarkets)[number]["id"];

export const mailingCriteria = ["흑자 기업", "이익 대비 저렴한 주가", "자산 대비 저렴한 주가"]; // i18n-ignore: 온보딩 옛 조건 선택이 쓰는 값(온보딩은 다른 작업자 담당)

export const DEFAULT_MAILING_PREFERENCE = `KR,US:${buildDigits(EMPTY_BUILD)}`;

export function mailingPreference(markets: MailingMarket[], build: Build, applied: AppliedLevels = {}) {
    return `${[...markets].sort().join(",")}:${buildSetting(build, applied)}`;
}

export function parseMailingPreference(value: unknown) {
    const match = typeof value === "string" ? /^(KR|US|KR,US):([\d.]+)$/.exec(value) : null;
    const setting = match && readBuildSetting(match[2]);
    return setting ? { markets: match[1].split(",") as MailingMarket[], ...setting } : null;
}

export function readMailingPreference(value: unknown) {
    return parseMailingPreference(value) ? value as string : null;
}

export function shortScanDate(value: unknown) {
    return typeof value === "string" && /^\d{8}$/.test(value) ? `${value.slice(4, 6)}.${value.slice(6, 8)}` : null;
}

export const STALE_SCAN_DAYS = 17;

export function scanAgeDays(value: unknown, now = Date.now()) {
    if (typeof value !== "string" || !/^\d{8}$/.test(value)) return null;
    const scan = Date.UTC(Number(value.slice(0, 4)), Number(value.slice(4, 6)) - 1, Number(value.slice(6, 8)));
    const today = Math.floor((now + 9 * 3600_000) / 86400_000) * 86400_000;
    return Math.round((today - scan) / 86400_000);
}

export function mailingSignupPath(preference: string, next?: string) {
    const query = new URLSearchParams({ preference, subscribe: "1" });
    if (next) query.set("next", next);
    return `/mailing?${query}`;
}

export function readMailingNext(value: unknown) {
    if (value === earlyAccessStartPath()) return value;
    return typeof value === "string" && /^\/(billing|analyze)(\?[\w=&-]*)?$/.test(value) ? value : null;
}
