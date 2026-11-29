import { getCurrentResearchAccess } from "@/lib/server/researchAccess";

export const runtime = "edge";

export async function GET() {
    const access = await getCurrentResearchAccess();
    return Response.json({ access }, { headers: { "Cache-Control": "private, no-store" } });
}
