/**
 * Obtención de JWT para la Data API.
 *
 * Neon Auth (Better Auth + plugin JWT) emite el token en `GET {auth}/token`,
 * autenticado con la cookie de sesión. No existe `service_role`: el cliente
 * "admin" inicia sesión con un usuario de servicio cuyo perfil tiene
 * `role = 'admin'` y usa su JWT.
 */
import { cookies } from "next/headers";
import {
  NEON_AUTH_URL,
  NEON_SERVICE_EMAIL,
  NEON_SERVICE_PASSWORD,
  SITE_ORIGIN,
} from "./config";

let serviceCache: { token: string; exp: number } | null = null;

function jwtExp(jwt: string): number {
  try {
    const payload = JSON.parse(
      Buffer.from(jwt.split(".")[1] ?? "", "base64url").toString()
    );
    return typeof payload.exp === "number" ? payload.exp * 1000 : 0;
  } catch {
    return 0;
  }
}

async function tokenFromCookieHeader(cookie: string): Promise<string | null> {
  if (!cookie) return null;
  const res = await fetch(`${NEON_AUTH_URL}/token`, {
    headers: { cookie },
    cache: "no-store",
  });
  if (!res.ok) return null;
  const body = (await res.json().catch(() => null)) as { token?: string } | null;
  return body?.token ?? null;
}

/** JWT del usuario de la petición actual, o `null` si no hay sesión. */
export async function getUserToken(): Promise<string | null> {
  const store = await cookies();
  const cookie = store
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");
  return tokenFromCookieHeader(cookie);
}

/** JWT del usuario de servicio (equivalente al antiguo service_role). */
export async function getServiceToken(): Promise<string | null> {
  if (serviceCache && serviceCache.exp - Date.now() > 120_000) {
    return serviceCache.token;
  }
  if (!NEON_SERVICE_EMAIL || !NEON_SERVICE_PASSWORD) return null;

  const res = await fetch(`${NEON_AUTH_URL}/sign-in/email`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: SITE_ORIGIN },
    body: JSON.stringify({
      email: NEON_SERVICE_EMAIL,
      password: NEON_SERVICE_PASSWORD,
    }),
    cache: "no-store",
  });
  if (!res.ok) return null;

  const setCookies =
    typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
  const cookie = setCookies.map((c) => c.split(";")[0]).join("; ");
  const token = await tokenFromCookieHeader(cookie);
  if (!token) return null;

  serviceCache = { token, exp: jwtExp(token) };
  return token;
}
