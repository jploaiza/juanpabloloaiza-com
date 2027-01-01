import { NextResponse, type NextRequest } from "next/server";
import { readSessionToken, SESSION_COOKIE } from "@/lib/db/session";
import { findUser, isAdmin } from "@/lib/db/users";

export async function updateSession(request: NextRequest) {
  const id = await readSessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  const user = id ? await findUser("id", id) : null;
  const path = request.nextUrl.pathname;

  // Public academy routes (no auth required)
  const publicAcademyRoutes = ["/academy", "/academy/login", "/academy/register"];
  const isPublicAcademy =
    publicAcademyRoutes.includes(path) ||
    path.startsWith("/academy/certificate/") ||
    path.startsWith("/academy/auth/");

  if (path.startsWith("/academy") && !isPublicAcademy && !user) {
    const loginUrl = new URL("/academy/login", request.url);
    loginUrl.searchParams.set("redirect", path);
    return NextResponse.redirect(loginUrl);
  }

  // Redirect legacy /admin/* to /academy/admin (always, auth checked there)
  if (path.startsWith("/admin")) {
    return NextResponse.redirect(new URL("/academy/admin", request.url));
  }

  // Admin guard
  if (path.startsWith("/academy/admin") && user && !(await isAdmin(user.id))) {
    return NextResponse.redirect(new URL("/academy/dashboard", request.url));
  }

  // Redirect logged-in users away from login/register
  if (user && (path === "/academy/login" || path === "/academy/register")) {
    return NextResponse.redirect(new URL("/academy/dashboard", request.url));
  }

  return NextResponse.next({ request });
}
