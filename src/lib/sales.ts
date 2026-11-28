/**
 * Sales contact for volume pricing and custom ERP work (`.env`: `NEXT_PUBLIC_SALES_EMAIL`,
 * optional `NEXT_PUBLIC_SALES_WHATSAPP` as digits with the country code). Without an email the
 * "Contact sales" calls to action don't show.
 */
const SALES_EMAIL = process.env.NEXT_PUBLIC_SALES_EMAIL?.trim() || null;
const SALES_WHATSAPP = process.env.NEXT_PUBLIC_SALES_WHATSAPP?.replace(/\D/g, "") || null;

/** From this many seats, the seat dialogs suggest asking for a volume quote. */
export const VOLUME_SEATS = 25;

export const hasSalesContact = Boolean(SALES_EMAIL);

/** A `mailto:` link with a subject and a short template the person fills in. */
export function salesMailto(subject: string, body: string) {
  if (!SALES_EMAIL) return null;
  const query = new URLSearchParams({ subject, body }).toString().replace(/\+/g, "%20");
  return `mailto:${SALES_EMAIL}?${query}`;
}

/** A WhatsApp chat with a prefilled first message, when a number is configured. */
export function salesWhatsApp(text: string) {
  if (!SALES_WHATSAPP) return null;
  return `https://wa.me/${SALES_WHATSAPP}?${new URLSearchParams({ text }).toString()}`;
}
