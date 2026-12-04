import { NextResponse } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";

/**
 * Crea el perfil del usuario recién registrado.
 *
 * Neon Auth no permite triggers en su esquema (`neon_auth` es del servicio), así
 * que el perfil se crea aquí con el cliente de servicio. No sobrescribe perfiles
 * existentes.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  let fullName = "";
  try {
    const body = (await request.json()) as { full_name?: unknown };
    fullName = String(body?.full_name ?? "").slice(0, 120);
  } catch {
    // cuerpo vacío: se usa el nombre de la sesión o el correo
  }

  const fallbackName =
    fullName ||
    (user.user_metadata?.full_name as string | undefined) ||
    user.email?.split("@")[0] ||
    "Alumno";

  const admin = createAdminClient();
  const { error } = await admin.from("profiles").upsert(
    {
      id: user.id,
      email: user.email,
      full_name: fallbackName,
      role: "student",
    },
    { onConflict: "id", ignoreDuplicates: true }
  );

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
