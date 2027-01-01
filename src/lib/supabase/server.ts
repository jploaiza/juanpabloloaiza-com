// Mismo nombre y forma que antes (cuando usaba Supabase) para no tocar quien lo importa.
import { cookies } from "next/headers";
import { dbClient } from "@/lib/db/client";
import { readSessionToken, SESSION_COOKIE } from "@/lib/db/session";
import { findUser, isAdmin, type User } from "@/lib/db/users";
import type { Actor } from "@/lib/db/types";

export async function createClient() {
  const cookieStore = await cookies();
  let current: Promise<User | null> | null = null;
  let actor: Promise<Actor> | null = null;

  const user = () =>
    (current ??= readSessionToken(cookieStore.get(SESSION_COOKIE)?.value).then((id) =>
      id ? findUser("id", id) : null
    ));
  const who = () =>
    (actor ??= user().then(async (u) => ({ userId: u?.id ?? null, isAdmin: u ? await isAdmin(u.id) : false })));

  return {
    ...dbClient(who),
    auth: {
      async getUser() {
        return { data: { user: await user() }, error: null };
      },
      async signOut() {
        cookieStore.delete(SESSION_COOKIE);
        current = actor = null;
        return { error: null };
      },
    },
  };
}

/** Sin restricciones: usar solo después de comprobar permisos. */
export function createAdminClient() {
  return dbClient(() => null);
}
