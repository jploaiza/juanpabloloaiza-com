// Usuarios de Academy y códigos de acceso por correo (reemplazan a Supabase Auth).
import { driver } from "./driver";
import { hmac, safeEqual } from "./session";

export type User = { id: string; email: string; user_metadata: Record<string, unknown>; created_at: string };
export type AuthError = { message: string };

const CODE_MINUTES = 10;
const RESEND_SECONDS = 45;
const MAX_ATTEMPTS = 5;
const ADMINS = ["contacto@juanpabloloaiza.com", "jploaiza@gmail.com"];

const normalize = (email: string) => email.trim().toLowerCase();

function toUser(row: Record<string, unknown>): User {
  return {
    id: String(row.id),
    email: String(row.email),
    created_at: String(row.created_at),
    user_metadata: JSON.parse(String(row.user_metadata || "{}")),
  };
}

export async function findUser(column: "id" | "email", value: string): Promise<User | null> {
  const [row] = await driver.all({ sql: `SELECT * FROM users WHERE ${column} = ?`, params: [value] });
  return row ? toUser(row) : null;
}

export async function isAdmin(userId: string): Promise<boolean> {
  const [row] = await driver.all({ sql: "SELECT role FROM profiles WHERE id = ?", params: [userId] });
  return row?.role === "admin";
}

function randomCode(): string {
  // Descartar el tramo alto evita que unos dígitos salgan más que otros
  const buffer = new Uint32Array(1);
  do crypto.getRandomValues(buffer); while (buffer[0] >= 4_200_000_000);
  return String(buffer[0] % 100_000_000).padStart(8, "0");
}

export async function sendCode(
  email: string,
  options: { shouldCreateUser?: boolean; data?: Record<string, unknown> },
  deliver: (to: string, code: string) => Promise<void>
): Promise<AuthError | null> {
  const to = normalize(email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return { message: "Correo no válido" };
  const user = await findUser("email", to);
  if (!user && options.shouldCreateUser === false) return { message: "User not found" };

  const [previous] = await driver.all({ sql: "SELECT sent_at FROM auth_codes WHERE email = ?", params: [to] });
  if (previous && Date.now() - Date.parse(String(previous.sent_at)) < RESEND_SECONDS * 1000) {
    return { message: "Espera unos segundos antes de pedir otro código." };
  }

  const code = randomCode();
  const now = new Date();
  await driver.all({
    sql: `INSERT INTO auth_codes (email, code_hash, user_metadata, create_user, attempts, sent_at, expires_at)
          VALUES (?, ?, ?, ?, 0, ?, ?)
          ON CONFLICT (email) DO UPDATE SET code_hash = excluded.code_hash, user_metadata = excluded.user_metadata,
            create_user = excluded.create_user, attempts = 0, sent_at = excluded.sent_at, expires_at = excluded.expires_at`,
    params: [
      to,
      await hmac(`${to}:${code}`),
      JSON.stringify(options.data ?? {}),
      user ? 0 : 1,
      now.toISOString(),
      new Date(now.getTime() + CODE_MINUTES * 60_000).toISOString(),
    ],
  });
  await deliver(to, code);
  return null;
}

export async function verifyCode(email: string, token: string): Promise<{ user: User | null; error: AuthError | null }> {
  const to = normalize(email);
  const invalid = { user: null, error: { message: "Código incorrecto o expirado" } };

  // El contador sube antes de comparar, así dos intentos simultáneos no lo esquivan
  const [row] = await driver.all({
    sql: "UPDATE auth_codes SET attempts = attempts + 1 WHERE email = ? RETURNING *",
    params: [to],
  });
  if (!row || Number(row.attempts) > MAX_ATTEMPTS || Date.parse(String(row.expires_at)) < Date.now()) return invalid;
  if (!safeEqual(String(row.code_hash), await hmac(`${to}:${token}`))) return invalid;
  await driver.all({ sql: "DELETE FROM auth_codes WHERE email = ?", params: [to] });

  let user = await findUser("email", to);
  if (!user) {
    if (!row.create_user) return invalid;
    const id = crypto.randomUUID();
    const metadata = JSON.parse(String(row.user_metadata || "{}"));
    const name = String(metadata.full_name || to.split("@")[0]).slice(0, 120);
    await driver.batch([
      { sql: "INSERT INTO users (id, email, user_metadata) VALUES (?, ?, ?)", params: [id, to, JSON.stringify(metadata)] },
      {
        sql: "INSERT INTO profiles (id, email, full_name, role, created_at) VALUES (?, ?, ?, ?, ?)",
        params: [id, to, name, ADMINS.includes(to) ? "admin" : "student", new Date().toISOString()],
      },
    ]);
    user = await findUser("id", id);
  }
  return { user, error: null };
}
