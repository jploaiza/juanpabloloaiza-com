import { createAdminClient } from "@/lib/supabase/server";

type AlertLog = {
  bookingId: string;
  alert: string;
  channel: "email" | "whatsapp";
  status: "accepted" | "failed" | "skipped";
  providerId?: string | null;
  reason?: string;
  ownerId?: string;
};

export async function logBookingAlert({ ownerId, ...entry }: AlertLog) {
  const log = entry.status === "failed" ? console.warn : console.info;
  log(`[booking-alert] ${JSON.stringify(entry)}`);
  if (entry.status === "skipped") return false;

  try {
    const db = createAdminClient();
    if (!ownerId) {
      // Guests may have no Academy account. These CRM log rows belong to the calendar's owner.
      const { data: calendar } = await db.from("google_calendar_tokens")
        .select("user_id")
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      ownerId = calendar?.user_id;
    }
    if (!ownerId) return false;
    const { error } = await db.from("comms_log").insert({
      user_id: ownerId,
      type: `booking_${entry.channel}`,
      subject: `${entry.alert} · ${entry.channel}`,
      status: entry.status === "accepted" ? "sent" : "error",
      body_preview: JSON.stringify(entry),
    });
    if (error) console.warn("[booking-alert] comms_log", error.code);
    return !error;
  } catch {
    console.warn("[booking-alert] No se pudo guardar en comms_log");
    return false;
  }
}
