import { NextResponse, type NextRequest } from "next/server";

/**
 * Edge-level gate: bounce requests without a session cookie away from protected areas early.
 * Real authentication/authorisation (session validity, user status, role permissions,
 * customer data isolation) is enforced server-side in every page, action and route handler.
 */
export function proxy(req: NextRequest) {
  const hasSession = Boolean(req.cookies.get("mc_session")?.value);
  const { pathname } = req.nextUrl;
  if (!hasSession && (pathname.startsWith("/portal") || pathname.startsWith("/admin"))) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = pathname.startsWith("/admin") ? "?staff=1" : "";
    return NextResponse.redirect(url);
  }
  const res = NextResponse.next();
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (pathname.startsWith("/portal") || pathname.startsWith("/admin")) res.headers.set("Cache-Control", "no-store");
  return res;
}

export const config = { matcher: ["/((?!_next/static|_next/image|images|favicon.ico).*)"] };
