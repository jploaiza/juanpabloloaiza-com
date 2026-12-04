/**
 * GET /api/calendar/callback
 *
 * Maneja el retorno de Google OAuth2.
 * Intercambia el código por tokens y los guarda en Neon.
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { CALENDAR_SETTINGS_PATH, exchangeCodeForTokens, getCalendarOrigin, getCalendarReturnTo, getRedirectUri } from "@/lib/google-calendar";

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const code = searchParams.get("code");
  const stateParam = searchParams.get("state");
  let returnTo = CALENDAR_SETTINGS_PATH;
  let verifiedState = false;
  const returnToCalendar = (error?: string, signIn = false) => {
    const url = new URL(returnTo, getCalendarOrigin(req));
    url.searchParams.delete("gcal_error");
    url.searchParams.delete("gcal_connected");
    if (error) url.searchParams.set("gcal_error", error);
    else url.searchParams.set("gcal_connected", "1");
    const loginUrl = new URL("/academy/login", url);
    loginUrl.searchParams.set("redirect", `${url.pathname}${url.search}`);
    const response = NextResponse.redirect(signIn ? loginUrl : url);
    if (verifiedState) response.cookies.delete("gcal_oauth_csrf");
    return response;
  };

  if (!stateParam) return returnToCalendar("state_mismatch");

  let userId: unknown;
  try {
    const decoded = JSON.parse(Buffer.from(stateParam, "base64url").toString());
    const storedCsrf = req.cookies.get("gcal_oauth_csrf")?.value;
    if (!storedCsrf || storedCsrf !== decoded.csrf) {
      return returnToCalendar("state_mismatch");
    }
    verifiedState = true;
    returnTo = getCalendarReturnTo(decoded.returnTo);
    userId = decoded.userId;
  } catch {
    return returnToCalendar("state_mismatch");
  }
  if (searchParams.has("error")) return returnToCalendar("google_denied");
  if (!code) return returnToCalendar("state_mismatch");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return returnToCalendar("session_expired", true);
  if (user.id !== userId) return returnToCalendar("session_changed");
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "admin") return returnToCalendar("session_changed");

  const redirectUri = getRedirectUri(req);
  let tokens;
  try {
    tokens = await exchangeCodeForTokens(code, redirectUri);
  } catch {
    return returnToCalendar("exchange_failed");
  }
  if (!tokens.refresh_token) return returnToCalendar("consent_required");

  const adminSb = await createAdminClient();
  const expiresAt = new Date(Date.now() + tokens.expires_in * 1000).toISOString();
  const { data: previous, error: readError } = await adminSb
    .from("google_calendar_tokens")
    .select("calendar_id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (readError) {
    console.error("[calendar:callback] lookup", readError.code);
    return returnToCalendar("save_failed");
  }
  const { error: dbErr } = await adminSb
    .from("google_calendar_tokens")
    .upsert(
      {
        user_id: user.id,
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        expires_at: expiresAt,
        calendar_id: previous?.calendar_id ?? "primary",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );

  if (dbErr) {
    console.error("[calendar:callback] upsert", dbErr.code);
    return returnToCalendar("save_failed");
  }

  return returnToCalendar();
}
