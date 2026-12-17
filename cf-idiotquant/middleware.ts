import NextAuth from 'next-auth';
import { authConfig } from '@/auth.config';
import { NextResponse } from 'next/server';
import { isAiAgentRequest } from '@/lib/aiAgent';

const { auth } = NextAuth(authConfig);

export default auth((req: any) => {
    if (isAiAgentRequest(req.headers)) {
        return new NextResponse("AI 에이전트를 통한 접근은 허용되지 않습니다. 브라우저에서 직접 이용해 주세요.", {
            status: 403,
            headers: { "content-type": "text/plain; charset=utf-8" },
        });
    }

    const session = req.auth;
    const isLoggedIn = !!session;
    const isAdmin = session?.user?.role === "admin";
    const path: string = req.nextUrl.pathname;

    if (path.startsWith("/backtest")) {
        return NextResponse.redirect(new URL("/screener", req.nextUrl));
    }

    const isAdminOnly =
        path.startsWith("/admin") ||
        path.startsWith("/balance") ||
        path === "/compare";
    if (isAdminOnly) {
        if (!isLoggedIn) return Response.redirect(new URL("/login", req.nextUrl));
        if (!isAdmin) return Response.redirect(new URL("/", req.nextUrl));
    }

    if (path.startsWith("/api/auth") || path.startsWith("/api/proxy") || path === "/api/research-access") {
        return NextResponse.next();
    }

    if (
        path.startsWith("/_next") ||
        path.startsWith("/.well-known") ||
        path.startsWith("/images") ||
        path === "/data/stock-search-v1.wasm" ||
        path === "/data/stock-search-v1.bin.gz" ||
        path === "/favicon.ico" ||
        path === "/icon.svg" ||
        path === "/apple-icon.png" ||
        path === "/icon-512.png" ||
        path === "/icon-preview-256.png" ||
        path === "/login" ||
        path === "/terms" ||
        path === "/privacy" ||
        path === "/refund" ||
        path === "/data-sources" ||
        path === "/help" ||
        path === "/calculator" ||
        path === "/not-found" ||
        path === "/laboratory" ||
        path === "/ads.txt" ||
        path === "/" ||
        path === "/search" ||
        path === "/mailing/onboarding" ||
        path === "/mailing" ||
        path === "/api/mailing-preview" ||
        path === "/api/screener-trial" ||
        path === "/quant" ||
        path === "/analyze" ||
        path === "/share" ||
        path === "/screener" ||
        path === "/screener/legacy" ||
        path === "/build" ||
        path === "/etfs" ||
        path === "/etfs/draft" ||
        path === "/etfs/new" ||
        path === "/games" ||
        path.startsWith("/games/") ||
        path === "/game" ||
        path.startsWith("/game/")
    ) {
        return NextResponse.next();
    }

    if (!isLoggedIn) {
        const loginUrl = new URL('/login', req.url);
        loginUrl.searchParams.set('callbackUrl', path + req.nextUrl.search);
        return NextResponse.redirect(loginUrl);
    }

    return NextResponse.next();
});

export const config = {
    matcher: ["/((?!api/public|api/internal/watchlist-valuation|login|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)"]
};
