import NextAuth from "next-auth";
import { D1Adapter } from "@auth/d1-adapter";
import { localAuthDatabase } from "./lib/server/localAuthDatabase";
import { authConfig } from "./auth.config";

export const { handlers, auth, signIn, signOut } = NextAuth((req: any) => {
    const env = req?.context?.env || (process as any).env;
    const node_env = env?.NODE_ENV;
    const localUrl = node_env === "development" && process.env.LOCAL_AUTH_D1_URL;
    const localToken = process.env.LOCAL_AUTH_D1_TOKEN;
    const db = localUrl && localToken ? localAuthDatabase(localUrl, localToken) : env?.DB || env?.db;

    if (!db && node_env !== "development") {
        console.error("CRITICAL: D1 binding is missing — 세션이 저장되지 않습니다.");
    }

    if (!env?.AUTH_SECRET) {
        console.error("CRITICAL: AUTH_SECRET is missing from environment!");
    }

    return {
        ...authConfig,
        secret: env?.AUTH_SECRET,
        trustHost: true,
        basePath: "/api/auth",
        adapter: db ? D1Adapter(db) : undefined,

        events: {
            async createUser({ user }) {
                if (db) {
                    try {
                        await db.prepare(`
                          INSERT OR IGNORE INTO usage_limits (userId, usageCount, maxLimit)
                          VALUES (?, 0, 10)
                        `).bind(user.id).run();
                    } catch (e) {
                        console.error("D1 Insert Error:", e);
                    }
                } else {
                    console.error("DB Binding lost in createUser event");
                }
            },
            async signIn({ user }) {
                if (db && user.id) {
                    try {
                        await db.prepare("UPDATE users SET lastLoginAt = ? WHERE id = ?")
                            .bind(Math.floor(Date.now() / 1000), user.id)
                            .run();
                    } catch (e) {
                        console.error("D1 lastLoginAt update error:", e);
                    }
                }
            },
        },
    };
});