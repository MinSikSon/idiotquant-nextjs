import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { EARLY_ACCESS, readEarlyAccessNext } from "@/lib/researchAccess";
import { recordEarlyAccess } from "@/lib/server/earlyAccess";

export const runtime = "edge";

export async function GET(request: Request) {
    const url = new URL(request.url);
    const next = new URL(readEarlyAccessNext(url.searchParams.get("next")), url);
    const userId = (await auth())?.user?.id;
    if (!userId) return NextResponse.redirect(new URL(`/login?${new URLSearchParams({ callbackUrl: url.pathname + url.search })}`, url), 303);
    if (EARLY_ACCESS) await recordEarlyAccess(userId);
    return NextResponse.redirect(next, 303);
}
