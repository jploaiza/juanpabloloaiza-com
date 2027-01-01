import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { deliverCode } from "@/lib/db/auth-email";
import { sameOrigin } from "@/lib/db/same-origin";
import { cookieOptions, createSessionToken, SESSION_COOKIE, SESSION_SECONDS } from "@/lib/db/session";
import { sendCode, verifyCode } from "@/lib/db/users";
import { createClient } from "@/lib/supabase/server";

const reply = (error: { message: string } | null, data: unknown = null) => NextResponse.json({ data, error });

export async function POST(request: Request, { params }: { params: Promise<{ action: string }> }) {
  if (!sameOrigin(request)) return NextResponse.json({ error: { message: "Origen no permitido" } }, { status: 403 });
  const { action } = await params;
  const body = await request.json().catch(() => ({}));

  try {
    if (action === "send-code") {
      return reply(await sendCode(String(body.email ?? ""), body.options ?? {}, deliverCode));
    }
    if (action === "verify-code") {
      const { user, error } = await verifyCode(String(body.email ?? ""), String(body.token ?? ""));
      if (user) {
        (await cookies()).set(SESSION_COOKIE, await createSessionToken(user.id), { ...cookieOptions, maxAge: SESSION_SECONDS });
      }
      return reply(error, { user });
    }
    const supabase = await createClient();
    if (action === "user") {
      const { data } = await supabase.auth.getUser();
      return reply(null, data);
    }
    if (action === "sign-out") return reply((await supabase.auth.signOut()).error);
    return NextResponse.json({ error: { message: "No encontrado" } }, { status: 404 });
  } catch (error) {
    console.error("auth", action, error);
    return reply({ message: "No pudimos completar la solicitud. Intenta de nuevo." });
  }
}
