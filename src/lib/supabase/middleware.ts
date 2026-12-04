/**
 * Sesión en el middleware.
 *
 * La comprobación de autenticación vive en cada layout/página (que sí puede
 * consultar la base). Aquí solo se resuelve el redirect heredado de /admin.
 * Se evita consultar la base en el runtime Edge del middleware.
 */
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  const path = request.nextUrl.pathname;

  if (path.startsWith("/admin")) {
    return NextResponse.redirect(new URL("/academy/admin", request.url));
  }

  return NextResponse.next({ request });
}
