import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token");
  
  if (!token) {
    return NextResponse.redirect(new URL("/login?error=missing_token", req.url));
  }

  const res = NextResponse.redirect(new URL("/user", req.url));

  const isLocalhost = req.nextUrl.hostname === "localhost" || req.nextUrl.hostname === "127.0.0.1";

  // 🔒 보안 가이드: XSS 방지를 위해 httpOnly는 개발/운영 모두 true 권장
  // 미들웨어나 서버 컴포넌트에서는 httpOnly가 true여도 쿠키를 정상적으로 읽을 수 있습니다.
  const httpOnly = true;
  
  const secure = isLocalhost ? false : true;
  const sameSite = isLocalhost ? "lax" : "none";

  console.log(`[login/callback/route] Environment - isLocalhost:`, isLocalhost);
  console.log(`[login/callback/route] Cookie Strategy - secure: ${secure}, sameSite: ${sameSite}`);

  try {
    res.cookies.set("authToken", token, {
      path: "/",
      httpOnly: httpOnly,
      secure: secure,
      sameSite: sameSite,
      maxAge: 60 * 60, // 1시간 (3600초)
    });
  } catch (cookieError) {
    console.error("🚨 [login/callback/route] 쿠키 설정 중 예외 발생:", cookieError);
    return NextResponse.redirect(new URL("/login?error=cookie_set_failed", req.url));
  }

  return res;
}

export const runtime = 'edge';