import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { GREETINGS, type Greeting } from "@/app/(screener)/screener/land/worldRules";
import { expeditionDatabase } from "@/lib/server/expedition";
import { errorText, requestLocale } from "@/lib/server/requestLocale";
import { changeLook, enterWorld, type WorldLook } from "@/lib/server/world";

export const runtime = "edge";
const NO_STORE = { "Cache-Control": "private, no-store" };
const FAILURES = { closed: "worldClosed", nameless: "worldNameless" } as const;

function readLook(value: unknown): WorldLook | null {
    const { isNamed, greeting } = (value ?? {}) as { isNamed?: unknown; greeting?: unknown };
    if (isNamed === undefined && greeting === undefined) return null;
    if (isNamed !== undefined && typeof isNamed !== "boolean") return null;
    if (greeting !== undefined && greeting !== null && !GREETINGS.includes(greeting as Greeting)) return null;
    return { isNamed, greeting: greeting as Greeting | null | undefined };
}

async function handle(req: Request, run: (db: NonNullable<ReturnType<typeof expeditionDatabase>>, userId: string) => Promise<object | keyof typeof FAILURES>) {
    const t = errorText(requestLocale(req));
    const userId = (await auth())?.user?.id;
    if (!userId) return NextResponse.json({ error: t("signInRequired") }, { status: 401, headers: NO_STORE });
    const db = expeditionDatabase();
    if (!db) return NextResponse.json({ error: t("storageUnavailable") }, { status: 503, headers: NO_STORE });
    try {
        const result = await run(db, userId);
        return typeof result === "string" ? NextResponse.json({ error: t(FAILURES[result]) }, { status: 409, headers: NO_STORE }) : NextResponse.json(result, { headers: NO_STORE });
    } catch (failure) {
        console.warn("[world]", String((failure as Error)?.message ?? failure).slice(0, 200));
        return NextResponse.json({ error: t("storageUnavailable") }, { status: 503, headers: NO_STORE });
    }
}

export const POST = (req: Request) => handle(req, (db, userId) => enterWorld(db, userId));

export async function PATCH(req: Request) {
    const look = readLook(await req.json().catch(() => null));
    if (!look) return NextResponse.json({ error: errorText(requestLocale(req))("badRequest") }, { status: 400, headers: NO_STORE });
    return handle(req, (db, userId) => changeLook(db, userId, look));
}
