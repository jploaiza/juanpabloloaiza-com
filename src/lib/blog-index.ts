/**
 * Índice de artículos publicados para listados, portada, sitemap y relacionados.
 *
 * La descarga completa (con el cuerpo de todos los artículos) es cara en transferencia de
 * Supabase, así que se hace una vez cada 6 h como máximo y se guarda en la caché de datos de
 * Next sin el cuerpo. Las rutas de administración la invalidan al guardar un artículo.
 */
import { unstable_cache } from "next/cache";
import { fetchPublishedPosts } from "@/lib/supabase/blog";
import { anchorFrequency } from "@/lib/internal-links";

export const BLOG_TAG = "blog";

const loadIndex = unstable_cache(
  async () => {
    const full = await fetchPublishedPosts();
    return {
      // Se calculan antes de vaciar el cuerpo: readTime (en toDisplayPost) y la frecuencia de anclas.
      posts: full.map((p) => ({ ...p, content: "" })),
      anchors: Array.from(anchorFrequency(full)),
    };
  },
  ["blog-index-v1"],
  { revalidate: 21600, tags: [BLOG_TAG] },
);

/** Si Supabase falla, lanza (y el error no se guarda en caché). */
export async function getBlogIndex() {
  const { posts, anchors } = await loadIndex();
  return { posts, anchors: new Map(anchors) };
}

/** Artículos publicados sin cuerpo (`content` vacío). Devuelve [] si Supabase falla. */
export async function getPostSummaries() {
  try {
    return (await getBlogIndex()).posts;
  } catch {
    return [];
  }
}
