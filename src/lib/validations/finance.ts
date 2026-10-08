import Decimal from "decimal.js";
import { z } from "zod";
import type { components } from "@/lib/api/schema";
import type { ValidationT } from "./auth";
import { normalizeTaxId } from "./platform";

type S = components["schemas"];
const text = z.string().trim();

/** Optional decimal typed by a person: "1500000", "1.500,50" is not accepted (use a dot). */
export function decimalText(t: ValidationT, { required = false, max }: { required?: boolean; max?: number } = {}) {
  return text.refine((value) => {
    if (value === "") return !required;
    if (!/^\d+(\.\d{1,2})?$/.test(value.replace(",", "."))) return false;
    return max === undefined || Number(value.replace(",", ".")) <= max;
  }, t("amountInvalid"));
}

// ---- Customers & vendors ----

export function createPartySchema(t: ValidationT) {
  return z.object({
    code: text.min(1, t("codeRequired")),
    name: text.min(1, t("nameRequiredShort")),
    email: text.refine((v) => v === "" || z.email().safeParse(v).success, t("emailInvalid")),
    phone: text,
    taxId: text.refine((value) => {
      const digits = normalizeTaxId(value);
      return digits.length === 0 || digits.length === 15 || digits.length === 16;
    }, t("taxIdInvalid")),
    paymentTermsDays: text.regex(/^\d{0,4}$/, t("termsInvalid")),
    line1: text,
    line2: text,
    city: text,
    province: text,
    postalCode: text,
    country: text.regex(/^([A-Za-z]{2})?$/, t("countryInvalid")),
  });
}
export type PartyValues = z.infer<ReturnType<typeof createPartySchema>>;

export const emptyParty: PartyValues = {
  code: "", name: "", email: "", phone: "", taxId: "", paymentTermsDays: "",
  line1: "", line2: "", city: "", province: "", postalCode: "", country: "ID",
};

type Party = S["Customer"] | S["Vendor"];

export function partyToValues(party: Party): PartyValues {
  return {
    code: party.code,
    name: party.name,
    email: party.email ?? "",
    phone: party.phone ?? "",
    taxId: party.tax_id ?? "",
    paymentTermsDays: party.payment_terms_days?.toString() ?? "",
    line1: party.address?.line1 ?? "",
    line2: party.address?.line2 ?? "",
    city: party.address?.city ?? "",
    province: party.address?.province ?? "",
    postalCode: party.address?.postal_code ?? "",
    country: party.address?.country ?? "",
  };
}

/** Shared by `CustomerInput` and `VendorInput` (identical shapes). */
export function partyToBody(v: PartyValues): S["CustomerInput"] {
  const address = {
    line1: v.line1 || undefined,
    line2: v.line2 || null,
    city: v.city || undefined,
    province: v.province || undefined,
    postal_code: v.postalCode || undefined,
    country: v.country ? v.country.toUpperCase() : undefined,
  };
  const hasAddress = Object.values(address).some((value) => value);
  return {
    code: v.code,
    name: v.name,
    email: v.email || null,
    phone: v.phone || null,
    tax_id: normalizeTaxId(v.taxId) || null,
    payment_terms_days: Number(v.paymentTermsDays || 0),
    address: hasAddress ? address : undefined,
  };
}

// ---- Items ----

export function createItemSchema(t: ValidationT) {
  return z.object({
    sku: text.min(1, t("skuRequired")),
    name: text.min(1, t("nameRequiredShort")),
    description: text,
    type: z.enum(["goods", "service"]),
    unit: text,
    salesPrice: decimalText(t),
    purchasePrice: decimalText(t),
    salesAccountId: z.string(),
    purchaseAccountId: z.string(),
    taxRateId: z.string(),
    isStocked: z.boolean(),
    defaultWarehouseId: z.string(),
  }).superRefine((value, ctx) => {
    // Stock has to be somewhere: a tracked item needs its default warehouse.
    if (value.type === "goods" && value.isStocked && !value.defaultWarehouseId) {
      ctx.addIssue({ code: "custom", path: ["defaultWarehouseId"], message: t("warehouseRequired") });
    }
  });
}
export type ItemValues = z.infer<ReturnType<typeof createItemSchema>>;

