import { loadNewsletterHistory } from "@/lib/server/newsletterHistory";
import { parseStockKey } from "@/lib/utils/newsletterValuation";
import { auth } from "@/auth";
import { newsletterMarketBase } from "@/lib/server/newsletterMarket";
import { createBackendHeaders } from "@/lib/server/proxyIdentity";

export const runtime = "edge";
const headers = { "Cache-Control": "private, no-store" };

function failure(error: string, status: number, code?: string) {
    return Response.json({ success: false, error, code }, { status, headers });
}

export async function GET(request: Request) {
    const stock = parseStockKey(new URL(request.url).searchParams.get("stock"));
    if (!stock) return failure("종목을 확인해 주세요.", 400);
    const user = (await auth())?.user;
    if (!user?.id) return failure("로그인이 필요합니다.", 401, "SIGN_IN_REQUIRED");

    const billingBase = process.env.BILLING_WORKER_URL?.replace(/\/$/, "");
    const marketBase = newsletterMarketBase();
    const secret = process.env.BILLING_INTERNAL_JWT_SECRET;
    if (!billingBase || !marketBase || !secret) {
        return failure("이용권과 과거 비교 서버 연결을 확인 중입니다.", 503);
    }

    try {
        const identity = await createBackendHeaders(new Headers(), { id: user.id }, secret, true);
        // Pages rejects redirect: "error". A manual redirect fails the response.ok check below.
        const billingResponse = await fetch(`${billingBase}/billing`, {
            headers: identity, cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(8000),
        });
        if (!billingResponse.ok) return failure("이용권 정보를 불러오지 못했습니다.", 502);
        const billing = await billingResponse.json();
        if (billing.success !== true) return failure("이용권 정보를 불러오지 못했습니다.", 502);
        const access = billing.data?.alerts;
        if (access?.status !== "active" || !(Date.parse(access.expiresAt) > Date.now())) {
            return failure("과거 비교에는 활성 이용권이 필요합니다.", 403, "PASS_REQUIRED");
        }

        const marketSecret = process.env.INTERNAL_JWT_SECRET;
        const historyIdentity = marketSecret ? await createBackendHeaders(new Headers(), { id: user.id }, marketSecret, true, true) : undefined;
        const { data, partial } = await loadNewsletterHistory(stock, marketBase, historyIdentity);
        if (!data.length && partial) {
            return failure("과거 비교 기록을 불러오지 못했습니다.", 502);
        }
        return Response.json({
            success: true,
            data,
            partial,
        }, { headers });
    } catch {
        return failure("과거 비교를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.", 502);
    }
}
