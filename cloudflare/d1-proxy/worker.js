// Puente entre la web (Vercel) y D1. Ejecuta SQL solo si llega la clave compartida:
// quien la tenga accede a toda la base, igual que con la service role key.
const digest = (value) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));

async function authorized(request, secret) {
  if (!secret || secret.length < 32) return false; // sin clave configurada no entra nadie
  const sent = request.headers.get("authorization") ?? "";
  return crypto.subtle.timingSafeEqual(await digest(sent), await digest(`Bearer ${secret}`));
}

const worker = {
  async fetch(request, env) {
    if (request.method !== "POST" || !(await authorized(request, env.PROXY_SECRET))) {
      return new Response("Not found", { status: 404 });
    }
    try {
      const { statements } = await request.json();
      const prepared = statements.map((s) => env.DB.prepare(s.sql).bind(...s.params));
      // batch() es una transacción: se aplica todo o nada
      const results = await env.DB.batch(prepared);
      return Response.json({ results: results.map((r) => r.results) });
    } catch (error) {
      return Response.json({ error: String(error?.message ?? error) }, { status: 400 });
    }
  },
};

export default worker;
