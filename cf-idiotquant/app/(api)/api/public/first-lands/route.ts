import { countFirstLands } from "@/app/(home)/firstLands";
import { loadMailingScan } from "@/lib/server/mailingScan";

export const runtime = "edge";

export async function GET() {
    try {
        return Response.json(countFirstLands(await loadMailingScan("KR", "member-mailing")), {
            headers: { "Cache-Control": "public, s-maxage=3600, max-age=600" },
        });
    } catch {
        return Response.json({ error: true }, { status: 502, headers: { "Cache-Control": "no-store" } });
    }
}
