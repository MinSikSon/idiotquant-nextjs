// src/app/actions/service.ts
"use server"

import { auth } from "@/auth";
import { getTranslations } from "next-intl/server";

export async function useCoreService() {
    const session = await auth();
    const t = await getTranslations("errors");
    if (!session?.user?.id) throw new Error(t("signInRequired"));

    // Cloudflare 환경 변수 접근 (App Router 환경)
    const { env } = (process as any).env;
    const db = env.db;

    // 1. 현재 사용량 및 제한 확인
    const limitInfo = await db.prepare(
        "SELECT usageCount, maxLimit FROM usage_limits WHERE userId = ?"
    ).bind(session.user.id).first();

    if (limitInfo.usageCount >= limitInfo.maxLimit) {
        return { success: false, message: t("usageLimitExceeded") };
    }

    // 2. 사용량 1 증가
    await db.prepare(
        "UPDATE usage_limits SET usageCount = usageCount + 1 WHERE userId = ?"
    ).bind(session.user.id).run();

    return { success: true, data: "서비스 결과값..." }; // i18n-ignore: 호출부 없는 자리표시 값
}