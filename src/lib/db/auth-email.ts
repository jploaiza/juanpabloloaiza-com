import { Resend } from "resend";
import { emailShell } from "@/lib/email/shell";

export function codeEmailHtml(code: string): string {
  return emailShell(`
    <tr>
      <td style="padding:36px 32px 32px;text-align:center;">
        <p style="color:#C5A059;font-size:10px;letter-spacing:4px;text-transform:uppercase;margin:0 0 14px;font-family:Georgia,serif;">Acceso a tu cuenta</p>
        <p style="color:#ffffff;font-size:22px;margin:0 0 24px;font-family:Georgia,serif;font-weight:normal;">Tu código de acceso</p>
        <p style="display:inline-block;margin:0 0 24px;padding:16px 16px 16px 24px;border:1px solid #C5A059;background-color:#0e1b30;color:#C5A059;font-size:32px;letter-spacing:8px;font-weight:bold;font-family:Georgia,serif;">${code}</p>
        <p style="color:#8a9bb5;font-size:13px;line-height:1.7;margin:0;font-family:Georgia,serif;">Vence en 10 minutos.<br/>Si no lo pediste, puedes ignorar este correo.</p>
      </td>
    </tr>`);
}

export async function deliverCode(to: string, code: string): Promise<void> {
  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: "Academy · Juan Pablo Loaiza <contacto@juanpabloloaiza.com>",
    to,
    subject: `${code} es tu código de acceso`,
    html: codeEmailHtml(code),
    text: `Tu código de acceso es ${code}. Vence en 10 minutos. Si no lo pediste, puedes ignorar este correo.`,
  });
  if (error) throw new Error(error.message);
}
