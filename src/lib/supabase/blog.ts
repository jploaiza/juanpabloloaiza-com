import { unstable_cache } from "next/cache";
import { createAnonClient } from "@/lib/neon/pg";
import { SITE_URL } from "@/lib/site";

export type SupabasePost = {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  content: string;
  featured_image_url: string | null;
  tags: string[] | null;
  status: "draft" | "published";
  seo_title: string | null;
  seo_description: string | null;
  published_at: string | null;
  created_at: string;
};

/**
 * Tag de cache compartido. El admin lo invalida con revalidateTag() al crear,
 * editar o borrar un post, así los cambios se ven al instante sin esperar la hora.
 */
export const BLOG_CACHE_TAG = "blog-posts";

/**
 * El listado del blog pesa ~650 kB (97 artículos con su contenido completo).
 * Antes se descargaba en cada visita a /blog, en cada regeneración de cada página
 * de tema y en cada artículo rastreado: ~440 descargas diarias ≈ 300 MB/día de
 * egress de Supabase. Con este cache se descarga una vez por hora.
 */
const BLOG_REVALIDATE_SECONDS = 3600;

const POST_COLUMNS =
  "id, slug, title, excerpt, content, featured_image_url, tags, status, seo_title, seo_description, published_at, created_at";

function wordCount(text: string): number {
  return text.trim().split(/\s+/).length;
}

function computeReadTime(content: string): string {
  const words = wordCount(content);
  const minutes = Math.max(1, Math.round(words / 200));
  return `${minutes} min`;
}

/** Convert a Supabase post to the shape expected by blog UI components */
export function toDisplayPost(p: SupabasePost) {
  const category = p.tags?.[0] ?? "General";
  return {
    id: p.id,
    title: p.title,
    excerpt: p.excerpt ?? "",
    content: p.content,
    readTime: computeReadTime(p.content),
    category,
    image: "bg-gradient-to-br from-indigo-600 to-purple-900",
    imageUrl: p.featured_image_url ?? undefined,
    slug: p.slug,
    date: p.published_at ?? p.created_at,
    author: "Juan Pablo Loaiza",
    url: `${SITE_URL}/blog/${p.slug}`,
    tags: p.tags ?? [],
    seoTitle: p.seo_title?.trim() || undefined,
    seoDescription: p.seo_description?.trim() || undefined,
  };
}

function anonClient() {
  return createAnonClient();
}

async function fetchAllPublishedPosts() {
  const supabase = anonClient();
  const { data } = await supabase
    .from("blog_posts")
    .select(POST_COLUMNS)
    .eq("status", "published")
    .order("published_at", { ascending: false });

  return (data ?? []).map((p) => toDisplayPost(p as SupabasePost));
}

export const getAllPublishedPosts = unstable_cache(
  fetchAllPublishedPosts,
  ["blog:published-posts"],
  { revalidate: BLOG_REVALIDATE_SECONDS, tags: [BLOG_CACHE_TAG] }
);

async function fetchPublishedPostBySlug(slug: string) {
  const supabase = anonClient();
  const { data } = await supabase
    .from("blog_posts")
    .select(POST_COLUMNS)
    .eq("status", "published")
    .eq("slug", slug)
    .single();

  return data ? toDisplayPost(data as SupabasePost) : null;
}

export const getPublishedPostBySlug = unstable_cache(
  fetchPublishedPostBySlug,
  ["blog:post-by-slug"],
  { revalidate: BLOG_REVALIDATE_SECONDS, tags: [BLOG_CACHE_TAG] }
);

async function fetchAllPublishedSlugs(): Promise<string[]> {
  const supabase = anonClient();
  const { data } = await supabase
    .from("blog_posts")
    .select("slug")
    .eq("status", "published");
  return (data ?? []).map((p) => p.slug as string);
}

export const getAllPublishedSlugs = unstable_cache(
  fetchAllPublishedSlugs,
  ["blog:published-slugs"],
  { revalidate: BLOG_REVALIDATE_SECONDS, tags: [BLOG_CACHE_TAG] }
);
