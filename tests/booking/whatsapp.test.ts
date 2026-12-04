import { afterEach, describe, expect, it, vi } from "vitest";
import { sendWhatsApp } from "@/lib/whatsapp";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const accepted = () => Response.json({ status: "success", comment: "Message sent" });

describe("WhatsApp reminder recipients", () => {
  it.each([
    ["+56 9 1234 5678", "+56912345678"],
    ["1 (202) 555-0130", "+12025550130"],
    ["+1 (202) 555-0130", "+12025550130"],
    ["00 52 55 1234 5678", "+5215512345678"],
    ["+52 1 55 1234 5678", "+5215512345678"],
    ["+34 612 345 678", "+34612345678"],
  ])("sends %s in the correct recipient format", async (to, expected) => {
    vi.stubEnv("TEXTMEBOT_API_KEY", "test-key");
    const send = vi.fn(async (url: URL) => {
      expect(url.searchParams.get("recipient")).toBe(expected);
      return accepted();
    });
    vi.stubGlobal("fetch", send);
    await expect(sendWhatsApp({ to, body: "Prueba" })).resolves.toEqual({ ok: true });
    expect(send).toHaveBeenCalledOnce();
  });

  it("tries the alternative Mexican format after a definite destination rejection", async () => {
    vi.stubEnv("TEXTMEBOT_API_KEY", "test-key");
    const send = vi.fn()
      .mockResolvedValueOnce(Response.json({ status: "error", comment: "Invalid Destination WhatsApp number" }))
      .mockResolvedValueOnce(accepted());
    vi.stubGlobal("fetch", send);
    await expect(sendWhatsApp({ to: "+52 55 1234 5678", body: "Prueba" })).resolves.toEqual({ ok: true });
    expect(send.mock.calls.map(([url]) => url.searchParams.get("recipient"))).toEqual([
      "+5215512345678", "+525512345678",
    ]);
  });

  it("does not infer a country for a national number or retry an ambiguous provider result", async () => {
    vi.stubEnv("TEXTMEBOT_API_KEY", "test-key");
    const send = vi.fn().mockResolvedValue(new Response("OK"));
    vi.stubGlobal("fetch", send);
    expect((await sendWhatsApp({ to: "2025550130", body: "Prueba" })).ok).toBe(false);
    expect(send).not.toHaveBeenCalled();
    expect((await sendWhatsApp({ to: "+52 55 1234 5678", body: "Prueba" })).ok).toBe(false);
    expect(send).toHaveBeenCalledOnce();
  });
});
