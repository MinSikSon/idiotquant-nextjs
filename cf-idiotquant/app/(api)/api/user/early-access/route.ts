import { auth } from "@/auth";
import { earlyAccessSince } from "@/lib/server/earlyAccess";
import { errorText, requestLocale } from "@/lib/server/requestLocale";

export const runtime = "edge";

export async function GET(request: Request) {
    const userId = (await auth())?.user?.id;
    if (!userId) return Response.json({ error: errorText(requestLocale(request))("signInRequired") }, { status: 401 });
    return Response.json({ since: await earlyAccessSince(userId) }, { headers: { "Cache-Control": "private, no-store" } });
}
