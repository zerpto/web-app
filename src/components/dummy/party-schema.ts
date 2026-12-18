// The form values vendors and customers share, and their checks. Field names follow the partner
// contract (`CustomerInput`, `VendorInput`); nothing is sent anywhere.

import { z } from "zod";
import type { ValidationT } from "@/lib/validations/auth";

export type PartyFormT = (
  key:
    | "errors.codeTaken"
    | "errors.email"
    | "errors.phone"
    | "errors.website"
    | "errors.taxId"
    | "errors.amount",
) => string;

export const digitsOf = (value: string) => value.replace(/\D/g, "");

export function partyShape(t: PartyFormT, tv: ValidationT, isTaken: (code: string) => boolean) {
  const email = z
    .string()
    .trim()
    .refine((v) => v === "" || z.email().safeParse(v).success, t("errors.email"));
  const phone = z
    .string()
    .trim()
    .refine((v) => v === "" || /^\+?[0-9 ()-]{6,20}$/.test(v), t("errors.phone"));
  return {
    code: z
      .string()
      .trim()
      .min(1, tv("codeRequired"))
      .refine((v) => !isTaken(v.toUpperCase()), t("errors.codeTaken")),
    name: z.string().trim().min(1, tv("nameRequiredShort")),
    category: z.string(),
    logo: z.string(),
    email,
    phone,
    website: z
      .string()
      .trim()
      .refine(
        (v) => v === "" || /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(v),
        t("errors.website"),
      ),
    // An NPWP has 15 digits, or 16 in its new form.
    taxId: z
      .string()
      .trim()
      .refine((v) => v === "" || [15, 16].includes(digitsOf(v).length), t("errors.taxId")),
    vatRegistered: z.boolean(),
    address: z.object({
      country: z.string(),
      line1: z.string().trim(),
      line2: z.string().trim(),
      province: z.string(),
      city: z.string(),
      district: z.string(),
      village: z.string(),
      postalCode: z.string().trim(),
    }),
    contacts: z.array(
      z.object({
        name: z.string().trim().min(1, tv("nameRequiredShort")),
        role: z.string(),
        email,
        phone,
        primary: z.boolean(),
      }),
    ),
    paymentTermsDays: z.number().int().min(0),
    // Empty means no limit; "0" means no credit.
    creditLimit: z
      .string()
      .trim()
      .refine((v) => v === "" || /^\d+(\.\d{1,2})?$/.test(v), t("errors.amount")),
    notes: z.string(),
    status: z.enum(["active", "archived"]),
  };
}

export type PartyValues = {
  [Key in keyof ReturnType<typeof partyShape>]: z.infer<ReturnType<typeof partyShape>[Key]>;
};

export const blankParty = (code: string): PartyValues => ({
  code,
  name: "",
  category: "",
  logo: "",
  email: "",
  phone: "",
  website: "",
  taxId: "",
  vatRegistered: true,
  address: {
    country: "Indonesia",
    line1: "",
    line2: "",
    province: "",
    city: "",
    district: "",
    village: "",
    postalCode: "",
  },
  contacts: [],
  paymentTermsDays: 30,
  creditLimit: "",
  notes: "",
  status: "active",
});

/** The next free code after the given ones: `VND-0042` → `VND-0043`. */
export function nextCode(prefix: string, codes: string[]) {
  const last = Math.max(0, ...codes.map((code) => Number(digitsOf(code))));
  return `${prefix}-${String(last + 1).padStart(4, "0")}`;
}
