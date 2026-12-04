"use client";

import { createClient as createNeonSupabaseClient } from "@neon/neon-js/supabase";
import { NEON_AUTH_PROXY_PATH, NEON_DATA_API_URL_PUBLIC } from "@/lib/neon/config";

/**
 * Cliente para componentes del navegador.
 *
 * La autenticación pasa por `/api/auth` (mismo origen), así la cookie de sesión
 * es de primera parte. La API es compatible con la de Supabase.
 */
export function createClient() {
  const authUrl =
    typeof window === "undefined"
      ? NEON_AUTH_PROXY_PATH
      : `${window.location.origin}${NEON_AUTH_PROXY_PATH}`;

  return createNeonSupabaseClient({
    auth: { url: authUrl, allowAnonymous: true },
    dataApi: { url: NEON_DATA_API_URL_PUBLIC },
  });
}

export async function changePassword(currentPassword: string, newPassword: string) {
  const response = await fetch(`${NEON_AUTH_PROXY_PATH}/change-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  return response.ok;
}
