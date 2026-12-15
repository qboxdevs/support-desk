import { NextResponse, type NextRequest } from "next/server";

// Optimistic check only: real session validation happens on the server in
// every page and action. This just saves a round trip for signed-out visitors.
const PUBLIC_PATHS = ["/login", "/setup", "/api/health", "/api/branding/logo"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return NextResponse.next();
  }
  const token = request.cookies.get("abeo_session")?.value;
  if (!token) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  // Keep the cookie alive while the agent is active; the server-side session
  // record has its own sliding expiry and is the source of truth.
  const response = NextResponse.next();
  response.cookies.set("abeo_session", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: (process.env.APP_URL ?? "").startsWith("https://"),
    path: "/",
    maxAge: 14 * 24 * 60 * 60,
  });
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
