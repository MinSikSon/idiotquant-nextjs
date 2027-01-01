import { ATTENDANCE_XP } from "@/lib/attendance";
import { moreAttendanceXp } from "@/app/(screener)/screener/land/relicEffects";
import { savedLands } from "@/lib/server/savedLands";

type D1Statement = { run: () => Promise<unknown>; first: <T>() => Promise<T | null> };
type D1DatabaseLike = { prepare: (query: string) => D1Statement & { bind: (...values: unknown[]) => D1Statement } };

function database(): D1DatabaseLike | undefined {
    const env = (process as typeof process & { env: { DB?: D1DatabaseLike; db?: D1DatabaseLike } }).env;
    return env.DB ?? env.db;
}

async function ensureTable(db: D1DatabaseLike) {
    await db.prepare(`CREATE TABLE IF NOT EXISTS user_attendance (
        user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        xp INTEGER NOT NULL DEFAULT 0,
        last_day TEXT NOT NULL
    )`).run();
}

export async function checkIn(userId: string, day: string): Promise<{ xp: number; gained: number } | null> {
    const db = database();
    if (!db) return null;
    await ensureTable(db);
    const gained = ATTENDANCE_XP + moreAttendanceXp((await savedLands(db, userId)).relics);
    const added = await db.prepare(`INSERT INTO user_attendance (user_id, xp, last_day) VALUES (?, ?, ?)
        ON CONFLICT(user_id) DO UPDATE SET xp = xp + excluded.xp, last_day = excluded.last_day WHERE last_day <> excluded.last_day
        RETURNING xp`).bind(userId, gained, day).first<{ xp: number }>();
    if (added) return { xp: added.xp, gained };
    return { xp: await attendanceXp(userId), gained: 0 };
}

export async function attendanceXp(userId: string): Promise<number> {
    const db = database();
    if (!db) return 0;
    await ensureTable(db);
    const row = await db.prepare("SELECT xp FROM user_attendance WHERE user_id = ?").bind(userId).first<{ xp: number }>();
    return row?.xp ?? 0;
}

export async function ensureAttendance() {
    const db = database();
    if (db) await ensureTable(db);
}
