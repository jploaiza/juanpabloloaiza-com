/**
 * Instancia única de Neon Auth para el servidor (RSC, route handlers y middleware).
 *
 * Requiere `NEON_AUTH_COOKIE_SECRET` (>= 32 caracteres) para firmar la cookie de
 * sesión. El handler HTTP se monta en `src/app/api/auth/[...path]/route.ts`.
 */
import { createNeonAuth } from "@neon/neon-js/auth/next/server";
import { NEON_AUTH_COOKIE_SECRET, NEON_AUTH_URL } from "@/lib/neon/config";

export const auth = createNeonAuth({
  baseUrl: NEON_AUTH_URL,
  cookies: {
    secret: NEON_AUTH_COOKIE_SECRET,
    sessionDataTtl: 300,
  },
});
