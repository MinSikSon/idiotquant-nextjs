import type { NextAuthConfig } from "next-auth"
import Kakao from "next-auth/providers/kakao"
import Google from "next-auth/providers/google"

export const authConfig = {
    providers: [
        Kakao({
            clientId: process.env.AUTH_KAKAO_ID,
            clientSecret: process.env.AUTH_KAKAO_SECRET,
            allowDangerousEmailAccountLinking: true,
        }),
        Google({
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            allowDangerousEmailAccountLinking: true,
        }),
    ],
    pages: {
        signIn: "/login",
    },
    session: {
        strategy: "jwt",
        maxAge: 60 * 60 * 24,
        updateAge: 60 * 60 * 24,
    },
    callbacks: {
        async signIn({ account, user }) {
            if (account?.providerAccountId) {
                try {
                    const base = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "";
                    const res = await fetch(`${base}/user/withdraw-status`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            kakaoId: account.provider === "kakao" ? account.providerAccountId : undefined,
                            provider: account.provider,
                            providerAccountId: account.providerAccountId,
                            email: user?.email ?? undefined,
                        }),
                    });
                    if (res.ok) {
                        const data: any = await res.json();
                        if (data?.blocked) {
                            return `/login?error=withdraw_cooldown&days=${data.remainingDays ?? 30}`;
                        }
                    }
                } catch (e) {
                    console.error("[signIn] withdraw-status check failed:", e);
                }
            }
            return true;
        },
        async jwt({ token, user }) {
            if (user) {
                console.log(`[auth.config.ts] user:`, user);
                token.id = (user as any).id;
                token.plan = (user as any).plan || "free";
                token.role = (user as any).role || "user";
                token.can_search_account = (user as any).can_search_account;
            }
            return token;
        },
        async session({ session, token }) {
            if (session.user) {
                (session.user as any).id = token.id as string;
                (session.user as any).plan = token.plan;
                (session.user as any).role = token.role;
                (session.user as any).can_search_account = token.can_search_account;
            }
            return session;
        }
    },
} satisfies NextAuthConfig;