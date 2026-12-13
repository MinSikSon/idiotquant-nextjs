import { earlyAccessStartPath } from "@/lib/researchAccess";
import { EMPTY_BUILD, buildDigits, buildSetting, readBuildSetting, type AppliedLevels, type Build } from "@/app/(screener)/screener/build";

export const mailingMarkets = [
    { id: "KR", flag: "🇰🇷" },
    { id: "US", flag: "🇺🇸" },
] as const;

export type MailingMarket = (typeof mailingMarkets)[number]["id"];

/** 온보딩의 옛 조건 선택에만 남아 있다. 메일 조건은 투자 빌드로 정한다. */
export const mailingCriteria = ["흑자 기업", "이익 대비 저렴한 주가", "자산 대비 저렴한 주가"]; // i18n-ignore: 온보딩 옛 조건 선택이 쓰는 값(온보딩은 다른 작업자 담당)

/** 메일 조건은 "시장:빌드 숫자" 한 줄이다. 예: KR,US:21010110000
 *  낮추거나 꺼 둔 스킬이 있으면 빌드 숫자 뒤에 점과 적용 레벨 꼬리가 붙는다(buildSetting). */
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

/** 후보 수 옆에 붙이는 스캔 기준일. YYYYMMDD 를 MM.DD 로 줄인다. */
export function shortScanDate(value: unknown) {
    return typeof value === "string" && /^\d{8}$/.test(value) ? `${value.slice(4, 6)}.${value.slice(6, 8)}` : null;
}

/** 스캔은 시장마다 15일 주기로 돌고, 결과 날짜는 수집이 끝나는 날이라 정상이어도 17일까지 묵는다.
 *  이보다 오래되면 스캔이 멈춘 것이므로 날짜 대신 며칠 지났는지를 보인다. */
export const STALE_SCAN_DAYS = 17;

/** YYYYMMDD 스캔 날짜가 오늘(KST)보다 며칠 전인지. 날짜가 아니면 null. */
export function scanAgeDays(value: unknown, now = Date.now()) {
    if (typeof value !== "string" || !/^\d{8}$/.test(value)) return null;
    const scan = Date.UTC(Number(value.slice(0, 4)), Number(value.slice(4, 6)) - 1, Number(value.slice(6, 8)));
    const today = Math.floor((now + 9 * 3600_000) / 86400_000) * 86400_000;
    return Math.round((today - scan) / 86400_000);
}

/** 로그인 전 /mailing 에서 빌드를 찍고 요금제를 고르면, 로그인 뒤 이 주소로 돌아와 가입한 메일로 바로 신청한다.
 *  유료를 고르면 신청을 먼저 마치고 next 로 결제를 이어 간다. */
export function mailingSignupPath(preference: string, next?: string) {
    const query = new URLSearchParams({ preference, subscribe: "1" });
    if (next) query.set("next", next);
    return `/mailing?${query}`;
}

/** 신청 뒤 이어 갈 주소. 주소창으로 들어오는 값이라 우리 결제·분석 화면과 얼리액세스 시작만 받는다. */
export function readMailingNext(value: unknown) {
    if (value === earlyAccessStartPath()) return value;
    return typeof value === "string" && /^\/(billing|analyze)(\?[\w=&-]*)?$/.test(value) ? value : null;
}
