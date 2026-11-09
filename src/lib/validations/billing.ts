import { parsePhoneNumberFromString } from "libphonenumber-js";
import Decimal from "decimal.js";
import { z } from "zod";
import type { ValidationT } from "./auth";

/**
 * A phone number typed the local way (`0812…`, read as Indonesian) or with its country code,
 * as the E.164 form the API wants (`+62812…`). Null when it isn't a valid number.
 */
export function toE164(value: string) {
  const phone = parsePhoneNumberFromString(value.trim(), "ID");
  return phone?.isValid() ? phone.number : null;
}

export function createPhoneSchema(t: ValidationT) {
  return z.object({
    phone: z
      .string()
      .trim()
      .min(1, t("phoneRequired"))
      .refine((value) => toE164(value) !== null, t("phoneInvalid")),
    channel: z.enum(["whatsapp", "sms"]),
  });
}
export type PhoneValues = z.infer<ReturnType<typeof createPhoneSchema>>;

export function createPhoneCodeSchema(t: ValidationT) {
  return z.object({
    code: z
      .string()
      .trim()
      .regex(/^\d{6}$/, t("phoneCodeInvalid")),
  });
}
export type PhoneCodeValues = z.infer<ReturnType<typeof createPhoneCodeSchema>>;

/** A credit top-up: a whole amount above zero (IDR has no decimals). */
export function createTopUpSchema(t: ValidationT) {
  return z.object({
    amount: z
      .string()
      .trim()
      .refine((value) => {
        try {
          const amount = new Decimal(value);
          return amount.isInteger() && amount.gt(0);
        } catch {
          return false;
        }
      }, t("amountInvalid")),
  });
}
export type TopUpValues = z.infer<ReturnType<typeof createTopUpSchema>>;
