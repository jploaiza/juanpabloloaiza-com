/**
 * Configuración central de Neon (Auth + Data API).
 *
 * `DATABASE_URL` (cadena del pooler) solo se usa para SQL directo: scripts de
 * migración y mantenimiento. La aplicación habla con la Data API (PostgREST) y
 * con Neon Auth por HTTP.
 */

/** URL del servicio de autenticación (Neon Auth / Better Auth). Solo servidor. */
export const NEON_AUTH_URL = process.env.NEON_AUTH_BASE_URL ?? "";

/** URL de la Data API (PostgREST). */
export const NEON_DATA_API_URL = process.env.NEON_DATA_API_URL ?? "";

/** Variante pública de la Data API para el bundle del navegador. */
export const NEON_DATA_API_URL_PUBLIC =
  process.env.NEXT_PUBLIC_NEON_DATA_API_URL ?? NEON_DATA_API_URL;

/** Ruta del proxy de auth en el propio dominio (cookies de primera parte). */
export const NEON_AUTH_PROXY_PATH = "/api/auth";

/** Secreto para firmar las cookies de sesión de Neon Auth (>= 32 caracteres). */
export const NEON_AUTH_COOKIE_SECRET = process.env.NEON_AUTH_COOKIE_SECRET ?? "";

/** Origen que se envía a Neon Auth en llamadas servidor→servidor (debe estar autorizado). */
export const SITE_ORIGIN =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://juanpabloloaiza.com";

/** Usuario de servicio que sustituye al `service_role` de Supabase. */
export const NEON_SERVICE_EMAIL = process.env.NEON_SERVICE_EMAIL ?? "";
export const NEON_SERVICE_PASSWORD = process.env.NEON_SERVICE_PASSWORD ?? "";

export function assertNeonServerConfig() {
  if (!NEON_AUTH_URL) throw new Error("Falta NEON_AUTH_BASE_URL");
  if (!NEON_DATA_API_URL) throw new Error("Falta NEON_DATA_API_URL");
  if (NEON_AUTH_COOKIE_SECRET.length < 32) {
    throw new Error("NEON_AUTH_COOKIE_SECRET debe tener al menos 32 caracteres");
  }
}
