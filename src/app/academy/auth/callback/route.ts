import { NextResponse } from "next/server";

// Supabase usaba esta ruta para sus enlaces de acceso. Ahora se entra con código por correo,
// así que un enlace antiguo que llegue aquí va a la pantalla de acceso.
export async function GET(request: Request) {
  return NextResponse.redirect(new URL("/academy/login", request.url));
}
