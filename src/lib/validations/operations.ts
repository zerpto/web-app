import type {
  Rfq,
  RfqInput,
  RfqQuote,
  RfqQuoteInput,
  RfqQuoteUpdate,
  RfqUpdate,
  StockAdjustmentInput,
  StockTransferInput,
  Warehouse,
  WarehouseInput,
  WarehouseUpdate,
} from "@zerpto/sdk";
import { addressFromApi, addressToBody, emptyAddress } from "@/lib/address";
import { optDate, toDate, toDateInput } from "@/lib/format";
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

// ---- Cash accounts ----

export const CASH_ACCOUNT_KIND_VALUES = ["bank", "e_wallet", "cash"] as const;

export function createCashAccountSchema(t: ValidationT) {
  return z
    .object({
      kind: z.enum(CASH_ACCOUNT_KIND_VALUES),
      name: text.min(1, t("nameRequiredShort")),
      bankName: text,
      accountNumber: text,
      glAccountId: z.string().min(1, t("accountRequired")),
    })
    .superRefine((value, ctx) => {
      if (value.kind !== "bank") return;
      if (!value.bankName) {
        ctx.addIssue({ code: "custom", path: ["bankName"], message: t("bankNameRequired") });
      }
      if (!value.accountNumber) {
        ctx.addIssue({
          code: "custom",
          path: ["accountNumber"],
          message: t("accountNumberRequired"),
        });
      }
    });
}
export type CashAccountValues = z.infer<ReturnType<typeof createCashAccountSchema>>;

// ---- Credit cards ----

export function createCreditCardSchema(t: ValidationT, { editing = false } = {}) {
  return z.object({
    name: text.min(1, t("nameRequiredShort")),
    bankName: text.min(1, t("bankNameRequired")),
    // The API only ever returns the masked number, so when editing, empty means "keep it".
    cardNumber: text.refine(
      (value) => (editing && value === "") || /^[\d\s-]{4,}$/.test(value),
      t("cardNumberInvalid"),
    ),
    creditLimit: decimalText(t),
    glAccountId: z.string().min(1, t("accountRequired")),
  });
}
export type CreditCardValues = z.infer<ReturnType<typeof createCreditCardSchema>>;

// ---- Credit card payments ----

export function createCreditCardPaymentSchema(t: ValidationT) {
  return z.object({
    creditCardId: z.string().min(1, t("creditCardRequired")),
    cashAccountId: z.string().min(1, t("cashAccountRequired")),
    amount: decimalText(t, { required: true }).refine((v) => v !== "", t("amountInvalid")),
    currency: z.string().regex(/^[A-Z]{3}$/, t("currencyRequired")),
    paymentDate: text.min(1, t("dateRequired")),
    reference: text,
    notes: text,
  });
}
export type CreditCardPaymentValues = z.infer<ReturnType<typeof createCreditCardPaymentSchema>>;

// ---- Cash transfers ----

export function createCashTransferSchema(t: ValidationT) {
  return z
    .object({
      fromCashAccountId: z.string().min(1, t("cashAccountRequired")),
      toCashAccountId: z.string().min(1, t("cashAccountRequired")),
      amount: decimalText(t, { required: true }).refine((v) => v !== "", t("amountInvalid")),
      currency: z.string().regex(/^[A-Z]{3}$/, t("currencyRequired")),
      transferDate: text.min(1, t("dateRequired")),
      reference: text,
      notes: text,
      // Optional cost of the transfer; an empty or zero amount means none.
      feeAmount: decimalText(t),
      feeAccountId: z.string(),
      feeBorneBy: z.enum(CASH_TRANSFER_FEE_BORNE_BY),
    })
    .superRefine((value, ctx) => {
      if (value.fromCashAccountId && value.fromCashAccountId === value.toCashAccountId) {
        ctx.addIssue({
          code: "custom",
          path: ["toCashAccountId"],
          message: t("cashAccountsDiffer"),
        });
      }
      const fee = transferFee(value.feeAmount);
      if (!fee) return;
      if (!value.feeAccountId) {
        ctx.addIssue({ code: "custom", path: ["feeAccountId"], message: t("accountRequired") });
      }
      // Taken out of what the destination receives, the fee has to leave something to receive.
      if (
        value.feeBorneBy === "destination" &&
        /^\d+(\.\d+)?$/.test(value.amount.replace(",", ".")) &&
        fee.gte(value.amount.replace(",", "."))
      ) {
        ctx.addIssue({ code: "custom", path: ["feeAmount"], message: t("feeExceedsAmount") });
      }
    });
}

export const CASH_TRANSFER_FEE_BORNE_BY = ["source", "destination"] as const;

/** The fee typed into a transfer form as a `Decimal`, or null when there is none (empty, zero or invalid). */
export function transferFee(value: string) {
  if (!/^\d+(\.\d+)?$/.test(value.replace(",", "."))) return null;
  const fee = new Decimal(value.replace(",", "."));
  return fee.isZero() ? null : fee;
}
export type CashTransferValues = z.infer<ReturnType<typeof createCashTransferSchema>>;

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

// ---- Requests for quotation ----

