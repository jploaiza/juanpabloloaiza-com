import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { sameOrigin } from "@/lib/db/same-origin";
import type { QueryState } from "@/lib/db/types";

const ACTIONS = ["select", "insert", "update", "upsert", "delete"];

// Consultas del navegador. createClient() aplica los permisos según la sesión.
export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: { message: "Origen no permitido" } }, { status: 403 });
  const state = (await request.json().catch(() => null)) as QueryState | null;
  if (
    !state || typeof state.table !== "string" || !ACTIONS.includes(state.action) ||
    !Array.isArray(state.filters) || !Array.isArray(state.order) ||
    (state.values !== undefined && (!Array.isArray(state.values) || state.values.length > 100))
  ) {
    return NextResponse.json({ error: { message: "Consulta no válida" } }, { status: 400 });
  }

  const supabase = await createClient();
  const query = supabase.from(state.table);
  Object.assign((query as unknown as { state: QueryState }).state, state);
  const result = await query;
  // El detalle de un error interno no sale al navegador
  if (result.status >= 500) result.error!.message = "Error interno";
  return NextResponse.json(result, { status: result.status === 201 ? 201 : result.error ? result.status : 200 });
}
