import type { Expense, ExpenseInput, ExpenseUpdate } from "@zerpto/sdk";
import { z } from "zod";
import type { ValidationT } from "./auth";
import { blankInvoiceLine, createLinesSchema, invoiceLinesBody, PAYMENT_METHODS } from "./finance";
import { toDateTime, toDateTimeInput } from "@/lib/format";

const text = z.string().trim();

export function createExpenseSchema(t: ValidationT) {
  return z
    .object({
      vendorId: z.string(),
      payeeName: text,
      expensedAt: z.string().min(1, t("dateRequired")),
      currency: z.string().regex(/^[A-Z]{3}$/, t("currencyRequired")),
      cashAccountId: z.string().min(1, t("cashAccountRequired")),
      method: z.enum(PAYMENT_METHODS),
      reference: text,
      notes: text,
      lines: createLinesSchema(t),
    })
    .superRefine((value, ctx) => {
      if (!value.vendorId && !value.payeeName) {
        ctx.addIssue({ code: "custom", path: ["payeeName"], message: t("payeeRequired") });
      }
    });
}
export type ExpenseValues = z.infer<ReturnType<typeof createExpenseSchema>>;

export const blankExpenseLine = blankInvoiceLine;

export const emptyExpense: Omit<ExpenseValues, "expensedAt" | "currency"> = {
  vendorId: "",
  payeeName: "",
  cashAccountId: "",
  method: "bank_transfer",
  reference: "",
  notes: "",
  lines: [{ ...blankExpenseLine }],
};

export function expenseToValues(expense: Expense, timeZone: string): ExpenseValues {
  return {
    vendorId: expense.vendorId ?? "",
    payeeName: expense.payeeName ?? "",
    expensedAt: toDateTimeInput(expense.expensedAt, timeZone),
    currency: expense.currency,
    cashAccountId: expense.paidVia.cashAccountId ?? "",
    method: expense.method ?? "bank_transfer",
    reference: expense.reference ?? "",
    notes: expense.notes ?? "",
    lines: expense.lines.map((line) => ({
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

export function expenseToBody(v: ExpenseValues, timeZone: string): ExpenseInput {
  return {
    vendorId: v.vendorId || null,
    payeeName: v.payeeName || null,
    expensedAt: toDateTime(v.expensedAt, timeZone),
    currency: v.currency,
    paidVia: { cashAccountId: v.cashAccountId },
    method: v.method,
    reference: v.reference || null,
    notes: v.notes || null,
    lines: invoiceLinesBody(v.lines),
  };
}

export function expenseToUpdateBody(v: ExpenseValues, timeZone: string): ExpenseUpdate {
  return expenseToBody(v, timeZone);
}
