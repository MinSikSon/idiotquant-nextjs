import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { expeditionDatabase, expeditionState, receiveJournal } from "@/lib/server/expedition";
import { staminaExpeditionState } from "@/lib/server/staminaExpedition";
import { errorText, requestLocale } from "@/lib/server/requestLocale";

export const runtime = "edge";
const NO_STORE = { "Cache-Control": "private, no-store" };

async function handle(req: Request, run: (db: NonNullable<ReturnType<typeof expeditionDatabase>>, userId: string, locale: ReturnType<typeof requestLocale>) => Promise<NextResponse>) {
    const locale = requestLocale(req), t = errorText(locale);
    const userId = (await auth())?.user?.id;
    if (!userId) return NextResponse.json({ error: t("signInRequired") }, { status: 401, headers: NO_STORE });
    const db = expeditionDatabase();
    if (!db) return NextResponse.json({ error: t("storageUnavailable") }, { status: 503, headers: NO_STORE });
    try {
        return await run(db, userId, locale);
    } catch (failure) {
        console.warn("[expedition]", String((failure as Error)?.message ?? failure).slice(0, 200));
        return NextResponse.json({ error: t("expeditionUnavailable") }, { status: 502, headers: NO_STORE });
    }
}

export const GET = (req: Request) => handle(req, async (db, userId, locale) =>
    NextResponse.json({ state: await expeditionState(db, userId, locale) }, { headers: NO_STORE }));

export const POST = (req: Request) => handle(req, async (db, userId, locale) => {
    const t = errorText(locale), body = await req.json().catch(() => null) as { action?: unknown } | null;
    if (body?.action === "receive") {
        await staminaExpeditionState(db, userId);
        const attendance = await receiveJournal(db, userId, locale);
        if (!attendance) return NextResponse.json({ error: t("expeditionNotHome") }, { status: 409, headers: NO_STORE });
        return NextResponse.json({ state: await expeditionState(db, userId, locale), attendance }, { headers: NO_STORE });
    }
    return NextResponse.json({ error: t("expeditionUnavailable") }, { status: 400, headers: NO_STORE });
});
