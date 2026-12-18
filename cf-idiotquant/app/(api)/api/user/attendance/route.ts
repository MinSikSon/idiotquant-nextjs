import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { errorText, requestLocale } from "@/lib/server/requestLocale";
import { checkIn } from "@/lib/server/attendance";
import { kstDay } from "@/app/(screener)/screener/resets";

export const runtime = "edge";
const NO_STORE = { "Cache-Control": "private, no-store" };

export async function POST(req: Request) {
    const t = errorText(requestLocale(req));
    const userId = (await auth())?.user?.id;
    if (!userId) return NextResponse.json({ error: t("signInRequired") }, { status: 401, headers: NO_STORE });
    const result = await checkIn(userId, kstDay(Date.now()));
    if (!result) return NextResponse.json({ error: t("storageUnavailable") }, { status: 503, headers: NO_STORE });
    return NextResponse.json(result, { headers: NO_STORE });
}
