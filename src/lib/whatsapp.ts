type SendResult = { ok: boolean; error?: string; invalidDestination?: boolean };

async function sendToRecipient(recipient: string, body: string, apiKey: string, signal: AbortSignal): Promise<SendResult> {
  const url = new URL("https://api.textmebot.com/send.php");
  url.search = new URLSearchParams({ recipient, apikey: apiKey, text: body, json: "yes" }).toString();
  try {
    const response = await fetch(url, { signal, cache: "no-store" });
    if (!response.ok) return { ok: false, error: `TextMeBot HTTP ${response.status}` };

    const result = await response.json().catch(() => null);
    if (result?.status === "success") return { ok: true };
    const comment = typeof result?.comment === "string" ? result.comment.trim() : "";
    if (/^invalid destination whatsapp number\b/i.test(comment)) {
      return { ok: false, error: "TextMeBot no reconoce el número en WhatsApp", invalidDestination: true };
    }
    if (/invalid apikey/i.test(comment)) return { ok: false, error: "TextMeBot rechazó la clave" };
    if (/disconnected/i.test(comment)) return { ok: false, error: "WhatsApp está desconectado de TextMeBot" };
    return { ok: false, error: "TextMeBot no confirmó el envío" };
  } catch {
    return { ok: false, error: signal.aborted ? "TextMeBot no respondió a tiempo" : "No se pudo contactar a TextMeBot" };
  }
}

export async function sendWhatsApp({ to, body }: { to: string; body: string }): Promise<SendResult> {
  const apiKey = process.env.TEXTMEBOT_API_KEY;
  if (!apiKey) return { ok: false, error: "TEXTMEBOT_API_KEY no configurada" };

  const phone = to.replace(/[^\d+]/g, "").replace(/^00/, "+");
  if (!/^\+?[1-9]\d{7,14}$/.test(phone)) return { ok: false, error: "Teléfono inválido" };

  // WhatsApp documents a 1 after Mexico's country code; ordinary dialing omits it.
  const mexico = phone.match(/^\+?52(?:1)?(\d{10})$/);
  const recipient = mexico ? `+521${mexico[1]}` : phone;
  const signal = AbortSignal.timeout(15000);
  const result = await sendToRecipient(recipient, body, apiKey, signal);
  if (mexico && !result.ok && result.invalidDestination) {
    return sendToRecipient(`+52${mexico[1]}`, body, apiKey, signal);
  }
  return result;
}
