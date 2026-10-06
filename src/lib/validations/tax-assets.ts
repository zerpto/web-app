import Decimal from "decimal.js";
import { z } from "zod";
import type { components } from "@/lib/api/schema";
import type { ValidationT } from "./auth";
import { decimalText } from "./finance";
import { normalizeTaxId } from "./platform";

type S = components["schemas"];
const text = z.string().trim();

const dec = (value: string) => new Decimal(value.replace(",", ".") || "0");

/** Plain decimal string for the API ("1500000", "0.25"). */
const apiDecimal = (value: string) => dec(value).toFixed();

// ---- Tax profile ----

export function createTaxSettingsSchema(t: ValidationT) {
  return z
    .object({
      npwp: text.refine((value) => {
        const digits = normalizeTaxId(value);
        return digits.length === 0 || digits.length === 15 || digits.length === 16;
      }, t("taxIdInvalid")),
      pkpStatus: z.boolean(),
      pkpSince: z.string(),
      defaultPpnRateId: z.string(),
      defaultPph23RateId: z.string(),
    })
    .superRefine((value, ctx) => {
      if (value.pkpStatus && !value.pkpSince) {
        ctx.addIssue({ code: "custom", path: ["pkpSince"], message: t("pkpSinceRequired") });
      }
    });
}
export type TaxSettingsValues = z.infer<ReturnType<typeof createTaxSettingsSchema>>;

export function taxSettingsToValues(settings: S["TaxSettings"]): TaxSettingsValues {
  return {
    npwp: settings.npwp ?? "",
    pkpStatus: settings.pkp_status,
    pkpSince: settings.pkp_since ?? "",
    defaultPpnRateId: settings.default_ppn_rate_id ?? "",
    defaultPph23RateId: settings.default_pph23_rate_id ?? "",
  };
}

export function taxSettingsToBody(v: TaxSettingsValues): S["TaxSettingsUpdate"] {
  return {
    npwp: normalizeTaxId(v.npwp) || null,
    pkp_status: v.pkpStatus,
    pkp_since: v.pkpStatus ? v.pkpSince || null : null,
    default_ppn_rate_id: v.defaultPpnRateId || null,
    default_pph23_rate_id: v.defaultPph23RateId || null,
  };
}

// ---- Tax invoices and export ----

export function createTaxNumberSchema(t: ValidationT) {
  return z.object({
    number: text.min(1, t("taxNumberRequired")),
    issuedDate: z.string(),
  });
}
export type TaxNumberValues = z.infer<ReturnType<typeof createTaxNumberSchema>>;

// ---- PPh 23 withholding ----

export function createWithholdingSchema(t: ValidationT) {
  return z.object({
    apInvoiceId: z.string().min(1, t("billRequired")),
    taxRateId: z.string().min(1, t("taxRateRequired")),
    baseAmount: decimalText(t),
    date: z.string(),
    certificateNumber: text,
  });
}
export type WithholdingValues = z.infer<ReturnType<typeof createWithholdingSchema>>;

export function withholdingToBody(v: WithholdingValues): S["TaxWithholdingInput"] {
  return {
    ap_invoice_id: v.apInvoiceId,
    tax_rate_id: v.taxRateId,
    base_amount: v.baseAmount ? apiDecimal(v.baseAmount) : undefined,
    withholding_date: v.date || undefined,
    certificate_number: v.certificateNumber || null,
  };
}

// ---- Asset categories ----

const lifeText = (t: ValidationT) => text.regex(/^[1-9]\d{0,3}$/, t("lifeInvalid"));
const rateText = (t: ValidationT) =>
  text.refine((v) => {
    const value = v.replace(",", ".");
    return /^(0|1)?(\.\d{1,4})?$/.test(value) && Number(value) > 0 && Number(value) <= 1;
  }, t("decliningRateInvalid"));

export function createAssetCategorySchema(t: ValidationT) {
  return z
    .object({
      name: text.min(1, t("nameRequiredShort")),
      method: z.enum(["straight_line", "declining_balance"]),
      life: lifeText(t),
      decliningRate: text,
      assetAccountId: z.string().min(1, t("accountRequired")),
      accumulatedAccountId: z.string().min(1, t("accountRequired")),
      expenseAccountId: z.string().min(1, t("accountRequired")),
    })
    .superRefine((value, ctx) => {
      if (value.method === "declining_balance" && !rateText(t).safeParse(value.decliningRate).success) {
        ctx.addIssue({ code: "custom", path: ["decliningRate"], message: t("decliningRateInvalid") });
      }
    });
}
export type AssetCategoryValues = z.infer<ReturnType<typeof createAssetCategorySchema>>;

export const emptyAssetCategory: AssetCategoryValues = {
  name: "",
  method: "straight_line",
  life: "",
  decliningRate: "",
  assetAccountId: "",
  accumulatedAccountId: "",
  expenseAccountId: "",
};

export function assetCategoryToValues(category: S["AssetCategory"]): AssetCategoryValues {
  return {
    name: category.name,
    method: category.depreciation_method,
    life: String(category.useful_life_months),
    decliningRate: category.declining_rate ?? "",
    assetAccountId: category.asset_account_id,
    accumulatedAccountId: category.accumulated_depreciation_account_id,
    expenseAccountId: category.depreciation_expense_account_id,
  };
}

export function assetCategoryToBody(v: AssetCategoryValues): S["AssetCategoryInput"] {
  return {
    name: v.name,
    depreciation_method: v.method,
    useful_life_months: Number(v.life),
    declining_rate: v.method === "declining_balance" ? apiDecimal(v.decliningRate) : null,
    asset_account_id: v.assetAccountId,
    accumulated_depreciation_account_id: v.accumulatedAccountId,
    depreciation_expense_account_id: v.expenseAccountId,
  };
}

