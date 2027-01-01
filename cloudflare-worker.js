// Envuelve el Worker de OpenNext: caché de páginas públicas y tareas programadas (antes en vercel.json).
import { WorkerEntrypoint } from "cloudflare:workers";
import handler from "./.open-next/worker.js";
export { DOQueueHandler } from "./.open-next/worker.js";

const JOBS = {
  "0 14 * * MON": "/api/cron/weekly-reminders",
  "0 13 * * *": "/api/cron/expiry-check",
  "0 10 * * *": "/api/cron/newsletter-dispatch",
  "0 14 * * *": "/api/cron/newsletter-reengagement",
};

// Lista cerrada: solo páginas iguales para todos los visitantes. Panel, Academy y API quedan fuera.
const PUBLIC_PAGE = /^\/(|blog(\/(tema\/)?[a-z0-9-]+)?|agenda|entrevista|sitemap\.xml)$/;

function isCacheable(request) {
  if (request.method !== "GET" && request.method !== "HEAD") return false;
  // Las revalidaciones de Next y el modo borrador deben llegar siempre a la aplicación
  if (request.headers.has("x-prerender-revalidate")) return false;
  if ((request.headers.get("cookie") ?? "").includes("__prerender_bypass")) return false;
  return PUBLIC_PAGE.test(new URL(request.url).pathname);
}

// Punto de entrada con Workers Cache delante (ver "exports" en wrangler.jsonc):
// un acierto de caché no ejecuta este código, así que no gasta CPU.
export class Cached extends WorkerEntrypoint {
  async fetch(request) {
    const response = await handler.fetch(request, this.env, this.ctx);
    const headers = new Headers(response.headers);
    // /blog es dinámica solo por ?page (que forma parte de la clave): su contenido es igual para todos
    const isBlogList = new URL(request.url).pathname === "/blog";
    const shareable =
      response.status === 200 &&
      !headers.has("set-cookie") &&
      (isBlogList || !/private|no-store/i.test(headers.get("cache-control") ?? ""));
    headers.set("cloudflare-cdn-cache-control", shareable ? "max-age=3600, stale-while-revalidate=86400" : "no-store");
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  }

  // La purga solo afecta al punto de entrada que la llama, por eso vive aquí
  async purge() {
    await this.ctx.cache.purge({ purgeEverything: true });
  }
}

export default {
  async fetch(request, env, ctx) {
    if (isCacheable(request)) return ctx.exports.Cached.fetch(request);
    const response = await handler.fetch(request, env, ctx);
    // Un cambio hecho desde el panel se ve de inmediato en las páginas públicas
    const { pathname } = new URL(request.url);
    if (request.method !== "GET" && request.method !== "HEAD" && pathname.startsWith("/api/admin/") && response.ok) {
      ctx.waitUntil(ctx.exports.Cached.purge());
    }
    return response;
  },
  async scheduled(event, env, ctx) {
    const path = JOBS[event.cron];
    // Sin CRON_ENABLED no se envía nada: evita duplicar correos mientras Vercel siga activo
    if (!path || env.CRON_ENABLED !== "true") return;
    const request = new Request(`https://www.juanpabloloaiza.com${path}`, {
      headers: { authorization: `Bearer ${env.CRON_SECRET}` },
    });
    const response = await handler.fetch(request, env, ctx);
    console.log("cron", path, response.status);
  },
};
