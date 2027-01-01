import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { errorText, requestLocale } from "@/lib/server/requestLocale";
import { checkIn } from "@/lib/server/attendance";
import { expeditionDatabase } from "@/lib/server/expedition";
import { staminaExpeditionState } from "@/lib/server/staminaExpedition";
import { kstDay } from "@/lib/attendance";

export const runtime = "edge";
const NO_STORE = { "Cache-Control": "private, no-store" };

export async function POST(req: Request) {
    const t = errorText(requestLocale(req));
    const userId = (await auth())?.user?.id;
    if (!userId) return NextResponse.json({ error: t("signInRequired") }, { status: 401, headers: NO_STORE });
    const db = expeditionDatabase();
    if (!db) return NextResponse.json({ error: t("storageUnavailable") }, { status: 503, headers: NO_STORE });
    try {
        const now = Date.now();
        await staminaExpeditionState(db, userId, now);
        const result = await checkIn(userId, kstDay(now));
        if (!result) return NextResponse.json({ error: t("storageUnavailable") }, { status: 503, headers: NO_STORE });
        return NextResponse.json(result, { headers: NO_STORE });
    } catch (failure) {
        console.warn("[attendance]", String((failure as Error)?.message ?? failure).slice(0, 200));
        return NextResponse.json({ error: t("storageUnavailable") }, { status: 503, headers: NO_STORE });
    }
}
