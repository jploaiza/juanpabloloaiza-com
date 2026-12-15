import { after } from "next/server";
import { sendWhatsApp } from "@/lib/whatsapp";
import { logBookingAlert } from "@/lib/booking-alert-log";

/**
 * Programa un WhatsApp para después de enviar la respuesta HTTP.
 *
 * En Vercel, lo que se lanza con `void promesa` y no se espera puede quedar congelado en cuanto
 * la función responde, y el mensaje no sale. `after()` mantiene la función viva hasta que
 * termine. Si TextMeBot rechaza el mensaje, queda en los logs.
 */
export function sendWhatsAppAfter({ to, body, context, bookingId, ownerId }: {
  to: string; body: string; context: string; bookingId?: string; ownerId?: string;
}): void {
  after(async () => {
    const res = await sendWhatsApp({ to, body });
    if (bookingId) {
      await logBookingAlert({
        bookingId, ownerId, alert: context, channel: "whatsapp",
        status: res.ok ? "accepted" : "failed", reason: res.error,
      });
    } else if (!res.ok) {
      console.error(`[whatsapp:${context}] ${res.error}`);
    }
  });
}
