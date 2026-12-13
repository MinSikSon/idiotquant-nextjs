import { auth } from "@/auth";
import { readDiscoveryCode } from "@/app/(screener)/screener/discovery";
import { loadMailingScan } from "@/lib/server/mailingScan";
import { buildGap, findScanRow } from "@/lib/research/buildGap";

export const runtime = "edge";
const privateHeaders = { "Cache-Control": "private, no-store" };

/** 분석 화면의 「내 빌드와 비교」. 스크리너와 같은 최신 스캔에서 이 종목을 찾아, 스크리너 빌드 코드의 조건마다 통과하는 주가 구간을 돌려준다. */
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
        // 스캔에 없는 종목(거래정지·재무 미수집 등)은 판정할 근거가 없다.
        return Response.json({ gap: row ? buildGap(row, country, saved.recipe) : null }, { headers: privateHeaders });
    } catch {
        return Response.json({ error: true }, { status: 502, headers: privateHeaders });
    }
}
