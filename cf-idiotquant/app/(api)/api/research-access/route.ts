import { getCurrentResearchPass } from "@/lib/server/researchAccess";

export const runtime = "edge";

export async function GET() {
    const pass = await getCurrentResearchPass();
    return Response.json(pass, { headers: { "Cache-Control": "private, no-store" } });
}
