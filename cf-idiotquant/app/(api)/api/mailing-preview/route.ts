import { auth } from "@/auth";
import { applyFilters, DEFAULT_SORT, sortList } from "@/app/(screener)/screener/filters";
import { worldcupFilters } from "@/app/(screener)/screener/worldcup";
import { createBackendHeaders } from "@/lib/server/proxyIdentity";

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
    const base = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
    if (!base) return Response.json({ error: true }, { status: 503, headers: privateHeaders });

    try {
        const secret = process.env.INTERNAL_JWT_SECRET;
        const headers = secret ? await createBackendHeaders(new Headers(), { id: userId }, secret, true, true) : undefined;
        const query = new URLSearchParams({ date: "latest", strategy: "all", limit: "2500", sort: "ncav_ratio", order: "desc", country });
        const response = await fetch(`${base}/scan/daily?${query}`, {
            headers, cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(8000),
        });
        if (!response.ok) throw new Error("Preview source unavailable");
        const result = await response.json();
        if (!Array.isArray(result?.data)) throw new Error("Unexpected preview data");
        const matches = applyFilters(result.data, {
            country,
            strategies: new Set(), q: "", markets: new Set(), sectors: new Set(),
            excludeHoldings: false, excludePreferred: false, excludeAdr: false,
            excludeHalted: false, excludeManaged: false, excludeDelisting: false,
            maxW52Pos: 0, minMarketCap: 0, minRoe: 0, minNcav: 0,
            ...worldcupFilters([...criteria].map(value => value === "1" ? "a" : "b"), country),
        });
        const stocks = sortList(matches, DEFAULT_SORT, "desc").slice(0, 20).map(stock => ({
            ticker: String(stock.ticker), name: String(stock.name || stock.ticker),
        }));
        return Response.json({ stocks }, { headers: privateHeaders });
    } catch {
        return Response.json({ error: true }, { status: 502, headers: privateHeaders });
    }
}
