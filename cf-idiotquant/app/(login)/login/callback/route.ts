import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token");
  
  if (!token) {
    return NextResponse.redirect(new URL("/login?error=missing_token", req.url));
  }

  const res = NextResponse.redirect(new URL("/user", req.url));

  const isLocalhost = req.nextUrl.hostname === "localhost" || req.nextUrl.hostname === "127.0.0.1";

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
      maxAge: 60 * 60,
    });
  } catch (cookieError) {
    console.error("🚨 [login/callback/route] 쿠키 설정 중 예외 발생:", cookieError);
    return NextResponse.redirect(new URL("/login?error=cookie_set_failed", req.url));
  }

  return res;
}

export const runtime = 'edge';