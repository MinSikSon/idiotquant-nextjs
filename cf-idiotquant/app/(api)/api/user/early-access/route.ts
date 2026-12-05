import { auth } from "@/auth";
import { earlyAccessSince } from "@/lib/server/earlyAccess";

export const runtime = "edge";

export async function GET() {
    const userId = (await auth())?.user?.id;
    if (!userId) return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });
    return Response.json({ since: await earlyAccessSince(userId) }, { headers: { "Cache-Control": "private, no-store" } });
}
