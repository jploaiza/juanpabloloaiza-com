// @vitest-environment node
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { beforeEach, describe, expect, it } from "vitest";
import { dbClient, publicClient } from "@/lib/db/client";
import { setDriver } from "@/lib/db/driver";
import { createSessionToken, readSessionToken } from "@/lib/db/session";
import { sendCode, verifyCode } from "@/lib/db/users";
import type { Statement } from "@/lib/db/types";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite");

process.env.AUTH_SECRET = "clave-de-prueba-de-al-menos-32-caracteres";

let db: InstanceType<typeof DatabaseSync>;
const run = ({ sql, params }: Statement) => db.prepare(sql).all(...params).map((r: object) => ({ ...r }));

beforeEach(() => {
  db = new DatabaseSync(":memory:");
  db.exec(readFileSync("migration/cloudflare/schema.sql", "utf8"));
  db.exec(readFileSync("migration/cloudflare/triggers.sql", "utf8"));
  setDriver({
    all: async (s) => run(s),
    batch: async (list) => {
      db.exec("BEGIN");
      try {
        const out = list.map(run);
        db.exec("COMMIT");
        return out;
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
  });
});

const admin = dbClient(() => null);
const as = (userId: string) => dbClient(() => ({ userId, isAdmin: false }));

async function student(email: string) {
  let code = "";
  await sendCode(email, { shouldCreateUser: true, data: { full_name: "Ana" } }, async (_to, c) => { code = c; });
  const { user } = await verifyCode(email, code);
  return user!;
}

const post = (slug: string, status: string, tags: string[] = []) =>
  ({ slug, title: slug, status, tags, content: "texto", published_at: "2026-01-02T10:00:00+00:00" });

describe("consultas", () => {
  it("filtra, ordena, cuenta y convierte tipos", async () => {
    await admin.from("blog_posts").insert([post("a", "published", ["x", "y"]), post("b", "draft", ["y"])]);
    const { data, count } = await admin.from("blog_posts").select("slug, tags", { count: "exact" }).contains("tags", ["x"]);
    expect(data).toEqual([{ slug: "a", tags: ["x", "y"] }]);
    expect(count).toBe(1);
    const both = await admin.from("blog_posts").select("slug").overlaps("tags", ["y", "z"]).order("slug", { ascending: false });
    expect(both.data.map((r: { slug: string }) => r.slug)).toEqual(["b", "a"]);
    const since = await admin.from("blog_posts").select("slug").gte("published_at", "2026-01-02T07:00:00-03:00");
    expect(since.data).toHaveLength(2);
    const none = await admin.from("blog_posts").select("*", { count: "exact", head: true }).in("slug", []);
    expect(none).toMatchObject({ data: null, count: 0, error: null });
  });

  it("devuelve single, maybeSingle y el código de duplicado", async () => {
    await admin.from("blog_posts").insert(post("a", "draft"));
    expect((await admin.from("blog_posts").select("id").eq("slug", "no").single()).error?.code).toBe("PGRST116");
    expect(await admin.from("blog_posts").select("id").eq("slug", "no").maybeSingle()).toMatchObject({ data: null, error: null });
    expect((await admin.from("blog_posts").insert(post("a", "draft"))).error?.code).toBe("23505");
  });

  it("upsert conserva las columnas no enviadas", async () => {
    await admin.from("trends_seeds").upsert({ keyword: "k", category: "propia" }, { onConflict: "keyword" });
    await admin.from("trends_seeds").upsert({ keyword: "k", active: false }, { onConflict: "keyword" });
    const { data } = await admin.from("trends_seeds").select("category, active").single();
    expect(data).toEqual({ category: "propia", active: false });
  });

  it("or, not e ilike", async () => {
    await admin.from("calendar_blackouts").insert([
      { date_start: "2026-01-01", date_end: null, reason: "Feriado" },
      { date_start: "2026-01-01", date_end: "2026-01-03" },
      { date_start: "2025-01-01", date_end: "2025-01-02" },
    ]);
    const { data } = await admin.from("calendar_blackouts").select("*").or("date_end.is.null,date_end.gte.2026-01-02");
    expect(data).toHaveLength(2);
    expect((await admin.from("calendar_blackouts").select("*").not("date_end", "is", null)).data).toHaveLength(2);
    expect((await admin.from("calendar_blackouts").select("*").ilike("reason", "%feri%")).data).toHaveLength(1);
  });

  it("no acepta tablas ni columnas inventadas", async () => {
    expect((await admin.from("sqlite_master").select("*")).error?.code).toBe("42P01");
    expect((await admin.from("blog_posts").select("id; DROP TABLE users")).error?.code).toBe("42703");
    expect((await admin.from("blog_posts").select("*").eq('id" OR 1=1 --', "x")).error?.code).toBe("42703");
    expect((await admin.from("blog_posts").delete()).error?.code).toBe("21000");
  });

  it("trae relaciones anidadas", async () => {
    const { data: course } = await admin.from("courses").insert({ slug: "c", title: "Curso" }).select().single();
    const { data: section } = await admin.from("sections").insert({ course_id: course.id, title: "S" }).select().single();
    await admin.from("lessons").insert({ course_id: course.id, section_id: section.id, slug: "l", title: "L" });
    const sections = await admin.from("sections").select("title, lessons(slug, title)");
    expect(sections.data).toEqual([{ title: "S", lessons: [{ slug: "l", title: "L" }] }]);
    const user = await student("ana@example.com");
    await admin.from("enrollments").insert({ user_id: user.id, course_id: course.id });
    const enrollment = await as(user.id).from("enrollments").select("completed_at, courses(title)").single();
    expect(enrollment.data).toEqual({ completed_at: null, courses: { title: "Curso" } });
  });
});

describe("permisos", () => {
  it("el visitante solo ve lo publicado y no accede a datos privados", async () => {
    await admin.from("blog_posts").insert([post("a", "published"), post("b", "draft")]);
    await admin.from("patients").insert({ email: "p@example.com", phone: "1", pack_size: 3, start_date: "2026-01-01", end_date: "2026-02-01", first_name: "P", last_name: "Q" });
    const anon = publicClient();
    expect((await anon.from("blog_posts").select("slug")).data).toEqual([{ slug: "a" }]);
    expect((await anon.from("patients").select("*")).data).toEqual([]);
    expect((await anon.from("patients").delete().eq("first_name", "P").select()).data).toEqual([]);
    expect((await anon.from("blog_posts").insert(post("c", "published"))).error?.code).toBe("42501");
    expect((await admin.from("patients").select("*")).data).toHaveLength(1);
  });

  it("un alumno no puede volverse administrador ni tocar filas ajenas", async () => {
    const ana = await student("ana@example.com");
    const beto = await student("beto@example.com");
    expect((await as(ana.id).from("profiles").update({ role: "admin" }).eq("id", ana.id)).error?.code).toBe("42501");
    await as(ana.id).from("profiles").update({ full_name: "Otro" }).eq("id", beto.id);
    expect((await as(ana.id).from("profiles").select("id")).data).toEqual([{ id: ana.id }]);
    expect((await admin.from("profiles").select("full_name").eq("id", beto.id).single()).data.full_name).toBe("Ana");
  });

  it("el progreso completado no retrocede", async () => {
    const ana = await student("ana@example.com");
    const { data: course } = await admin.from("courses").insert({ slug: "c", title: "C" }).select().single();
    const { data: section } = await admin.from("sections").insert({ course_id: course.id, title: "S" }).select().single();
    const { data: lesson } = await admin.from("lessons").insert({ course_id: course.id, section_id: section.id, slug: "l", title: "L" }).select().single();
    const row = { user_id: ana.id, lesson_id: lesson.id, course_id: course.id };
    const options = { onConflict: "user_id,lesson_id" };
    await as(ana.id).from("lesson_progress").upsert({ ...row, is_completed: true, completed_at: new Date().toISOString() }, options);
    await as(ana.id).from("lesson_progress").upsert({ ...row, is_completed: false, completed_at: null }, options);
    const { data } = await admin.from("lesson_progress").select("is_completed, completed_at").single();
    expect(data.is_completed).toBe(true);
    expect(data.completed_at).not.toBeNull();
  });
});

describe("acceso", () => {
  it("rechaza códigos errados, reutilizados y sesiones alteradas", async () => {
    let code = "";
    await sendCode("z@example.com", { shouldCreateUser: true }, async (_t, c) => { code = c; });
    for (let i = 0; i < 5; i++) expect((await verifyCode("z@example.com", "x")).user).toBeNull();
    expect((await verifyCode("z@example.com", code)).user).toBeNull();
    expect(await sendCode("nadie@example.com", { shouldCreateUser: false }, async () => {})).toMatchObject({ message: "User not found" });
    const token = await createSessionToken("u1");
    expect(await readSessionToken(token)).toBe("u1");
    expect(await readSessionToken(token.replace("u1", "u2"))).toBeNull();
    expect(await readSessionToken(token, Date.now() + 40 * 86_400_000)).toBeNull();
  });
});
