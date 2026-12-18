import { z } from "zod";
import type { ValidationT } from "./auth";

/**
 * A phone number typed in `PhoneField`: the picked country (ISO code) and the number after the
 * country code. A leading `0` is refused: it is the local trunk prefix, and the country code takes
 * its place (`+62 812…`, not `+62 0812…`).
 */
export function createPhoneNumberSchema(t: ValidationT) {
  return z.object({
    country: z.string().min(1, t("phoneCountryRequired")),
    number: z
      .string()
      .trim()
      .min(1, t("phoneRequired"))
      .regex(/^[\d\s-]+$/, t("phoneDigitsOnly"))
      .refine((value) => !value.startsWith("0"), t("phoneNoLeadingZero")),
  });
}
export type PhoneNumberValues = z.infer<ReturnType<typeof createPhoneNumberSchema>>;

/** The checked number in the form the API takes: `+` calling code and digits (`+6281234567890`). */
export function joinPhone(dialCode: string, number: string) {
  return `+${dialCode}${number.replace(/\D/g, "")}`;
}
