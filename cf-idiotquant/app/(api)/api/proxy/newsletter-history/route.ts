import { loadNewsletterHistory } from "@/lib/server/newsletterHistory";
import { parseStockKey } from "@/lib/utils/newsletterValuation";
import { auth } from "@/auth";
import { requireResearchAccess } from "@/lib/server/researchAccess";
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
    const userId = (await auth())?.user?.id;
    const denied = await requireResearchAccess(userId);
    if (denied) return denied;

    const marketBase = newsletterMarketBase();
    if (!marketBase) return failure("과거 비교 서버 연결을 확인 중입니다.", 503);

    try {
        const marketSecret = process.env.INTERNAL_JWT_SECRET;
        const historyIdentity = marketSecret ? await createBackendHeaders(new Headers(), { id: userId }, marketSecret, true, true) : undefined;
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