export function createRfqSchema(t: ValidationT) {
  return z
    .object({
      rfqDate: z.string().min(1, t("dateRequired")),
      replyBy: z.string().min(1, t("dateRequired")),
      currency: z.string().min(1, t("currencyRequired")),
      notes: text,
      vendorIds: z.array(z.string()).min(1, t("vendorsRequired")),
      lines: z
        .array(
          z.object({
            itemId: z.string(),
            description: text.min(1, t("descriptionRequired")),
            quantity: quantityText(t),
          }),
        )
        .min(1, t("linesRequired")),
    })
    .superRefine((value, ctx) => {
      if (value.rfqDate && value.replyBy && value.replyBy < value.rfqDate) {
        ctx.addIssue({ code: "custom", path: ["replyBy"], message: t("replyByInvalid") });
      }
    });
}
export type RfqValues = z.infer<ReturnType<typeof createRfqSchema>>;

export function rfqToValues(rfq: Rfq): RfqValues {
  return {
    rfqDate: toDateInput(rfq.rfqDate),
    replyBy: toDateInput(rfq.replyBy),
    currency: rfq.currency,
    notes: rfq.notes ?? "",
    vendorIds: rfq.vendorIds,
    lines: rfq.lines.map((line) => ({
      itemId: line.itemId ?? "",
      description: line.description,
      quantity: line.quantity,
    })),
  };
}

function rfqLines(v: RfqValues) {
  return v.lines.map((line) => ({
    ...(line.itemId && { itemId: line.itemId }),
    description: line.description,
    quantity: new Decimal(line.quantity.replace(",", ".")).toFixed(),
  }));
}

export function rfqToBody(v: RfqValues): RfqInput {
  return {
    rfqDate: toDate(v.rfqDate),
    replyBy: toDate(v.replyBy),
    currency: v.currency,
    ...(v.notes && { notes: v.notes }),
    vendorIds: v.vendorIds,
    lines: rfqLines(v),
  };
}

export function rfqToUpdate(v: RfqValues): RfqUpdate {
  return {
    rfqDate: toDate(v.rfqDate),
    replyBy: toDate(v.replyBy),
    currency: v.currency,
    notes: v.notes,
    vendorIds: v.vendorIds,
    lines: rfqLines(v),
  };
}

/** One vendor's reply: a price per request line, left empty for a line the vendor does not offer. */
export function createRfqQuoteSchema(t: ValidationT) {
  return z
    .object({
      vendorId: z.string().min(1, t("vendorRequired")),
      quoteDate: z.string().min(1, t("dateRequired")),
      validUntil: z.string(),
      leadTimeDays: text.refine((v) => v === "" || /^\d+$/.test(v), t("termsInvalid")),
      notes: text,
      lines: z.array(
        z.object({
          rfqLineId: z.string(),
          unitPrice: decimalText(t),
          taxRateId: z.string(),
        }),
      ),
    })
    .superRefine((value, ctx) => {
      if (value.lines.every((line) => line.unitPrice === "")) {
        ctx.addIssue({ code: "custom", path: ["lines"], message: t("allLinesMissing") });
      }
    });
}
export type RfqQuoteValues = z.infer<ReturnType<typeof createRfqQuoteSchema>>;

export function quoteToValues(rfq: Rfq, quote: RfqQuote): RfqQuoteValues {
  const byLine = new Map(quote.lines.map((line) => [line.rfqLineId, line]));
  return {
    vendorId: quote.vendorId,
    quoteDate: toDateInput(quote.quoteDate),
    validUntil: quote.validUntil ? toDateInput(quote.validUntil) : "",
    leadTimeDays: quote.leadTimeDays == null ? "" : String(quote.leadTimeDays),
    notes: quote.notes ?? "",
    lines: rfq.lines.map((line) => {
      const offer = byLine.get(line.id);
      return {
        rfqLineId: line.id,
        unitPrice: offer?.unitPrice ?? "",
        taxRateId: offer?.taxRateId ?? "",
      };
    }),
  };
}

function quoteLines(v: RfqQuoteValues) {
  return v.lines.map((line) => ({
    rfqLineId: line.rfqLineId,
    // A line the vendor does not offer has no price (null on the wire).
    unitPrice:
      line.unitPrice === "" ? null : new Decimal(line.unitPrice.replace(",", ".")).toFixed(),
    ...(line.taxRateId && { taxRateId: line.taxRateId }),
  }));
}

export function quoteToBody(v: RfqQuoteValues): RfqQuoteInput {
  return {
    vendorId: v.vendorId,
    quoteDate: toDate(v.quoteDate),
    ...(v.validUntil && { validUntil: toDate(v.validUntil) }),
    ...(v.leadTimeDays !== "" && { leadTimeDays: Number(v.leadTimeDays) }),
    ...(v.notes && { notes: v.notes }),
    lines: quoteLines(v),
  } as RfqQuoteInput;
}

export function quoteToUpdate(v: RfqQuoteValues): RfqQuoteUpdate {
  return {
    quoteDate: toDate(v.quoteDate),
    validUntil: optDate(v.validUntil),
    ...(v.leadTimeDays !== "" && { leadTimeDays: Number(v.leadTimeDays) }),
    notes: v.notes,
    lines: quoteLines(v),
  } as RfqQuoteUpdate;
}
