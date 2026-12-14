import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { errorText, requestLocale } from "@/lib/server/requestLocale";
import { getResearchAccess } from "@/lib/server/researchAccess";
import { kstDay, resetLimit } from "@/app/(screener)/screener/resets";

export const runtime = "edge";
type D1Statement = { run: () => Promise<unknown>; first: <T>() => Promise<T | null> };
type D1DatabaseLike = { prepare: (query: string) => D1Statement & { bind: (...values: unknown[]) => D1Statement } };

const NO_STORE = { "Cache-Control": "private, no-store" };

async function ensureTable(db: D1DatabaseLike) {
    await db.prepare(`CREATE TABLE IF NOT EXISTS user_screener_resets (
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        day TEXT NOT NULL,
        used INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (user_id, day)
    )`).run();
}

async function context(req: Request) {
    const t = errorText(requestLocale(req));
    const userId = (await auth())?.user?.id;
    if (!userId) return { error: NextResponse.json({ error: t("signInRequired") }, { status: 401, headers: NO_STORE }) };
    const db = (process as typeof process & { env: { DB?: D1DatabaseLike; db?: D1DatabaseLike } }).env;
    const database = db.DB ?? db.db;
    if (!database) return { error: NextResponse.json({ error: t("storageUnavailable") }, { status: 503, headers: NO_STORE }) };
    await ensureTable(database);
    return { error: null, userId, db: database, day: kstDay(Date.now()), limit: resetLimit(await getResearchAccess(userId)) };
}

/** 오늘 쓴 초기화 횟수와 하루 한도. */
export async function GET(req: Request) {
    const c = await context(req);
    if (c.error) return c.error;
    const row = await c.db.prepare("SELECT used FROM user_screener_resets WHERE user_id = ? AND day = ?").bind(c.userId, c.day).first<{ used: number }>();
    return NextResponse.json({ used: row?.used ?? 0, limit: c.limit }, { headers: NO_STORE });
}

/** 초기화 한 번을 쓴다. 한도 안에서만 올라가고, 다 썼으면 429. */
export async function POST(req: Request) {
    const c = await context(req);
    if (c.error) return c.error;
    const row = await c.db.prepare(`INSERT INTO user_screener_resets (user_id, day, used) VALUES (?, ?, 1)
        ON CONFLICT(user_id, day) DO UPDATE SET used = used + 1 WHERE used < ?
        RETURNING used`).bind(c.userId, c.day, c.limit).first<{ used: number }>();
    if (!row) return NextResponse.json({ used: c.limit, limit: c.limit }, { status: 429, headers: NO_STORE });
    return NextResponse.json({ used: row.used, limit: c.limit }, { headers: NO_STORE });
}
