type D1Statement = { run: () => Promise<unknown>; first: <T>() => Promise<T | null> };
type D1DatabaseLike = { prepare: (query: string) => D1Statement & { bind: (...values: unknown[]) => D1Statement } };

function authDatabase(): D1DatabaseLike | undefined {
    const env = (process as typeof process & { env: { DB?: D1DatabaseLike; db?: D1DatabaseLike } }).env;
    return env.DB ?? env.db;
}

async function ensureTable(db: D1DatabaseLike) {
    await db.prepare(`CREATE TABLE IF NOT EXISTS user_early_access (
        user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        first_used_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
    )`).run();
}

/** 얼리액세스 동안 종목 분석을 처음 쓴 시각을 한 번만 남긴다. 배지는 유료 전환 뒤에도 남는다. */
export async function recordEarlyAccess(userId: string) {
    const db = authDatabase();
    if (!db) return;
    await ensureTable(db);
    await db.prepare("INSERT OR IGNORE INTO user_early_access (user_id) VALUES (?)").bind(userId).run();
}

/** 얼리액세스 배지를 받은 시각(초). 없으면 null. */
export async function earlyAccessSince(userId: string): Promise<number | null> {
    const db = authDatabase();
    if (!db) return null;
    await ensureTable(db);
    const row = await db.prepare("SELECT first_used_at FROM user_early_access WHERE user_id = ?").bind(userId).first<{ first_used_at: number }>();
    return row?.first_used_at ?? null;
}
