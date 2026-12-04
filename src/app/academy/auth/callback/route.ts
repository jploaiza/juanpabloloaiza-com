import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const rawNext = searchParams.get("next") ?? "/academy/dashboard";
  const next = /^\/(?!\/)[a-z0-9/_\-?=&#%.@!+]*$/i.test(rawNext) ? rawNext : "/academy/dashboard";

  // Neon Auth establece la sesión en /api/auth antes de volver a Academy.
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(`${origin}/academy/login?error=auth`);

  const { data: course } = await supabase
    .from("courses")
    .select("id")
    .eq("slug", "hipnosis-regresiva-preparacion")
    .maybeSingle();

  if (course) {
    await supabase.from("enrollments").upsert(
      { user_id: user.id, course_id: course.id },
      { onConflict: "user_id,course_id", ignoreDuplicates: true }
    );
  }

  return NextResponse.redirect(`${origin}${next}`);
}
