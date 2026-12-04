/**
 * Clientes de datos sobre la Data API de Neon.
 *
 * `createAnonClient` habla como el rol `anonymous` (contenido público).
 * `createServiceClient` habla con el JWT del usuario de servicio (rol `admin`
 * en `public.profiles`), que sustituye al `service_role` de Supabase.
 */
import { createClient } from "@neon/neon-js";
import { NEON_AUTH_URL, NEON_DATA_API_URL } from "./config";
import { getServiceToken } from "./tokens";

export function createAnonClient() {
  return createClient({
    auth: { url: NEON_AUTH_URL, allowAnonymous: true },
    dataApi: { url: NEON_DATA_API_URL },
  });
}

export function createServiceClient() {
  return createClient({
    dataApi: {
      url: NEON_DATA_API_URL,
      getToken: getServiceToken,
    },
  });
}