export const emptyItem: ItemValues = {
  sku: "", name: "", description: "", type: "goods", unit: "", salesPrice: "", purchasePrice: "",
  salesAccountId: "", purchaseAccountId: "", taxRateId: "", isStocked: false, defaultWarehouseId: "",
};

export function itemToValues(item: S["Item"]): ItemValues {
  return {
    sku: item.sku,
    name: item.name,
    description: item.description ?? "",
    type: item.type,
    unit: item.unit ?? "",
    salesPrice: item.sales_price?.amount ?? "",
    purchasePrice: item.purchase_price?.amount ?? "",
    salesAccountId: item.sales_account_id ?? "",
    purchaseAccountId: item.purchase_account_id ?? "",
    taxRateId: item.tax_rate_id ?? "",
    isStocked: item.is_stocked ?? false,
    defaultWarehouseId: item.default_warehouse_id ?? "",
  };
}

export function itemToBody(v: ItemValues, currency: string): S["ItemInput"] {
  const money = (amount: string) =>
    amount === "" ? undefined : { amount: Number(amount.replace(",", ".")).toFixed(2), currency };
  return {
    sku: v.sku,
    name: v.name,
    description: v.description || null,
    type: v.type,
    unit: v.unit || undefined,
    sales_price: money(v.salesPrice),
    purchase_price: money(v.purchasePrice),
    sales_account_id: v.salesAccountId || null,
    purchase_account_id: v.purchaseAccountId || null,
    tax_rate_id: v.taxRateId || null,
    // Only goods can be stocked.
    is_stocked: v.type === "goods" && v.isStocked,
    default_warehouse_id: v.type === "goods" && v.isStocked ? v.defaultWarehouseId || null : null,
  };
}

// ---- Tax rates ----

export function createTaxRateSchema(t: ValidationT) {
  return z.object({
    code: text.min(1, t("codeRequired")),
    name: text.min(1, t("nameRequiredShort")),
    rate: decimalText(t, { required: true, max: 100 }).refine((v) => v !== "", t("rateInvalid")),
    type: z.enum(["ppn_output", "ppn_input", "pph_23", "other"]),
    accountId: z.string().min(1, t("accountRequired")),
  });
}
export type TaxRateValues = z.infer<ReturnType<typeof createTaxRateSchema>>;

export const emptyTaxRate: TaxRateValues = {
  code: "", name: "", rate: "", type: "ppn_output", accountId: "",
};

export function taxRateToBody(v: TaxRateValues): S["TaxRateInput"] {
  return {
    code: v.code,
    name: v.name,
    rate: Number(v.rate.replace(",", ".")).toFixed(2),
    type: v.type,
    account_id: v.accountId,
  };
}

// ---- Chart of accounts ----

export function createAccountSchema(t: ValidationT) {
  return z.object({
    code: text.min(1, t("codeRequired")),
    name: text.min(1, t("nameRequiredShort")),
    type: z.enum(["asset", "liability", "equity", "revenue", "expense"]),
    parentId: z.string(),
    isPostable: z.boolean(),
  });
}
export type AccountValues = z.infer<ReturnType<typeof createAccountSchema>>;

// ---- Journal entries ----

