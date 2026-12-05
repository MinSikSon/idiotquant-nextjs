import { auth } from "@/auth";
import { loadCurrentValuation } from "@/lib/server/newsletterCurrent";
import { requireResearchAccess } from "@/lib/server/researchAccess";
import { parseStockKey } from "@/lib/utils/newsletterValuation";

export const runtime = "edge";

export async function GET(request: Request) {
    const stock = parseStockKey(new URL(request.url).searchParams.get("stock"));
    if (!stock) return Response.json({ success: false, error: "종목을 확인해 주세요." }, { status: 400 });
    const denied = await requireResearchAccess((await auth())?.user?.id);
    if (denied) return denied;
    return loadCurrentValuation(stock);
}
