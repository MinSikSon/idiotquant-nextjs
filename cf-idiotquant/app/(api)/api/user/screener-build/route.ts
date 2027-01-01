import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { errorText, requestLocale } from "@/lib/server/requestLocale";
import { expeditionDatabase } from "@/lib/server/expedition";
import { isWorldOpen } from "@/lib/server/world";
import { readScreenerBuildSubmission, readStoredScreenerBuild, storedScreenerBuildCode } from "@/app/(screener)/screener/savedBuild";

export const runtime = "edge";
type D1DatabaseLike = {
    prepare: (query: string) => {
        run: () => Promise<unknown>;
        bind: (...values: unknown[]) => { first: <T>() => Promise<T | null>; run: () => Promise<unknown> };
    };
};

async function getUserAndDb(req: Request) {
    const session = await auth();
    const userId = (session?.user as { id?: string } | undefined)?.id;
    const requestEnv = (req as Request & { context?: { env?: { DB?: D1DatabaseLike; db?: D1DatabaseLike } } }).context?.env;
    const processEnv = (process as typeof process & { env: { DB?: D1DatabaseLike; db?: D1DatabaseLike } }).env;
    const db = requestEnv?.DB ?? requestEnv?.db ?? processEnv.DB ?? processEnv.db;
    return { userId, db };
}

async function ensureTable(db: D1DatabaseLike) {
    await db.prepare(`CREATE TABLE IF NOT EXISTS user_screener_builds (
        user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        code TEXT NOT NULL,
        view TEXT NOT NULL,
        updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
    )`).run();
}

export async function GET(req: Request) {
    const t = errorText(requestLocale(req));
    const { userId, db } = await getUserAndDb(req);
    if (!userId) return NextResponse.json({ error: t("signInRequired") }, { status: 401 });
    if (!db) return NextResponse.json({ error: t("storageUnavailable") }, { status: 503 });
    await ensureTable(db);
    const world = expeditionDatabase();
    const [row, isOpen] = await Promise.all([
        db.prepare("SELECT code, view FROM user_screener_builds WHERE user_id = ?").bind(userId).first<{ code: string; view: string }>(),
        world ? isWorldOpen(world, userId).catch(() => false) : false,
    ]);
    return NextResponse.json({ build: readStoredScreenerBuild(row), isWorldOpen: isOpen }, { headers: { "Cache-Control": "no-store" } });
}

export async function PUT(req: Request) {
    const t = errorText(requestLocale(req));
    const { userId, db } = await getUserAndDb(req);
    if (!userId) return NextResponse.json({ error: t("signInRequired") }, { status: 401 });
    if (!db) return NextResponse.json({ error: t("storageUnavailable") }, { status: 503 });
    const saved = readScreenerBuildSubmission(await req.json().catch(() => null));
    if (!saved) return NextResponse.json({ error: t("invalidBuild") }, { status: 400 });
    await ensureTable(db);
    await db.prepare(`INSERT INTO user_screener_builds (user_id, code, view, updated_at) VALUES (?, ?, ?, strftime('%s', 'now'))
        ON CONFLICT(user_id) DO UPDATE SET code = excluded.code, view = excluded.view, updated_at = CASE WHEN code = excluded.code THEN updated_at ELSE excluded.updated_at END`)
        .bind(userId, storedScreenerBuildCode(saved), saved.view).run();
    return NextResponse.json({ build: saved });
}
