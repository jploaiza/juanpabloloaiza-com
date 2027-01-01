// Cliente de servidor con la misma forma que el de supabase-js.
import { QueryBuilder } from "./builder";
import { driver } from "./driver";
import { execute } from "./execute";
import type { Actor } from "./types";

export function dbClient(actor: () => Promise<Actor> | Actor) {
  return {
    from<T = any[]>(table: string) { // eslint-disable-line @typescript-eslint/no-explicit-any
      return new QueryBuilder<T>(table, async (state) => execute(driver, await actor(), state));
    },
  };
}

export type DbClient = ReturnType<typeof dbClient>;

/** Visitante anónimo: solo ve lo publicado. */
export const publicClient = () => dbClient(() => ({ userId: null, isAdmin: false }));
