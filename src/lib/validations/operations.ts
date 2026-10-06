import Decimal from "decimal.js";
import { z } from "zod";
import type { components } from "@/lib/api/schema";
import type { ValidationT } from "./auth";
import { decimalText } from "./finance";

type S = components["schemas"];
const text = z.string().trim();

/** Quantities may have up to four decimals; `allowZero` is for counted stock. */
function quantityText(t: ValidationT, { allowZero = false }: { allowZero?: boolean } = {}) {
  return text.refine((v) => {
    const value = v.replace(",", ".");
    if (!/^\d+(\.\d{1,4})?$/.test(value)) return false;
    return allowZero || Number(value) > 0;
  }, t("quantityInvalid"));
}

// ---- Warehouses ----

export function createWarehouseSchema(t: ValidationT) {
  return z.object({
    code: text.min(1, t("codeRequired")),
    name: text.min(1, t("nameRequiredShort")),
    line1: text,
    city: text,
    province: text,
    postalCode: text,
    country: text.regex(/^([A-Za-z]{2})?$/, t("countryInvalid")),
  });
}
export type WarehouseValues = z.infer<ReturnType<typeof createWarehouseSchema>>;

export const emptyWarehouse: WarehouseValues = { code: "", name: "", line1: "", city: "", province: "", postalCode: "", country: "" };

export function warehouseToValues(warehouse: S["Warehouse"]): WarehouseValues {
  return {
    code: warehouse.code,
    name: warehouse.name,
    line1: warehouse.address?.line1 ?? "",
    city: warehouse.address?.city ?? "",
    province: warehouse.address?.province ?? "",
    postalCode: warehouse.address?.postal_code ?? "",
    country: warehouse.address?.country ?? "",
  };
}

function warehouseAddress(v: WarehouseValues): S["Address"] | undefined {
  const address = {
    line1: v.line1 || undefined,
    city: v.city || undefined,
    province: v.province || undefined,
    postal_code: v.postalCode || undefined,
    country: v.country ? v.country.toUpperCase() : undefined,
  };
  return Object.values(address).some(Boolean) ? address : undefined;
}

export function warehouseToBody(v: WarehouseValues): S["WarehouseInput"] {
  return { code: v.code, name: v.name, address: warehouseAddress(v) };
}

export function warehouseToUpdate(v: WarehouseValues): S["WarehouseUpdate"] {
  return { name: v.name, address: warehouseAddress(v) };
}

// ---- Stock adjustments ----

export function createAdjustmentSchema(t: ValidationT) {
  return z.object({
    warehouseId: z.string().min(1, t("warehouseRequired")),
    date: z.string().min(1, t("dateRequired")),
    reason: text,
    adjustmentAccountId: z.string(),
    lines: z
      .array(z.object({ itemId: z.string().min(1, t("itemRequired")), counted: quantityText(t, { allowZero: true }) }))
      .min(1, t("linesRequired"))
      .superRefine((lines, ctx) => {
        const seen = new Set<string>();
        lines.forEach((line, index) => {
          if (line.itemId && seen.has(line.itemId)) {
            ctx.addIssue({ code: "custom", path: [index, "itemId"], message: t("itemDuplicate") });
          }
          seen.add(line.itemId);
        });
      }),
  });
}
export type AdjustmentValues = z.infer<ReturnType<typeof createAdjustmentSchema>>;

export function adjustmentToBody(v: AdjustmentValues): S["StockAdjustmentInput"] {
  return {
    warehouse_id: v.warehouseId,
    date: v.date,
    reason: v.reason || null,
    adjustment_account_id: v.adjustmentAccountId || undefined,
    lines: v.lines.map((line) => ({
      item_id: line.itemId,
      counted_quantity: new Decimal(line.counted.replace(",", ".")).toFixed(),
    })),
  };
}

// ---- Stock transfers ----

export function createTransferSchema(t: ValidationT) {
  return z
    .object({
      fromWarehouseId: z.string().min(1, t("warehouseRequired")),
      toWarehouseId: z.string().min(1, t("warehouseRequired")),
      date: z.string().min(1, t("dateRequired")),
      lines: z
        .array(z.object({ itemId: z.string().min(1, t("itemRequired")), quantity: quantityText(t) }))
        .min(1, t("linesRequired")),
    })
    .superRefine((value, ctx) => {
      if (value.fromWarehouseId && value.fromWarehouseId === value.toWarehouseId) {
        ctx.addIssue({ code: "custom", path: ["toWarehouseId"], message: t("warehousesDiffer") });
      }
    });
}
export type TransferValues = z.infer<ReturnType<typeof createTransferSchema>>;

export function transferToBody(v: TransferValues): S["StockTransferInput"] {
  return {
    from_warehouse_id: v.fromWarehouseId,
    to_warehouse_id: v.toWarehouseId,
    date: v.date,
    lines: v.lines.map((line) => ({
      item_id: line.itemId,
      quantity: new Decimal(line.quantity.replace(",", ".")).toFixed(),
    })),
  };
}

// ---- Bank accounts ----

export function createBankAccountSchema(t: ValidationT) {
  return z.object({
    name: text.min(1, t("nameRequiredShort")),
    bankName: text.min(1, t("bankNameRequired")),
    accountNumber: text.min(1, t("accountNumberRequired")),
    glAccountId: z.string().min(1, t("accountRequired")),
  });
}
export type BankAccountValues = z.infer<ReturnType<typeof createBankAccountSchema>>;

// ---- Approval rules ----

export function createApprovalRuleSchema(t: ValidationT) {
  return z.object({
    documentType: z.enum(["purchase_order", "ap_invoice", "ap_payment"]),
    threshold: decimalText(t, { required: true }).refine((v) => v !== "", t("amountInvalid")),
    approverRoleId: z.string().min(1, t("roleRequired")),
  });
}
export type ApprovalRuleValues = z.infer<ReturnType<typeof createApprovalRuleSchema>>;

// ---- Webhooks ----

export function createWebhookSchema(t: ValidationT) {
  return z.object({
    url: text.refine((value) => {
      try {
        return new URL(value).protocol === "https:";
      } catch {
        return false;
      }
    }, t("httpsRequired")),
    description: text,
    eventTypes: z.array(z.string()).min(1, t("eventsRequired")),
  });
}
export type WebhookValues = z.infer<ReturnType<typeof createWebhookSchema>>;
