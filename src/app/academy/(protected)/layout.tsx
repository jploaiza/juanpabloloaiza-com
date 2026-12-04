import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/**
 * Guarda común de las rutas privadas de Academy.
 *
 * - Sin sesión → login.
 * - Con contraseña temporal pendiente → pantalla de cambio obligatorio.
 */
export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/academy/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("must_change_password")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.must_change_password) redirect("/academy/cambiar-contrasena");

  return <>{children}</>;
}