// ---- Assets ----

/** Optional whole number of months: empty means "use the category's". */
const optionalLife = (t: ValidationT) => text.refine((v) => v === "" || /^[1-9]\d{0,3}$/.test(v), t("lifeInvalid"));

export function createAssetSchema(t: ValidationT) {
  return z
    .object({
      code: text,
      name: text.min(1, t("nameRequiredShort")),
      categoryId: z.string().min(1, t("categoryRequired")),
      acquisitionDate: z.string().min(1, t("dateRequired")),
      cost: decimalText(t, { required: true }).refine((v) => v !== "" && dec(v).gt(0), t("costInvalid")),
      salvage: decimalText(t),
      life: optionalLife(t),
      method: z.enum(["", "straight_line", "declining_balance"]),
      decliningRate: text,
      startDate: z.string(),
      openingAccumulated: decimalText(t),
      location: text,
    })
    .superRefine((value, ctx) => {
      if (value.method === "declining_balance" && !rateText(t).safeParse(value.decliningRate).success) {
        ctx.addIssue({ code: "custom", path: ["decliningRate"], message: t("decliningRateInvalid") });
      }
      if (value.cost && value.openingAccumulated && dec(value.openingAccumulated).gt(dec(value.cost))) {
        ctx.addIssue({ code: "custom", path: ["openingAccumulated"], message: t("openingTooHigh") });
      }
    });
}
export type AssetValues = z.infer<ReturnType<typeof createAssetSchema>>;

export const emptyAsset: AssetValues = {
  code: "",
  name: "",
  categoryId: "",
  acquisitionDate: "",
  cost: "",
  salvage: "",
  life: "",
  method: "",
  decliningRate: "",
  startDate: "",
  openingAccumulated: "",
  location: "",
};

export function assetToBody(v: AssetValues): S["AssetInput"] {
  return {
    code: v.code || undefined,
    name: v.name,
    category_id: v.categoryId,
    acquisition_date: v.acquisitionDate,
    acquisition_cost: apiDecimal(v.cost),
    salvage_value: v.salvage ? apiDecimal(v.salvage) : undefined,
    useful_life_months: v.life ? Number(v.life) : undefined,
    depreciation_method: v.method || undefined,
    declining_rate: v.method === "declining_balance" ? apiDecimal(v.decliningRate) : undefined,
    depreciation_start_date: v.startDate || undefined,
    opening_accumulated_depreciation: v.openingAccumulated ? apiDecimal(v.openingAccumulated) : undefined,
    location: v.location || null,
  };
}

export function createAssetFromBillSchema(t: ValidationT) {
  return z.object({
    apInvoiceId: z.string().min(1, t("billRequired")),
    lineId: z.string().min(1, t("lineRequired")),
    categoryId: z.string().min(1, t("categoryRequired")),
    name: text,
    code: text,
    salvage: decimalText(t),
    startDate: z.string(),
    location: text,
  });
}
export type AssetFromBillValues = z.infer<ReturnType<typeof createAssetFromBillSchema>>;

export const emptyAssetFromBill: AssetFromBillValues = {
  apInvoiceId: "",
  lineId: "",
  categoryId: "",
  name: "",
  code: "",
  salvage: "",
  startDate: "",
  location: "",
};

export function assetFromBillToBody(v: AssetFromBillValues): S["AssetFromBillInput"] {
  return {
    ap_invoice_id: v.apInvoiceId,
    line_id: v.lineId,
    category_id: v.categoryId,
    name: v.name || undefined,
    code: v.code || undefined,
    salvage_value: v.salvage ? apiDecimal(v.salvage) : undefined,
    depreciation_start_date: v.startDate || undefined,
    location: v.location || null,
  };
}

export function createAssetEditSchema(t: ValidationT) {
  return z.object({
    name: text.min(1, t("nameRequiredShort")),
    categoryId: z.string().min(1, t("categoryRequired")),
    salvage: decimalText(t),
    life: lifeText(t),
    location: text,
  });
}
export type AssetEditValues = z.infer<ReturnType<typeof createAssetEditSchema>>;

export function assetEditToBody(v: AssetEditValues): S["AssetUpdate"] {
  return {
    name: v.name,
    category_id: v.categoryId,
    salvage_value: apiDecimal(v.salvage || "0"),
    useful_life_months: Number(v.life),
    location: v.location || null,
  };
}

export function createDisposeSchema(t: ValidationT) {
  return z
    .object({
      date: z.string().min(1, t("dateRequired")),
      type: z.enum(["sale", "scrap"]),
      proceeds: decimalText(t),
      proceedsAccountId: z.string(),
      notes: text,
    })
    .superRefine((value, ctx) => {
      const proceeds = value.proceeds ? dec(value.proceeds) : new Decimal(0);
      if (value.type === "sale" && !proceeds.gt(0)) {
        ctx.addIssue({ code: "custom", path: ["proceeds"], message: t("proceedsRequired") });
      }
      if (proceeds.gt(0) && !value.proceedsAccountId) {
        ctx.addIssue({ code: "custom", path: ["proceedsAccountId"], message: t("proceedsAccountRequired") });
      }
    });
}
export type DisposeValues = z.infer<ReturnType<typeof createDisposeSchema>>;

export function disposeToBody(v: DisposeValues): S["AssetDisposeInput"] {
  const proceeds = v.type === "sale" || v.proceeds ? apiDecimal(v.proceeds || "0") : undefined;
  return {
    disposal_date: v.date,
    type: v.type,
    proceeds,
    proceeds_account_id: proceeds && dec(proceeds).gt(0) ? v.proceedsAccountId : undefined,
    notes: v.notes || null,
  };
}