export function createJournalSchema(t: ValidationT) {
  const amount = decimalText(t);
  return z
    .object({
      date: z.string().min(1, t("dateRequired")),
      description: text.min(1, t("descriptionRequired")),
      currency: z.string().regex(/^[A-Z]{3}$/, t("currencyRequired")),
      lines: z
        .array(
          z.object({
            accountId: z.string().min(1, t("lineAccountRequired")),
            description: text,
            debit: amount,
            credit: amount,
          }),
        )
        .min(2, t("linesMin")),
    })
    .superRefine((value, ctx) => {
      let debit = new Decimal(0);
      let credit = new Decimal(0);
      value.lines.forEach((line, index) => {
        const d = new Decimal(line.debit.replace(",", ".") || 0);
        const c = new Decimal(line.credit.replace(",", ".") || 0);
        debit = debit.plus(d);
        credit = credit.plus(c);
        // Exactly one of debit or credit is non-zero.
        if (d.isZero() === c.isZero()) {
          ctx.addIssue({ code: "custom", path: ["lines", index, d.isZero() ? "debit" : "credit"], message: t("lineAmountOne") });
        }
      });
      if (!debit.equals(credit)) {
        ctx.addIssue({ code: "custom", path: ["lines"], message: t("notBalanced") });
      }
    });
}
export type JournalValues = z.infer<ReturnType<typeof createJournalSchema>>;

export function journalToBody(v: JournalValues): S["JournalEntryInput"] {
  const money = (value: string) => new Decimal(value.replace(",", ".") || 0).toFixed(2);
  return {
    date: v.date,
    description: v.description,
    currency: v.currency,
    lines: v.lines.map((line) => ({
      account_id: line.accountId,
      description: line.description || null,
      debit: money(line.debit),
      credit: money(line.credit),
    })),
  };
}

// ---- Sales invoices and purchase bills ----

type AnyInvoiceRecord = S["ArInvoice"] | S["ApInvoice"];

/** Line items shared by invoices, bills, quotations and orders. */
export function createLinesSchema(t: ValidationT) {
  const quantity = text.refine(
    (v) => /^\d+(\.\d{1,4})?$/.test(v.replace(",", ".")) && Number(v.replace(",", ".")) > 0,
    t("quantityInvalid"),
  );
  return z
    .array(
      z.object({
        itemId: z.string(),
        description: text.min(1, t("lineDescriptionRequired")),
        quantity,
        unitPrice: decimalText(t, { required: true }).refine((v) => v !== "", t("amountInvalid")),
        taxRateId: z.string(),
        accountId: z.string(),
      }),
    )
    .min(1, t("linesRequired"));
}

export function createInvoiceSchema(t: ValidationT) {
  return z.object({
    partyId: z.string().min(1, t("partyRequired")),
    vendorInvoiceNumber: text,
    invoiceDate: z.string().min(1, t("dateRequired")),
    dueDate: z.string(),
    currency: z.string().regex(/^[A-Z]{3}$/, t("currencyRequired")),
    notes: text,
    lines: createLinesSchema(t),
  });
}
export type InvoiceValues = z.infer<ReturnType<typeof createInvoiceSchema>>;

export const blankInvoiceLine: InvoiceValues["lines"][number] = {
  itemId: "", description: "", quantity: "1", unitPrice: "", taxRateId: "", accountId: "",
};

export function invoiceToValues(invoice: AnyInvoiceRecord): InvoiceValues {
  return {
    partyId: "customer_id" in invoice ? invoice.customer_id : invoice.vendor_id,
    vendorInvoiceNumber: "vendor_invoice_number" in invoice ? (invoice.vendor_invoice_number ?? "") : "",
    invoiceDate: invoice.invoice_date,
    dueDate: invoice.due_date,
    currency: invoice.currency,
    notes: invoice.notes ?? "",
    lines: invoice.lines.map((line) => ({
      itemId: line.item_id ?? "",
      description: line.description,
      quantity: new Decimal(line.quantity).toString(),
      unitPrice: line.unit_price,
      taxRateId: line.tax_rate_id ?? "",
      accountId: line.account_id,
    })),
  };
}

