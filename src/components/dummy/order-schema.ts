// The values and validation of the dummy purchase and sales order forms. One shape for both: the
// fields a kind does not use stay empty.

import Decimal from "decimal.js";
import { z } from "zod";
import type { ValidationT } from "@/lib/validations/auth";
import type { EditableAttachment } from "@zerpto/ui/attachments";

export type OrderKind = "purchaseOrder" | "salesOrder";

export const isAmount = (value: string) => /^\d+(\.\d{1,4})?$/.test(value);

export type OrderMessages = {
  party: string;
  expectedBeforeOrder: string;
  address: string;
  fileKind: string;
};

export function createOrderSchema(tv: ValidationT, messages: OrderMessages, kind: OrderKind) {
  const line = z.object({
    item: z.string().min(1, tv("itemRequired")),
    description: z.string().trim().min(1, tv("lineDescriptionRequired")),
    qty: z
      .string()
      .trim()
      .refine((v) => isAmount(v) && new Decimal(v).greaterThan(0), tv("quantityInvalid")),
    unit: z.string().trim(),
    price: z.string().trim().refine(isAmount, tv("amountInvalid")),
    tax: z.string(),
  });
  return z
    .object({
      party: z.string().min(1, messages.party),
      quotation: z.string(),
      date: z.string().min(1, tv("dateRequired")),
      due: z.string(),
      currency: z.string().min(1, tv("currencyRequired")),
      warehouse: z.string().min(1, tv("warehouseRequired")),
      paymentTerms: z.string(),
      notes: z.string(),
      lines: z.array(line).min(1, tv("linesRequired")),
      files: z.array(z.custom<EditableAttachment>()),
      // Purchase order.
      attention: z.string().trim(),
      deliveryTerms: z.string(),
      requestedBy: z.string().trim(),
      // Sales order.
      customerRef: z.string().trim(),
      salesperson: z.string(),
      address: z.string().trim(),
      override: z.boolean(),
    })
    .superRefine((values, ctx) => {
      if (values.due && values.due < values.date) {
        ctx.addIssue({ code: "custom", path: ["due"], message: messages.expectedBeforeOrder });
      }
      if (kind === "salesOrder" && !values.address) {
        ctx.addIssue({ code: "custom", path: ["address"], message: messages.address });
      }
      values.lines.forEach((l, i) => {
        if (l.item && values.lines.findIndex((other) => other.item === l.item) < i) {
          ctx.addIssue({
            code: "custom",
            path: ["lines", i, "item"],
            message: tv("itemDuplicate"),
          });
        }
      });
      values.files.forEach((file, i) => {
        if (!file.kind) {
          ctx.addIssue({ code: "custom", path: ["files", i, "kind"], message: messages.fileKind });
        }
      });
    });
}

export type OrderValues = z.infer<ReturnType<typeof createOrderSchema>>;
export type OrderLine = OrderValues["lines"][number];
