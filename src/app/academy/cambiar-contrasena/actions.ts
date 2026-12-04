"use server";

import { auth } from "@/lib/neon/auth";
import { createAdminClient } from "@/lib/supabase/server";

export async function changeTemporaryPassword(currentPassword: string, newPassword: string) {
  if (typeof currentPassword !== "string" || !currentPassword ||
      typeof newPassword !== "string" || newPassword.length < 8) {
    return "invalid-input";
  }
  if (currentPassword === newPassword) return "same-password";

  const { data: session } = await auth.getSession();
  if (!session?.user) return "signed-out";

  const { error: authError } = await auth.changePassword({ currentPassword, newPassword });
  if (authError) return "auth-error";

  // Only finish the migration for the user whose password Neon just changed.
  // Use the server client so this write does not depend on the browser's JWT.
  try {
    const { data: profile, error } = await createAdminClient()
      .from("profiles")
      .update({ must_change_password: false })
      .eq("id", session.user.id)
      .select("id")
      .maybeSingle();

    return profile && !error ? "ok" : "profile-error";
  } catch {
    return "profile-error";
  }
}
