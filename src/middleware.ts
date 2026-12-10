import { NextResponse, type NextRequest } from "next/server";
import {
  GURU_SESSION_COOKIE,
  verifySessionToken,
  type GuruSessionPayload,
} from "@/core/security/session";

// Middleware Edge sangat ringan: hanya berjalan pada rute `/guru/:path*` (hemat kuota Vercel Hobby)
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(GURU_SESSION_COOKIE)?.value;
  const session = await verifySessionToken<GuruSessionPayload>(token);
  const isAuthenticated = Boolean(session && session.kind === "guru");

  if (pathname === "/guru/login") {
    if (isAuthenticated) {
      return NextResponse.redirect(new URL("/guru", request.url));
    }
    return NextResponse.next();
  }

  if (!isAuthenticated) {
    const loginUrl = new URL("/guru/login", request.url);
    if (pathname.startsWith("/guru") && pathname !== "/guru") {
      loginUrl.searchParams.set("next", pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/guru/:path*"],
};
