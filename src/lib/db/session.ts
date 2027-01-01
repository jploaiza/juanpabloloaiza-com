// Sesión: cookie firmada con HMAC. No guarda datos personales, solo el id y el vencimiento.
export const SESSION_COOKIE = "jpl_session";
export const SESSION_SECONDS = 60 * 60 * 24 * 30;

const encoder = new TextEncoder();

export async function hmac(value: string): Promise<string> {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("AUTH_SECRET debe tener al menos 32 caracteres");
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(value));
  return Buffer.from(signature).toString("base64url");
}

export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function createSessionToken(userId: string, now = Date.now()): Promise<string> {
  const payload = `${userId}.${Math.floor(now / 1000) + SESSION_SECONDS}`;
  return `${payload}.${await hmac(payload)}`;
}

export async function readSessionToken(token: string | undefined, now = Date.now()): Promise<string | null> {
  if (!token) return null;
  const [userId, expires, signature, ...rest] = token.split(".");
  if (!userId || !expires || !signature || rest.length) return null;
  if (!safeEqual(signature, await hmac(`${userId}.${expires}`))) return null;
  return Number(expires) * 1000 > now ? userId : null;
}

export const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};
