import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendWhatsApp } from "@/lib/whatsapp";

const accepted = () => Response.json({ status: "success", comment: "Message sent" });

beforeEach(() => vi.stubEnv("TEXTMEBOT_API_KEY", "test-key"));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("WhatsApp de agenda", () => {
  it.each([
    ["+52 55 1234 5678", "+5215512345678"],
    ["00 52 1 55 1234 5678", "+5215512345678"],
    ["+56 9 1234 5678", "+56912345678"],
    ["+1 (202) 555-0130", "+12025550130"],
  ])("aplica el formato WhatsApp a %s", async (to, recipient) => {
    const send = vi.fn(async (_url: URL) => accepted());
    vi.stubGlobal("fetch", send);
    expect(await sendWhatsApp({ to, body: "Prueba" })).toEqual({ ok: true });
    expect(send).toHaveBeenCalledOnce();
    expect(send.mock.calls[0][0].searchParams.get("recipient")).toBe(recipient);
  });

  it("solo prueba el formato mexicano alternativo si el proveedor rechaza el destino", async () => {
    const send = vi.fn()
      .mockResolvedValueOnce(Response.json({ status: "error", comment: "Invalid Destination WhatsApp number" }))
      .mockResolvedValueOnce(accepted());
    vi.stubGlobal("fetch", send);
    expect(await sendWhatsApp({ to: "+525512345678", body: "Prueba" })).toEqual({ ok: true });
    expect(send.mock.calls.map(([url]) => url.searchParams.get("recipient"))).toEqual([
      "+5215512345678", "+525512345678",
    ]);
  });

  it("no confirma ni reintenta una respuesta sin estado", async () => {
    const send = vi.fn().mockResolvedValue(new Response("OK"));
    vi.stubGlobal("fetch", send);
    expect((await sendWhatsApp({ to: "+525512345678", body: "Prueba" })).ok).toBe(false);
    expect(send).toHaveBeenCalledOnce();
  });
});
