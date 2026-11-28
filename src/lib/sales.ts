import { runtimeEnv } from "@/lib/runtime-env";

/**
 * Sales contact for volume pricing and custom ERP work (`.env`: `SALES_EMAIL`, optional
 * `SALES_WHATSAPP` as digits with the country code). Without an email the "Contact sales" calls to
 * action don't show.
 */

/** From this many seats, the seat dialogs suggest asking for a volume quote. */
export const VOLUME_SEATS = 25;

export const hasSalesContact = () => Boolean(runtimeEnv().salesEmail);

/** A `mailto:` link with a subject and a short template the person fills in. */
export function salesMailto(subject: string, body: string) {
  const email = runtimeEnv().salesEmail;
  if (!email) return null;
  const query = new URLSearchParams({ subject, body }).toString().replace(/\+/g, "%20");
  return `mailto:${email}?${query}`;
}

/** A WhatsApp chat with a prefilled first message, when a number is configured. */
export function salesWhatsApp(text: string) {
  const number = runtimeEnv().salesWhatsApp.replace(/\D/g, "");
  if (!number) return null;
  return `https://wa.me/${number}?${new URLSearchParams({ text }).toString()}`;
}
