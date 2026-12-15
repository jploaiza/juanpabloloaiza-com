import { NextRequest, NextResponse } from "next/server";
import { logBookingAlert } from "@/lib/booking-alert-log";
import { getCalendarConfig, getEventTypes } from "@/lib/booking-config";
import { buildBookingTimeVars } from "@/lib/booking-time";
import { isCronAuthorized } from "@/lib/cron-auth";
import { createAdminClient } from "@/lib/supabase/server";
import { renderTemplate } from "@/lib/templates";
import { CHILE_TZ, zonedTimeToUtc } from "@/lib/tz";
import { sendWhatsApp } from "@/lib/whatsapp";

/** Repeat only the stored confirmation for an existing booking, with no new booking or email. */
export async function POST(req: NextRequest) {
  if (!isCronAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  const code = typeof body?.bookingCode === "string" ? body.bookingCode.trim().toUpperCase() : "";
  if (!/^[A-Z0-9]{6,16}$/.test(code)) {
    return NextResponse.json({ error: "Código inválido" }, { status: 400 });
  }

  const db = createAdminClient();
  const { data: booking, error: bookingError } = await db.from("bookings")
    .select("id,type,date,time_slot,user_tz,patient_name,patient_phone,patient_email,google_event_link,zoom_join_url")
    .eq("booking_code", code)
    .eq("status", "confirmed")
    .maybeSingle();
  if (bookingError) return NextResponse.json({ error: "No se pudo consultar la reserva" }, { status: 503 });
  if (!booking || !booking.patient_phone || zonedTimeToUtc(booking.date, booking.time_slot, CHILE_TZ) <= Date.now()) {
    return NextResponse.json({ error: "No hay una reserva confirmada y futura con teléfono" }, { status: 404 });
  }

  const [config, types, { data: template, error: templateError }] = await Promise.all([
    getCalendarConfig(),
    getEventTypes(false),
    db.from("booking_alert_templates").select("body,is_active")
      .eq("event_type_slug", booking.type).eq("trigger", "confirmation").eq("channel", "whatsapp").maybeSingle(),
  ]);
  if (templateError) return NextResponse.json({ error: "No se pudo consultar la plantilla" }, { status: 503 });
  if (!template) return NextResponse.json({ error: "No hay una plantilla de confirmación por WhatsApp" }, { status: 404 });

  // The primary key prevents an uncertain or repeated POST from duplicating the manual send.
  const attemptedAt = new Date().toISOString();
  const { error: claimError } = await db.from("crm_settings").insert({
    key: `booking_confirmation_whatsapp_retry:${booking.id}`, value: attemptedAt, updated_at: attemptedAt,
  });
  if (claimError) {
    return NextResponse.json({ error: claimError.code === "23505" ? "Ya se registró un intento manual" : "No se pudo registrar el intento" },
      { status: claimError.code === "23505" ? 409 : 503 });
  }

  const type = types.find((candidate) => candidate.slug === booking.type);
  const manageUrl = `${config.site_url}/agenda/gestionar?code=${code}`;
  const message = renderTemplate(template.body, {
    name: booking.patient_name,
    first_name: booking.patient_name.split(" ")[0],
    email: booking.patient_email,
    phone: booking.patient_phone,
    type_label: type?.label ?? "Sesión TRVP",
    duration: String(type?.duration_min ?? 120),
    date: booking.date,
    ...buildBookingTimeVars(booking.date, booking.time_slot, booking.user_tz),
    booking_code: code,
    event_link: booking.google_event_link ?? "",
    zoom_join_url: booking.zoom_join_url ?? "",
    manage_url: manageUrl,
    cancel_url: `${manageUrl}&action=cancel`,
    reschedule_url: `${manageUrl}&action=reschedule`,
    site_url: config.site_url,
    logo_url: config.logo_url,
    therapist_name: "Juan Pablo Loaiza",
  });
  const result = await sendWhatsApp({ to: booking.patient_phone, body: message });
  const logged = await logBookingAlert({
    bookingId: booking.id, alert: "booking_confirmation_manual", channel: "whatsapp",
    status: result.ok ? "accepted" : "failed", reason: result.error,
  });
  return NextResponse.json({
    ok: result.ok, logged, templateActive: template.is_active, ...(result.error ? { error: result.error } : {}),
  }, { status: result.ok ? 200 : 502 });
}
