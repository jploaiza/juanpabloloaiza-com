import { createClient as createNeonSupabaseClient } from "@neon/neon-js/supabase";
import { cookies } from "next/headers";
import { NEON_AUTH_URL, NEON_DATA_API_URL } from "@/lib/neon/config";
import { createServiceClient } from "@/lib/neon/pg";

/**
 * Cliente de datos para RSC y route handlers.
 *
 * Reenvía la cookie de sesión a Neon Auth, de modo que `auth.getUser()` y las
 * consultas con RLS funcionan igual que antes. Sin sesión cae al rol anónimo.
 */
export async function createClient() {
  const cookieStore = await cookies();
  const cookie = cookieStore
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");

  return createNeonSupabaseClient({
    auth: {
      url: NEON_AUTH_URL,
      allowAnonymous: true,
      fetchOptions: {
        headers: cookie ? { Cookie: cookie } : {},
      },
    },
    dataApi: { url: NEON_DATA_API_URL },
  });
}

/**
 * Cliente con privilegios de administrador.
 *
 * Ya no usa `service_role`: se autentica con el usuario de servicio y su JWT.
 * No expone `.auth` (no se usa en el proyecto).
 */
export function createAdminClient() {
  return createServiceClient();
}
