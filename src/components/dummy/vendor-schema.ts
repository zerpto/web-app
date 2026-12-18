// The vendor form's values and checks: the shared party fields plus what the partner contract's
// `VendorInput` adds.

import { z } from "zod";
import type { ValidationT } from "@/lib/validations/auth";
import { type PartyFormT, partyShape } from "./party-schema";

export type VendorFormT = (
  key: "errors.nib" | "errors.leadTime" | "errors.required" | "errors.fileKind",
) => string;

export function createVendorSchema(
  t: PartyFormT,
  tf: VendorFormT,
  tv: ValidationT,
  isTaken: (code: string) => boolean,
) {
  const required = z.string().trim().min(1, tf("errors.required"));
  return z.object({
    ...partyShape(t, tv, isTaken),
    nib: z
      .string()
      .trim()
      .refine((v) => v === "" || /^\d{13}$/.test(v), tf("errors.nib")),
    deliveryTerms: z.string().trim(),
    leadTimeDays: z
      .string()
      .trim()
      .regex(/^\d{0,3}$/, tf("errors.leadTime")),
    withholding: z.string(),
    expenseAccount: z.string(),
    payableAccount: z.string(),
    bankAccounts: z.array(
      z.object({
        bank: required,
        number: z
          .string()
          .trim()
          .regex(/^[0-9][0-9 -]{3,}$/, tf("errors.required")),
        holder: required,
        primary: z.boolean(),
      }),
    ),
    files: z.array(
      z.object({
        id: z.string(),
        kind: z.string().min(1, tf("errors.fileKind")),
        name: z.string(),
        size: z.number(),
        mime: z.string(),
        url: z.string(),
        by: z.string(),
        at: z.string(),
        local: z.boolean(),
      }),
    ),
  });
}

export type VendorValues = z.infer<ReturnType<typeof createVendorSchema>>;
