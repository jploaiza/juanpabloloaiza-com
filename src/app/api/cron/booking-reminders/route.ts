/**
 * GET|POST /api/cron/booking-reminders
 *
 * Gated by CRON_SECRET (header `x-cron-secret` or `Authorization: Bearer`).
 * Meant to run every 1-5 minutes from an external scheduler (cron-job.org): Vercel's Hobby
 * plan only allows daily crons, so it is not in vercel.json.
 *
 * Sends the reminder_24h / reminder_1h (and, if enabled, followup_24h / followup_72h)
 * alerts for confirmed bookings, by email (Resend) and WhatsApp (TextMeBot).
 *
 * Both GET and POST are accepted: cron-job.org defaults to GET, and a redirect from the
 * apex domain (301) turns a POST into a GET.
 */
import { after, NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { createAdminClient } from "@/lib/supabase/server";
import { getCalendarConfig, getEventTypes, type EventType } from "@/lib/booking-config";
import { renderTemplate, renderTemplateHtml } from "@/lib/templates";
import { sendWhatsApp } from "@/lib/whatsapp";
import { buildBookingTimeVars } from "@/lib/booking-time";
import { isCronAuthorized } from "@/lib/cron-auth";
import { CHILE_TZ, zonedTimeToUtc } from "@/lib/tz";
import { runCrmReminders } from "@/lib/crm-reminders";

export const maxDuration = 300;

type Trigger = "reminder_24h" | "reminder_1h" | "followup_24h" | "followup_72h";
type Row = Record<string, unknown>;

const SENT_COLUMN: Record<Trigger, string> = {
  reminder_24h: "reminder_24h_sent_at",
  reminder_1h: "reminder_1h_sent_at",
  followup_24h: "followup_24h_sent_at",
  followup_72h: "followup_72h_sent_at",
};

const DEFAULT_SUBJECT: Record<Trigger, string> = {
  reminder_24h: "Recordatorio",
  reminder_1h: "Recordatorio",
  followup_24h: "Seguimiento",
  followup_72h: "Seguimiento",
};

const DAY_MS = 86_400_000;
const ymd = (ms: number) => new Date(ms).toISOString().slice(0, 10);

async function handler(req: NextRequest) {
  if (!isCronAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // The same external scheduler also wakes the CRM; that rule has its own atomic claim.
  after(async () => {
    const result = await runCrmReminders({ logIdle: false });
    if ("error" in result) console.error("[crm-reminders]", result.error);
    else if ("processed" in result && result.processed) console.info("[crm-reminders]", result.processed);
  });

  const sb = createAdminClient();
  const [config, eventTypes] = await Promise.all([getCalendarConfig(), getEventTypes(false)]);
  const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
  const now = new Date();

  const eventTypeOf = (slug: string): EventType | undefined => eventTypes.find((e) => e.slug === slug);

  /**
   * Sends one alert (all channels with an active template) for one booking.
   * One failed channel can retry without resending an accepted channel.
   */
  async function dispatch(trigger: Trigger, booking: Row): Promise<"sent" | "failed" | "skipped"> {
    const type = booking.type as string;
    const { data: templates, error: templatesError } = await sb
      .from("booking_alert_templates")
      .select("channel, subject, body")
      .eq("event_type_slug", type)
      .eq("trigger", trigger)
      .eq("is_active", true);

    if (templatesError) {
      console.error("[booking-reminders] templates", templatesError.code);
      return "failed";
    }
    const activeTemplates = (templates ?? []).filter((tpl) => tpl.channel === "email" || tpl.channel === "whatsapp");
    if (!activeTemplates.length) return "skipped";

    const eventType = eventTypeOf(type);
    const typeLabel = eventType?.label ?? (type === "session" ? "Sesión TRVP" : "Entrevista de Admisión");
    const email = booking.patient_email as string;
    const phone = (booking.patient_phone as string | null) ?? "";
    const code = (booking.booking_code as string | null) ?? "";
    const manageUrl = `${config.site_url}/agenda/gestionar${code ? `?code=${code}` : ""}`;

    const vars: Record<string, string> = {
      name: booking.patient_name as string,
      first_name: (booking.patient_name as string).split(" ")[0],
      email,
      type_label: typeLabel,
      date: booking.date as string,
      // date_long / time (+ time_patient, time_chile, timezone…) in the patient's own timezone
      ...buildBookingTimeVars(booking.date as string, booking.time_slot as string, booking.user_tz as string | null | undefined),
      duration: String(eventType?.duration_min ?? 120),
      booking_code: code,
      zoom_join_url: (booking.zoom_join_url as string | null) ?? "",
      manage_url: manageUrl,
      cancel_url: code ? `${manageUrl}&action=cancel` : manageUrl,
      reschedule_url: code ? `${manageUrl}&action=reschedule` : manageUrl,
      site_url: config.site_url,
      logo_url: config.logo_url,
      therapist_name: "Juan Pablo Loaiza",
    };

    async function send(tpl: typeof activeTemplates[number]): Promise<string | undefined> {
      if (tpl.channel === "email") {
        if (!resend) return "RESEND_API_KEY no configurada";
        try {
          const subject = tpl.subject
            ? renderTemplate(tpl.subject as string, vars)
            : `${DEFAULT_SUBJECT[trigger]}: ${typeLabel}`;
          const html = renderTemplateHtml(tpl.body as string, vars);
          const res = await resend.emails.send({ from: config.from_email, to: email, subject, html }, {
            idempotencyKey: `booking/${booking.id}/${trigger}`,
          });
          return res.error?.name;
        } catch {
          return "Resend no respondió";
        }
      }
      return (await sendWhatsApp({ to: phone, body: renderTemplate(tpl.body as string, vars) })).error;
    }

    let complete = true;
    let failed = false;
    for (const tpl of activeTemplates) {
      const key = { booking_id: booking.id, trigger, channel: tpl.channel };
      const attemptedAt = new Date().toISOString();
      const claim = { attempted_at: attemptedAt, state: "sending", error: null };
      const table = () => sb.from("booking_reminder_deliveries");
      const previous = await table().select("state").match(key).maybeSingle();
      if (previous.data?.state === "sent") continue;

      const retryBefore = new Date(Date.now() - 5 * 60_000).toISOString();
      const reservation = previous.error
        ? previous
        : previous.data
          ? await table().update(claim).match(key)
            .neq("state", "sent").lt("attempted_at", retryBefore).select("state").maybeSingle()
          : await table().upsert({ ...key, ...claim }, {
            onConflict: "booking_id,trigger,channel", ignoreDuplicates: true,
          }).select("state").maybeSingle();

      if (!reservation.data || reservation.error) {
        complete = false;
        if (reservation.error) {
          failed = true;
          console.error("[booking-reminders] claim", trigger, tpl.channel, reservation.error.code);
        }
        continue;
      }
      const sendError = await send(tpl);
      const { error: saveError } = await table().update({
        state: sendError ? "failed" : "sent", error: sendError ?? null,
      }).match(key).eq("attempted_at", attemptedAt);
      if (sendError || saveError) {
        complete = false;
        failed = true;
        console.error("[booking-reminders]", trigger, tpl.channel, sendError ?? saveError?.code);
      }
    }
    if (failed) return "failed";
    return complete ? "sent" : "skipped";
  }

  /** Alerts whose slot falls inside [now + startMin, now + endMin] (negative = in the past). */
  async function run(trigger: Trigger, startMin: number, endMin: number) {
    const sentCol = SENT_COLUMN[trigger];
    const windowStart = now.getTime() + startMin * 60_000;
    const windowEnd = now.getTime() + endMin * 60_000;
    const lo = Math.min(windowStart, windowEnd);
    const hi = Math.max(windowStart, windowEnd);

    // `date` is a Chile calendar date while the window is computed in UTC, so widen the date
    // filter by a day on each side; the exact check against the slot's UTC time follows.
    const { data: bookings, error } = await sb
      .from("bookings")
      .select("*")
      .eq("status", "confirmed")
      .is(sentCol, null)
      .gte("date", ymd(lo - DAY_MS))
      .lte("date", ymd(hi + DAY_MS));

    if (error) {
      console.error(`[booking-reminders] consulta ${trigger} falló: ${error.message}`);
      return { sent: 0, failed: 0, error: error.message };
    }

    let sent = 0;
    let failed = 0;
    for (const booking of bookings ?? []) {
      const slotMs = zonedTimeToUtc(booking.date as string, booking.time_slot as string, CHILE_TZ);
      if (slotMs < lo || slotMs > hi) continue;

      const outcome = await dispatch(trigger, booking);
      if (outcome === "sent") {
        const { error: markError } = await sb.from("bookings").update({ [sentCol]: now.toISOString() }).eq("id", booking.id);
        if (markError) {
          console.error("[booking-reminders] mark", trigger, markError.code);
          failed++;
        } else sent++;
      } else if (outcome === "failed") {
        failed++;
      }
    }
    return { sent, failed };
  }

  const r24 = await run("reminder_24h", 23 * 60, 25 * 60);
  const r1 = await run("reminder_1h", 50, 70);
  const f24 = await run("followup_24h", -(24 * 60 + 120), -(24 * 60 - 120));
  const f72 = await run("followup_72h", -(72 * 60 + 120), -(72 * 60 - 120));

  const errors = [r24, r1, f24, f72].map((r) => ("error" in r ? r.error : null)).filter(Boolean);
  return NextResponse.json({
    ok: errors.length === 0,
    sent_24h: r24.sent,
    sent_1h: r1.sent,
    followup_24h: f24.sent,
    followup_72h: f72.sent,
    failed: r24.failed + r1.failed + f24.failed + f72.failed,
    ...(errors.length ? { errors } : {}),
  });
}

export const GET = handler;
export const POST = handler;
