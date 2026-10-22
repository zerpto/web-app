import type {
  StockAdjustmentInput,
  StockTransferInput,
  Warehouse,
  WarehouseInput,
  WarehouseUpdate,
} from "@zerpto/sdk";
import { addressFromApi, addressToBody, emptyAddress } from "@/lib/address";
import { toDate } from "@/lib/format";
import Decimal from "decimal.js";
import { z } from "zod";
import type { ValidationT } from "./auth";
import { decimalText } from "./finance";
import { createAddressSchema } from "./platform";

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
    address: createAddressSchema(t),
  });
}
export type WarehouseValues = z.infer<ReturnType<typeof createWarehouseSchema>>;

export const emptyWarehouse: WarehouseValues = { code: "", name: "", address: emptyAddress };

export function warehouseToValues(warehouse: Warehouse): WarehouseValues {
  return { code: warehouse.code, name: warehouse.name, address: addressFromApi(warehouse.address) };
}

export function warehouseToBody(v: WarehouseValues): WarehouseInput {
  return { code: v.code, name: v.name, address: addressToBody(v.address) };
}

/** Only the sections the user changed (`dirty` is react-hook-form's `dirtyFields`). */
export function warehouseToUpdate(
  v: WarehouseValues,
  dirty: Partial<Record<keyof WarehouseValues, unknown>>,
): WarehouseUpdate {
  return {
    ...(dirty.name ? { name: v.name } : {}),
    ...(dirty.address ? { address: addressToBody(v.address) } : {}),
  };
}

// ---- Stock adjustments ----

export function createAdjustmentSchema(t: ValidationT) {
  return z.object({
    warehouseId: z.string().min(1, t("warehouseRequired")),
    date: z.string().min(1, t("dateRequired")),
    reason: text,
    adjustmentAccountId: z.string(),
    lines: z
      .array(
        z.object({
          itemId: z.string().min(1, t("itemRequired")),
          counted: quantityText(t, { allowZero: true }),
        }),
      )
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

export function adjustmentToBody(v: AdjustmentValues): StockAdjustmentInput {
  return {
    warehouseId: v.warehouseId,
    date: toDate(v.date),
    reason: v.reason || null,
    adjustmentAccountId: v.adjustmentAccountId || undefined,
    lines: v.lines.map((line) => ({
      itemId: line.itemId,
      countedQuantity: new Decimal(line.counted.replace(",", ".")).toFixed(),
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
        .array(
          z.object({ itemId: z.string().min(1, t("itemRequired")), quantity: quantityText(t) }),
        )
        .min(1, t("linesRequired")),
    })
    .superRefine((value, ctx) => {
      if (value.fromWarehouseId && value.fromWarehouseId === value.toWarehouseId) {
        ctx.addIssue({ code: "custom", path: ["toWarehouseId"], message: t("warehousesDiffer") });
      }
    });
}
export type TransferValues = z.infer<ReturnType<typeof createTransferSchema>>;

export function transferToBody(v: TransferValues): StockTransferInput {
  return {
    fromWarehouseId: v.fromWarehouseId,
    toWarehouseId: v.toWarehouseId,
    date: toDate(v.date),
    lines: v.lines.map((line) => ({
      itemId: line.itemId,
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
