import type { Income, IncomeInput, IncomeUpdate } from "@zerpto/sdk";
import { z } from "zod";
import type { ValidationT } from "./auth";
import { blankInvoiceLine, createLinesSchema, invoiceLinesBody, PAYMENT_METHODS } from "./finance";
import { toDateTime, toDateTimeInput } from "@/lib/format";

const text = z.string().trim();

export function createIncomeSchema(t: ValidationT) {
  return z
    .object({
      customerId: z.string(),
      payerName: text,
      incomedAt: z.string().min(1, t("dateRequired")),
      currency: z.string().regex(/^[A-Z]{3}$/, t("currencyRequired")),
      cashAccountId: z.string().min(1, t("cashAccountRequired")),
      method: z.enum(PAYMENT_METHODS),
      reference: text,
      notes: text,
      lines: createLinesSchema(t),
    })
    .superRefine((value, ctx) => {
      if (!value.customerId && !value.payerName) {
        ctx.addIssue({ code: "custom", path: ["payerName"], message: t("payerRequired") });
      }
    });
}
export type IncomeValues = z.infer<ReturnType<typeof createIncomeSchema>>;

export const blankIncomeLine = blankInvoiceLine;

export const emptyIncome: Omit<IncomeValues, "incomedAt" | "currency"> = {
  customerId: "",
  payerName: "",
  cashAccountId: "",
  method: "bank_transfer",
  reference: "",
  notes: "",
  lines: [{ ...blankIncomeLine }],
};

export function incomeToValues(income: Income, timeZone: string): IncomeValues {
  return {
    customerId: income.customerId ?? "",
    payerName: income.payerName ?? "",
    incomedAt: toDateTimeInput(income.incomedAt, timeZone),
    currency: income.currency,
    cashAccountId: income.cashAccountId,
    method: income.method === "card" ? "other" : (income.method ?? "bank_transfer"),
    reference: income.reference ?? "",
    notes: income.notes ?? "",
    lines: income.lines.map((line) => ({
      itemId: line.itemId ?? "",
      description: line.description,
      quantity: line.quantity,
      unitPrice: line.unitPrice,
      taxRateId: line.taxRateId ?? "",
      accountId: line.accountId,
      receiptLineId: "",
    })),
  };
}

export function incomeToBody(v: IncomeValues, timeZone: string): IncomeInput {
  return {
    customerId: v.customerId || null,
    payerName: v.payerName || null,
    incomedAt: toDateTime(v.incomedAt, timeZone),
    currency: v.currency,
    cashAccountId: v.cashAccountId,
    method: v.method,
    reference: v.reference || null,
    notes: v.notes || null,
    lines: invoiceLinesBody(v.lines),
  };
}

export function incomeToUpdateBody(v: IncomeValues, timeZone: string): IncomeUpdate {
  return incomeToBody(v, timeZone);
}
