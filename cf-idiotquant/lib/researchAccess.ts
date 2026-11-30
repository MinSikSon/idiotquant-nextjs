export const RESEARCH_FEATURES = {
    "/search": { title: "종목 검색", description: "국내외 종목을 종목명이나 티커로 찾을 수 있습니다." },
    "/screener": { title: "종목 발굴", description: "재무 조건과 투자 전략으로 국내외 종목을 찾을 수 있습니다." },
    "/analyze": { title: "종목 분석", description: "종목별 재무제표, 적정가치, 위험 지표를 확인할 수 있습니다." },
    "/compare": { title: "종목 비교", description: "여러 종목의 재무지표와 날짜별 주가 변화를 함께 볼 수 있습니다." },
    "/backtest": { title: "백테스트", description: "과거 종목 발굴 데이터로 투자 전략과 포트폴리오의 성과를 확인할 수 있습니다." },
} as const;

export type ResearchPath = keyof typeof RESEARCH_FEATURES;
export type ResearchAccess = "signed-out" | "subscription-required" | "granted" | "unavailable";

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

    return activePass(data, now)?.provider === "paddle" &&
        paddle?.sandbox === sandbox && paddle.subscriptionStatus === "active";
}

export function hasValuationHistoryAccess(payload: unknown, sandbox: boolean, now = Date.now()): boolean {
    if (sandbox) return hasPaidResearchAccess(payload, true, now);
    const response = record(payload);
    return response?.success === true && !!activePass(record(response.data), now);
}
