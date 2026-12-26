import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { GEARS } from "@/app/(screener)/screener/land/forge";
import type { HeroSkillId } from "@/app/(screener)/screener/land/skills";
import { STAR_NODES, type StarNodeId } from "@/app/(screener)/screener/starBuild";
import { expeditionDatabase } from "@/lib/server/expedition";
import { craftGear, enhanceGear, forgeState, sendTrips, type ForgeFailure } from "@/lib/server/forge";
import { errorText, requestLocale } from "@/lib/server/requestLocale";

export const runtime = "edge";
const NO_STORE = { "Cache-Control": "private, no-store" };
const LANDS = new Set<string>(STAR_NODES.map(node => node.id));
const FAILURES = {
    notReady: "forgeNotReady", notOwned: "forgeNotOwned", short: "forgeShort", crafted: "forgeCrafted", missing: "forgeMissing", maxed: "forgeMaxed", busy: "forgeBusy",
} as const satisfies Record<ForgeFailure, string>;

const isGear = (value: unknown): value is HeroSkillId => GEARS.includes(value as HeroSkillId);

export async function GET(req: Request) {
    return handle(req, async (db, userId) => NextResponse.json({ state: await forgeState(db, userId) }, { headers: NO_STORE }));
}

export async function POST(req: Request) {
    return handle(req, async (db, userId, fail) => {
        const body = await req.json().catch(() => null) as { action?: unknown; land?: unknown; gear?: unknown } | null;
        if (body?.action === "trip" && (body.land === "all" || (typeof body.land === "string" && LANDS.has(body.land)))) {
            const hauls = await sendTrips(db, userId, body.land === "all" ? "all" : [body.land as StarNodeId]);
            return typeof hauls === "string" ? fail(hauls) : NextResponse.json({ state: await forgeState(db, userId), hauls }, { headers: NO_STORE });
        }
        if (body?.action === "craft" && isGear(body.gear)) {
            const state = await craftGear(db, userId, body.gear);
            return typeof state === "string" ? fail(state) : NextResponse.json({ state }, { headers: NO_STORE });
        }
        if (body?.action === "enhance" && isGear(body.gear)) {
            const done = await enhanceGear(db, userId, body.gear);
            return typeof done === "string" ? fail(done) : NextResponse.json(done, { headers: NO_STORE });
        }
        return NextResponse.json({ error: errorText(requestLocale(req))("badRequest") }, { status: 400, headers: NO_STORE });
    });
}

async function handle(req: Request, run: (db: NonNullable<ReturnType<typeof expeditionDatabase>>, userId: string, fail: (failure: ForgeFailure) => NextResponse) => Promise<NextResponse>) {
    const t = errorText(requestLocale(req));
    const userId = (await auth())?.user?.id;
    if (!userId) return NextResponse.json({ error: t("signInRequired") }, { status: 401, headers: NO_STORE });
    const db = expeditionDatabase();
    if (!db) return NextResponse.json({ error: t("storageUnavailable") }, { status: 503, headers: NO_STORE });
    const fail = (failure: ForgeFailure) => NextResponse.json({ error: t(FAILURES[failure]) }, { status: 409, headers: NO_STORE });
    try {
        return await run(db, userId, fail);
    } catch (failure) {
        console.warn("[forge]", String((failure as Error)?.message ?? failure).slice(0, 200));
        return NextResponse.json({ error: t("storageUnavailable") }, { status: 503, headers: NO_STORE });
    }
}
