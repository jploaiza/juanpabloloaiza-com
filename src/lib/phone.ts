import { parsePhoneNumberFromString } from "libphonenumber-js";

export function internationalPhone(input: string): string | undefined {
  const raw = input.trim();
  if (!/^\+?[\d\s().-]+$/.test(raw)) return;

  let digits = raw.replace(/\D/g, "");
  if (!raw.startsWith("+") && digits.startsWith("00")) {
    digits = digits.slice(2);
  } else if (!raw.startsWith("+")) {
    // Accept complete country codes from old records for these unambiguous lengths.
    if (!/^(?:1\d{10}|56\d{9}|52(?:1)?\d{10})$/.test(digits)) return;
  }

  const canonical = digits.replace(/^521(?=\d{10}$)/, "52");
  const number = parsePhoneNumberFromString(`+${canonical}`, { extract: false });
  if (number?.isValid()) return number.number;
}

export function whatsappRecipient(phone: string): string {
  // WhatsApp documents a 1 after Mexico's country code; ordinary dialling omits it.
  return phone.replace(/^\+52(?=\d{10}$)/, "+521");
}
