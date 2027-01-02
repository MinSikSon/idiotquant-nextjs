import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { CARDS_DEALT, MAX_PICKS, isExpeditionLocation } from "@/lib/staminaExpedition";
import { expeditionDatabase } from "@/lib/server/expedition";
import { playStaminaExpedition, staminaExpeditionState, upgradeExpeditionSword } from "@/lib/server/staminaExpedition";
import { errorText, requestLocale } from "@/lib/server/requestLocale";

export const runtime = "edge";

const headers = { "Cache-Control": "private, no-store" };
const reply = (body: object, status = 200) => NextResponse.json(body, { status, headers });

const isPicks = (value: unknown): value is number[] => Array.isArray(value) && value.length > 0 && value.length <= MAX_PICKS
    && value.every(pick => Number.isInteger(pick) && pick >= 0 && pick < CARDS_DEALT);

async function handle(req: Request, method: "GET" | "POST") {
    const t = errorText(requestLocale(req));
    const userId = (await auth())?.user?.id;
    if (!userId) return reply({ error: t("signInRequired") }, 401);
    const db = expeditionDatabase();
    if (!db) return reply({ error: t("storageUnavailable") }, 503);

    try {
        if (method === "GET") return reply({ state: await staminaExpeditionState(db, userId) });
        const body = await req.json().catch(() => null) as {
            action?: unknown; id?: unknown; location?: unknown; choice?: unknown; expectedSword?: unknown; seed?: unknown; hp?: unknown; startedAt?: unknown; picks?: unknown;
        } | null;
        if (typeof body?.id !== "string" || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(body.id)) {
            return reply({ error: t("expeditionUnavailable") }, 400);
        }
        const { action, id, location, choice, expectedSword, seed, hp, startedAt, picks } = body;
        const play = choice === "safe" ? { choice } as const
            : choice === "fight" && typeof seed === "string" && typeof hp === "number" && Number.isSafeInteger(hp) && typeof startedAt === "number" && Number.isSafeInteger(startedAt) && isPicks(picks) ? { choice, seed, hp, startedAt, picks } as const : null;
        const answer = action === "play" && isExpeditionLocation(location) && play
            ? await playStaminaExpedition(db, userId, { id, location, ...play })
            : action === "upgrade" && typeof expectedSword === "number" && Number.isInteger(expectedSword) && expectedSword >= 1 && expectedSword <= 20
                ? await upgradeExpeditionSword(db, userId, { id, expectedSword })
                : null;
        if (!answer) return reply({ error: t("expeditionUnavailable") }, 400);
        return reply(answer, "error" in answer ? 409 : 200);
    } catch (failure) {
        console.warn("[stamina-expedition]", String((failure as Error)?.message ?? failure).slice(0, 200));
        return reply({ error: t("expeditionUnavailable") }, 502);
    }
}

export const GET = (req: Request) => handle(req, "GET");
export const POST = (req: Request) => handle(req, "POST");
