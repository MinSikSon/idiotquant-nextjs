import { auth } from "@/auth";
import { DEFAULT_SORT, sortList } from "@/app/(screener)/screener/filters";
import { filterMailingScan, loadMailingScan } from "@/lib/server/mailingScan";

export const runtime = "edge";
const privateHeaders = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const country = searchParams.get("country");
    const criteria = searchParams.get("criteria") ?? "";
    if ((country !== "KR" && country !== "US") || !/^[01]{4}$/.test(criteria)) {
        return Response.json({ error: true }, { status: 400, headers: privateHeaders });
    }

    const userId = (await auth())?.user?.id;
    if (!userId) return Response.json({ error: true }, { status: 401, headers: privateHeaders });
    if (!process.env.NEXT_PUBLIC_API_URL) return Response.json({ error: true }, { status: 503, headers: privateHeaders });
    try {
        const matches = filterMailingScan(await loadMailingScan(country, userId), country, criteria);
        const stocks = sortList(matches, DEFAULT_SORT, "desc").slice(0, 20).map(stock => ({
            ticker: String(stock.ticker), name: String(stock.name || stock.ticker),
        }));
        return Response.json({ stocks }, { headers: privateHeaders });
    } catch {
        return Response.json({ error: true }, { status: 502, headers: privateHeaders });
    }
}
