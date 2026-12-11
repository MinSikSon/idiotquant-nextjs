import { loadNewsletterHistory } from "@/lib/server/newsletterHistory";
import { parseStockKey } from "@/lib/utils/newsletterValuation";
import { auth } from "@/auth";
import { requireResearchAccess } from "@/lib/server/researchAccess";
import { newsletterMarketBase } from "@/lib/server/newsletterMarket";
import { createBackendHeaders } from "@/lib/server/proxyIdentity";
import { errorText, requestLocale } from "@/lib/server/requestLocale";

export const runtime = "edge";
const headers = { "Cache-Control": "private, no-store" };

function failure(error: string, status: number, code?: string) {
    return Response.json({ success: false, error, code }, { status, headers });
}

export async function GET(request: Request) {
    const locale = requestLocale(request);
    const t = errorText(locale);
    const stock = parseStockKey(new URL(request.url).searchParams.get("stock"));
    if (!stock) return failure(t("checkStock"), 400);
    const userId = (await auth())?.user?.id;
    const denied = await requireResearchAccess(userId, locale);
    if (denied) return denied;

    const marketBase = newsletterMarketBase();
    if (!marketBase) return failure(t("historyServerPending"), 503);

    try {
        const marketSecret = process.env.INTERNAL_JWT_SECRET;
        const historyIdentity = marketSecret ? await createBackendHeaders(new Headers(), { id: userId }, marketSecret, true, true) : undefined;
        const { data, partial } = await loadNewsletterHistory(stock, marketBase, historyIdentity);
        if (!data.length && partial) {
            return failure(t("historyLoadFailed"), 502);
        }
        return Response.json({
            success: true,
            data,
            partial,
        }, { headers });
    } catch {
        return failure(t("historyRetry"), 502);
    }
}
