import { auth } from "@/auth";
import { loadCurrentValuation } from "@/lib/server/newsletterCurrent";
import { requireResearchAccess } from "@/lib/server/researchAccess";
import { errorText, requestLocale } from "@/lib/server/requestLocale";
import { parseStockKey } from "@/lib/utils/newsletterValuation";

export const runtime = "edge";

export async function GET(request: Request) {
    const locale = requestLocale(request);
    const stock = parseStockKey(new URL(request.url).searchParams.get("stock"));
    if (!stock) return Response.json({ success: false, error: errorText(locale)("checkStock") }, { status: 400 });
    const denied = await requireResearchAccess((await auth())?.user?.id, locale);
    if (denied) return denied;
    return loadCurrentValuation(stock, locale);
}
