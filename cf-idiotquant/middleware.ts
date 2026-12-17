import NextAuth from 'next-auth';
import { authConfig } from '@/auth.config';
import { NextResponse } from 'next/server';
import { isAiAgentRequest } from '@/lib/aiAgent';

const { auth } = NextAuth(authConfig);

// auth((req) => ...) 패턴: req.auth에 JWT 세션이 올바르게 주입됨.
// 기존 export async function + export default 이중 구조에서
// export default가 실제 미들웨어로 사용되면서 authorized 콜백 없이 모든 경로를 허용하던 버그 수정.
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

    // 전략 히스토리 페이지는 일시적으로 비활성화한다. 기존 북마크와 직접 URL도 발굴 화면으로 보낸다.
    if (path.startsWith("/backtest")) {
        return NextResponse.redirect(new URL("/screener", req.nextUrl));
    }

    // admin 전용 페이지: 서버 단에서 차단 (페이지 코드가 비admin에게 전달되지 않음)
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
        // 공개 분석 화면에서 기본 종목 자동완성에 사용한다.
        path === "/data/stock-search-v1.wasm" ||
        path === "/data/stock-search-v1.bin.gz" ||
        path === "/favicon.ico" ||
        // 브라우저·홈 화면 아이콘은 로그인 없이도 이미지로 응답해야 한다.
        path === "/icon.svg" ||
        path === "/apple-icon.png" ||
        path === "/icon-512.png" ||
        path === "/icon-preview-256.png" ||
        path === "/login" ||
        path === "/terms" ||
        path === "/privacy" ||
        path === "/refund" ||
        // 분석 화면 하단의 '데이터 출처' 링크가 여는 곳.
        path === "/data-sources" ||
        path === "/help" ||
        path === "/calculator" ||
        path === "/not-found" ||
        path === "/laboratory" ||
        path === "/ads.txt" ||
        path === "/" ||
        path === "/search" ||
        path === "/mailing/onboarding" ||
        // 홈의 뉴스레터 신청은 로그인 전에 이곳에서 빌드부터 찍게 한다. 로그인은 요금제를 고른 뒤에 한다.
        path === "/mailing" ||
        // 로그인 전 메일 화면이 빌드마다 후보 수를 묻는 곳. 막으면 후보 수가 비어 신청 버튼이 눌리지 않는다.
        path === "/api/mailing-preview" ||
        // 투자 빌드 체험 모드가 빌드마다 종목 수와 상위 종목을 묻는 곳. 로그인 전 방문자도 쓴다.
        path === "/api/screener-trial" ||
        // 검색엔진이 들어오는 문이다. 로그인으로 돌려보내면 색인 자체가 안 된다.
        path === "/quant" ||
        path === "/analyze" ||
        path === "/share" ||
        path === "/screener" ||
        path === "/screener/legacy" ||
        // 공유받은 투자 빌드. 받는 사람은 대개 아직 가입 전이다.
        path === "/build" ||
        // 공개 피드, 초안, 공개 양식은 로그인 없이 볼 수 있다. 공개 요청은 API에서 인증한다.
        path === "/etfs" ||
        path === "/etfs/draft" ||
        path === "/etfs/new" ||
        // 게임은 로그인 없이 굴러간다. 진행은 localStorage 에만 쌓이므로 계정이
        // 필요 없고, 계정을 요구하면 "한 판 해 보고 정한다" 가 막힌다.
        //
        // **`/games` 아래는 통째로 연다.** 예전에는 경로를 하나씩 적었는데, 그러다
        // `/game/imf` 로 옛 게임을 옮기면서 세 줄이 한꺼번에 죽었다 — 화면은 멀쩡히
        // 링크를 걸어 두고 누르면 로그인으로 튕겼다. 게임 페이지를 하나 더 만들 때마다
        // 이 목록을 고쳐야 한다는 것을 아무도 기억하지 못한다.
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
