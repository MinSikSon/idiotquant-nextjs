import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { buildRankAnswer, readPickSize } from "@/lib/server/buildRank";
import { pastIndex } from "@/lib/server/pastIndex";
import { pastMonths, pastStop } from "@/lib/server/pastTrip";
import { errorText, requestLocale } from "@/lib/server/requestLocale";

export const runtime = "edge";
const NO_STORE = { "Cache-Control": "private, no-store" };

export async function GET(req: Request) {
    const locale = requestLocale(req), t = errorText(locale);
    const userId = (await auth())?.user?.id;
    if (!userId) return NextResponse.json({ error: t("signInRequired") }, { status: 401, headers: NO_STORE });
    const query = new URL(req.url).searchParams, month = query.get("month");
    try {
        const size = readPickSize(query.get("rank"));
        if (size) return NextResponse.json(await buildRankAnswer(userId, size, query.get("code") ?? ""), { headers: NO_STORE });
        if (query.get("index")) return NextResponse.json({ closes: await pastIndex(Date.now()) }, { headers: NO_STORE });
        if (!month) return NextResponse.json({ months: await pastMonths() }, { headers: NO_STORE });
        const stop = await pastStop(month, query.get("code") ?? "", locale);
        if (stop === undefined) return NextResponse.json({ error: t("invalidBuild") }, { status: 400, headers: NO_STORE });
        return NextResponse.json({ stop }, { headers: NO_STORE });
    } catch (failure) {
        console.warn("[past-trip]", String((failure as Error)?.message ?? failure).slice(0, 200));
        return NextResponse.json({ error: t("expeditionUnavailable") }, { status: 502, headers: NO_STORE });
    }
}
