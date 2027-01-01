// Réplica de las políticas RLS de Postgres. Se aplican solo a las consultas hechas
// "como el visitante" (createClient); createAdminClient no las usa.
//
// Diferencias deliberadas respecto de Supabase, todas más estrictas:
//  - profiles: el usuario solo puede cambiar sus datos de contacto (no su rol).
//  - newsletter_subscribers: la lista la lee solo un administrador.
//  - lesson_progress/notes: siguen limitadas a las filas propias.
import type { Actor, QueryState, SqlValue } from "./types";

export type Restriction = { sql: string; params: SqlValue[] };
type Verdict = true | false | Restriction;

const own = (userId: string, col = "user_id"): Restriction => ({ sql: `"${col}" = ?`, params: [userId] });
const enrolled = (userId: string): Restriction => ({
  sql: `"course_id" IN (SELECT course_id FROM enrollments WHERE user_id = ?)`,
  params: [userId],
});

const PROFILE_EDITABLE = new Set(["full_name", "phone", "avatar_url"]);

function read(table: string, userId: string | null): Verdict {
  switch (table) {
    case "blog_posts": return { sql: `"status" = 'published'`, params: [] };
    case "courses": return { sql: `"is_published" = 1`, params: [] };
    case "lessons": return { sql: `"is_published" = 1`, params: [] };
    case "forms": return { sql: `"status" = 'published'`, params: [] };
    case "sections":
    case "certificates": return true;
    case "profiles": return userId ? own(userId, "id") : false;
    case "enrollments":
    case "lesson_progress":
    case "notes":
    case "google_calendar_tokens": return userId ? own(userId) : false;
    case "questions": return userId ? enrolled(userId) : false;
    default: return false;
  }
}

/** Filtro que se agrega a las lecturas, y a las filas que un update o delete puede tocar. */
export function rowRestriction(actor: Actor, table: string, action: QueryState["action"]): Verdict {
  if (!actor || actor.isAdmin) return true;
  const { userId } = actor;
  if (action === "select") return read(table, userId);
  if (!userId) return false;
  if (action === "update" && table === "profiles") return own(userId, "id");
  if (["lesson_progress", "notes", "google_calendar_tokens"].includes(table)) return own(userId);
  return false;
}

/** ¿Puede el actor escribir estos valores? Equivale al WITH CHECK de Postgres. */
export function canWrite(
  actor: Actor,
  table: string,
  action: "insert" | "update" | "upsert",
  row: Record<string, unknown>,
  isEnrolled: (courseId: string) => boolean
): boolean {
  if (!actor || actor.isAdmin) return true;
  const { userId } = actor;

  if (table === "events") return row.user_id == null || row.user_id === userId;
  if (table === "page_views") return action === "insert";
  if (table === "newsletter_subscribers") return action === "insert" && !userId;
  if (!userId) return false;

  switch (table) {
    case "profiles":
      return action === "update" && Object.keys(row).every((k) => PROFILE_EDITABLE.has(k));
    case "enrollments":
      return action !== "update" && row.user_id === userId;
    case "lesson_progress":
    case "notes":
    case "google_calendar_tokens":
      return action === "update" ? row.user_id === undefined || row.user_id === userId : row.user_id === userId;
    case "questions":
      return action === "insert" && row.user_id === userId && isEnrolled(String(row.course_id)) &&
        row.answer == null && row.answered_by == null;
    default:
      return false;
  }
}
