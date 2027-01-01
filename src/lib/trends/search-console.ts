// Llama a la API REST directamente: la librería `googleapis` pesaba ~12 MB y el Worker
// superaba el límite de CPU al arrancar en Cloudflare.
import { createSign } from "node:crypto";

export interface GscRow {
  query: string;
  country: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

const TOKEN_URL = "https://oauth2.googleapis.com/token";

const base64url = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

function tokenRequest(): URLSearchParams | null {
  const refreshToken = process.env.GOOGLE_OAUTH_REFRESH_TOKEN;
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;

  if (refreshToken && clientId && clientSecret) {
    return new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
    });
  }

  // Fallback: service account JWT (only works if account is added to GSC)
  const email = process.env.GOOGLE_SA_EMAIL ?? "";
  const key = (process.env.GOOGLE_SA_PRIVATE_KEY ?? "").replace(/\\n/g, "\n");
  if (!email || !key) return null;

  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${base64url({ alg: "RS256", typ: "JWT" })}.${base64url({
    iss: email,
    scope: "https://www.googleapis.com/auth/webmasters.readonly",
    aud: TOKEN_URL,
    iat: now,
    exp: now + 3600,
  })}`;
  const signature = createSign("RSA-SHA256").update(unsigned).sign(key, "base64url");

  return new URLSearchParams({
    grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
    assertion: `${unsigned}.${signature}`,
  });
}

export async function fetchTopQueries(opts: {
  startDate: string;
  endDate: string;
  country?: string;
}): Promise<GscRow[]> {
  const siteUrl = process.env.GSC_SITE_URL ?? "";
  if (!siteUrl) return [];

  try {
    const body = tokenRequest();
    if (!body) return [];

    const tokenRes = await fetch(TOKEN_URL, { method: "POST", body });
    if (!tokenRes.ok) throw new Error(`token ${tokenRes.status}`);
    const { access_token } = (await tokenRes.json()) as { access_token: string };

    const res = await fetch(
      `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${access_token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          startDate: opts.startDate,
          endDate: opts.endDate,
          dimensions: ["query", "country"],
          rowLimit: 5000,
          ...(opts.country ? { dimensionFilterGroups: [{ filters: [{ dimension: "country", expression: opts.country, operator: "equals" }] }] } : {}),
        }),
      },
    );
    if (!res.ok) throw new Error(`searchAnalytics ${res.status}`);
    const data = (await res.json()) as {
      rows?: { keys?: string[]; clicks?: number; impressions?: number; ctr?: number; position?: number }[];
    };

    return (data.rows ?? []).map((r) => ({
      query: r.keys?.[0] ?? "",
      country: r.keys?.[1] ?? "all",
      clicks: r.clicks ?? 0,
      impressions: r.impressions ?? 0,
      ctr: r.ctr ?? 0,
      position: r.position ?? 0,
    }));
  } catch (err) {
    console.error("[GSC] fetchTopQueries:", err instanceof Error ? err.message : String(err));
    return [];
  }
}

export function getStrikingDistanceQueries(rows: GscRow[]): GscRow[] {
  return rows.filter((r) => r.impressions >= 30 && r.position >= 8 && r.position <= 30);
}
