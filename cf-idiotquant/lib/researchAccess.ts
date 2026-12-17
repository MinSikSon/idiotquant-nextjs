export const RESEARCH_FEATURES = { // i18n-ignore: 결제 화면이 아직 쓰는 한국어 원문. 종목 리서치 안내 화면은 common.paywall.features 사전을 쓴다
    "/search": { title: "종목 검색", description: "국내외 종목을 종목명이나 티커로 찾을 수 있습니다." }, // i18n-ignore
    "/screener": { title: "투자 빌드", description: "기본 전략을 고르고 포인트로 빌드 조건을 조정해 국내외 종목을 찾을 수 있습니다." }, // i18n-ignore
    "/screener/legacy": { title: "종목 발굴", description: "재무 조건과 투자 전략으로 국내외 종목을 찾을 수 있습니다." }, // i18n-ignore
    "/analyze": { title: "종목 분석", description: "국내외 종목을 종목명이나 티커로 찾아 재무제표, 적정가치, 위험 지표를 확인할 수 있습니다." }, // i18n-ignore
    "/compare": { title: "종목 비교", description: "여러 종목의 재무지표와 날짜별 주가 변화를 함께 볼 수 있습니다." }, // i18n-ignore
    "/backtest": { title: "백테스트", description: "과거 종목 발굴 데이터로 투자 전략과 포트폴리오의 성과를 확인할 수 있습니다." }, // i18n-ignore
} as const;

export type ResearchPath = keyof typeof RESEARCH_FEATURES;
export type ResearchAccess = "signed-out" | "early-access-required" | "subscription-required" | "granted" | "unavailable";

export function isResearchPath(path: string): path is ResearchPath {
    return Object.hasOwn(RESEARCH_FEATURES, path);
}

export function parseResearchDestination(value: unknown): { path: ResearchPath; href: string } | undefined {
    if (typeof value !== "string" || value.length > 4096) return;
    const path = value.split("?")[0];
    if (!isResearchPath(path) || value.includes("#")) return;
    return { path, href: value };
}

function record(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null ? value as Record<string, unknown> : undefined;
}

function activePass(data: Record<string, unknown> | undefined, now: number) {
    const pass = record(data?.alerts);
    if (pass?.status === "active" && typeof pass.expiresAt === "string" && Date.parse(pass.expiresAt) > now) return pass;
}

export function hasPaidResearchAccess(payload: unknown, sandbox: boolean, now = Date.now()): boolean {
    const response = record(payload);
    if (response?.success !== true) return false;
    const data = record(response.data);
    const paddle = record(data?.paddle);
    const provider = activePass(data, now)?.provider;

    if (provider === "payapp") return !sandbox;
    return provider === "paddle" && paddle?.sandbox === sandbox && paddle.subscriptionStatus === "active";
}

export function researchPassExpiresAt(payload: unknown, sandbox: boolean, now = Date.now()): string | null {
    if (!hasPaidResearchAccess(payload, sandbox, now)) return null;
    const pass = activePass(record(record(payload)?.data), now);
    return pass?.provider === "payapp" ? pass.expiresAt as string : null;
}

const DAY = 24 * 60 * 60 * 1000;

export function passDaysLeft(expiresAt: string, now = Date.now()) {
    return Math.max(0, Math.ceil((Date.parse(expiresAt) - now) / DAY));
}

export const EARLY_ACCESS = process.env.NEXT_PUBLIC_EARLY_ACCESS === "true";

export function earlyAccessDecision(since: number | null): ResearchAccess {
    return since == null ? "early-access-required" : "granted";
}

export function earlyAccessStartPath(destination = "/analyze") {
    return `/api/user/early-access/start?${new URLSearchParams({ next: destination })}`;
}

export function readEarlyAccessNext(value: unknown) {
    return parseResearchDestination(value)?.href ?? "/analyze";
}
