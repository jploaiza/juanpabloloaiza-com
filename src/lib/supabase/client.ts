// Cliente del navegador: las consultas viajan a /api/db, que aplica los permisos del visitante.
import { QueryBuilder } from "@/lib/db/builder";
import type { Result } from "@/lib/db/types";

async function post(url: string, body: unknown) {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    return await response.json();
  } catch (error) {
    const message = error instanceof Error ? error.message : "Sin conexión";
    return { data: null, error: { message, code: "NETWORK", details: "", hint: "" }, count: null, status: 0 };
  }
}

type AuthReply = { data: { user: { id: string; email: string } | null }; error: { message: string } | null };

async function auth(action: string, body: unknown = {}): Promise<AuthReply> {
  const reply = await post(`/api/auth/${action}`, body);
  return { data: reply.data ?? { user: null }, error: reply.error ?? null };
}

export function createClient() {
  return {
    from<T = any[]>(table: string) { // eslint-disable-line @typescript-eslint/no-explicit-any
      return new QueryBuilder<T>(table, (state) => post("/api/db", state) as Promise<Result>);
    },
    auth: {
      async getUser() {
        const reply = await auth("user");
        return { data: { user: reply.data?.user ?? null }, error: reply.error };
      },
      signInWithOtp: (input: { email: string; options?: { shouldCreateUser?: boolean; data?: Record<string, unknown>; emailRedirectTo?: string } }) =>
        auth("send-code", input),
      verifyOtp: (input: { email: string; token: string; type: "email" }) => auth("verify-code", input),
      signOut: () => auth("sign-out"),
      // El acceso es solo con código por correo: no existen contraseñas que cambiar
      async updateUser(_input: { password?: string }) {
        return { data: null, error: { message: "El acceso es con código por correo; no se usan contraseñas." } };
      },
    },
  };
}
