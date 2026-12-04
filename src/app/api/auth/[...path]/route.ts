/**
 * Proxy de autenticación de Neon Auth.
 *
 * El cliente del navegador habla con `/api/auth/*`; este handler reenvía a Neon
 * Auth y gestiona la cookie de sesión firmada en el dominio del sitio.
 */
import { auth } from "@/lib/neon/auth";

export const { GET, POST } = auth.handler();
