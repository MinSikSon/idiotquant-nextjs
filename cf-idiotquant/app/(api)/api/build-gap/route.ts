import { auth } from "@/auth";
import { readDiscoveryCode } from "@/app/(screener)/screener/discovery";
import { loadMailingScan } from "@/lib/server/mailingScan";
import { buildGap, findScanRow } from "@/lib/research/buildGap";

export const runtime = "edge";
const privateHeaders = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const country = searchParams.get("country");
    const ticker = searchParams.get("ticker")?.trim() ?? "";
    const saved = readDiscoveryCode(searchParams.get("code"));
    if ((country !== "KR" && country !== "US") || !ticker || !saved) {
        return Response.json({ error: true }, { status: 400, headers: privateHeaders });
    }
    const userId = (await auth())?.user?.id;
    if (!userId) return Response.json({ error: true }, { status: 401, headers: privateHeaders });
    if (!process.env.NEXT_PUBLIC_API_URL) return Response.json({ error: true }, { status: 503, headers: privateHeaders });
    try {
        const row = findScanRow(await loadMailingScan(country, userId), ticker, country);
        return Response.json({ gap: row ? buildGap(row, country, saved.recipe) : null }, { headers: privateHeaders });
    } catch {
        return Response.json({ error: true }, { status: 502, headers: privateHeaders });
    }
}