export function invoiceLinesBody(lines: InvoiceValues["lines"]): S["InvoiceLineInput"][] {
  return lines.map((line) => ({
    item_id: line.itemId || null,
    description: line.description,
    quantity: new Decimal(line.quantity.replace(",", ".")).toFixed(),
    unit_price: new Decimal(line.unitPrice.replace(",", ".")).toFixed(2),
    tax_rate_id: line.taxRateId || null,
    account_id: line.accountId || undefined,
  }));
}

export function arInvoiceBody(v: InvoiceValues): S["ArInvoiceInput"] {
  return {
    customer_id: v.partyId,
    invoice_date: v.invoiceDate,
    due_date: v.dueDate || undefined,
    currency: v.currency,
    notes: v.notes || null,
    lines: invoiceLinesBody(v.lines),
  };
}

export function apInvoiceBody(v: InvoiceValues): S["ApInvoiceInput"] {
  return {
    vendor_id: v.partyId,
    vendor_invoice_number: v.vendorInvoiceNumber || null,
    invoice_date: v.invoiceDate,
    due_date: v.dueDate || undefined,
    currency: v.currency,
    notes: v.notes || null,
    lines: invoiceLinesBody(v.lines),
  };
}

// ---- Payments ----

export const PAYMENT_METHODS = ["bank_transfer", "cash", "card", "other"] as const;

export function createPaymentSchema(t: ValidationT) {
  return z.object({
    partyId: z.string().min(1, t("partyRequired")),
    paymentDate: z.string().min(1, t("dateRequired")),
    currency: z.string().regex(/^[A-Z]{3}$/, t("currencyRequired")),
    method: z.enum(PAYMENT_METHODS),
    reference: text,
    bankAccountId: z.string().min(1, t("bankRequired")),
  });
}
export type PaymentValues = z.infer<ReturnType<typeof createPaymentSchema>>;

// ---- Quotations, sales orders and purchase orders ----

export function createOrderSchema(t: ValidationT) {
  return z.object({
    partyId: z.string().min(1, t("partyRequired")),
    date: z.string().min(1, t("dateRequired")),
    secondDate: z.string(),
    currency: z.string().regex(/^[A-Z]{3}$/, t("currencyRequired")),
    notes: text,
    lines: createLinesSchema(t),
  });
}
export type OrderValues = z.infer<ReturnType<typeof createOrderSchema>>;

type OrderRecord = {
  currency: string;
  notes?: string | null;
  lines: S["InvoiceLine"][];
};

export function orderToValues(
  order: OrderRecord & { partyId: string; date: string; secondDate?: string | null },
): OrderValues {
  return {
    partyId: order.partyId,
    date: order.date,
    secondDate: order.secondDate ?? "",
    currency: order.currency,
    notes: order.notes ?? "",
    lines: order.lines.map((line) => ({
      itemId: line.item_id ?? "",
      description: line.description,
      quantity: new Decimal(line.quantity).toString(),
      unitPrice: line.unit_price,
      taxRateId: line.tax_rate_id ?? "",
      accountId: line.account_id,
    })),
  };
}

export function quotationBody(v: OrderValues): S["QuotationInput"] {
  return {
    customer_id: v.partyId,
    quote_date: v.date,
    valid_until: v.secondDate || undefined,
    currency: v.currency,
    notes: v.notes || null,
    lines: invoiceLinesBody(v.lines),
  };
}

export function salesOrderBody(v: OrderValues): S["SalesOrderInput"] {
  return {
    customer_id: v.partyId,
    order_date: v.date,
    delivery_date: v.secondDate || undefined,
    currency: v.currency,
    notes: v.notes || null,
    lines: invoiceLinesBody(v.lines),
  };
}

export function purchaseOrderBody(v: OrderValues): S["PurchaseOrderInput"] {
  return {
    vendor_id: v.partyId,
    order_date: v.date,
    expected_date: v.secondDate || undefined,
    currency: v.currency,
    notes: v.notes || null,
    lines: invoiceLinesBody(v.lines),
  };
}
