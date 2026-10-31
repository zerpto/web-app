import type {
  ApInvoice,
  ApInvoiceInput,
  ArInvoice,
  ArInvoiceInput,
  BusinessPartner,
  CustomerInput,
  CustomerUpdate,
  InvoiceLine,
  InvoiceLineInput,
  Item,
  ItemInput,
  ItemUpdate,
  JournalEntryInput,
  PurchaseOrderInput,
  QuotationInput,
  SalesOrderInput,
  TaxRateInput,
} from "@zerpto/sdk";
import { optDate, toDate, toDateInput } from "@/lib/format";
import Decimal from "decimal.js";
import { z } from "zod";
import type { ValidationT } from "./auth";
import { addressFromApi, addressToBody, emptyAddress } from "@/lib/address";
import { createAddressSchema, normalizeTaxId } from "./platform";

const text = z.string().trim();

/** Optional decimal typed by a person: "1500000", "1.500,50" is not accepted (use a dot). */
export function decimalText(
  t: ValidationT,
  { required = false, max }: { required?: boolean; max?: number } = {},
) {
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
    address: createAddressSchema(t),
  });
}
export type PartyValues = z.infer<ReturnType<typeof createPartySchema>>;

export const emptyParty: PartyValues = {
  // The API's default payment terms are 30 days.
  code: "",
  name: "",
  email: "",
  phone: "",
  taxId: "",
  paymentTermsDays: "30",
  address: emptyAddress,
};

type Party = BusinessPartner;

export function partyToValues(party: Party): PartyValues {
  return {
    code: party.code,
    name: party.name,
    email: party.email ?? "",
    phone: party.phone ?? "",
    taxId: party.taxId ?? "",
    paymentTermsDays: party.paymentTermsDays?.toString() ?? "",
    address: addressFromApi(party.address),
  };
}

/** Shared by `CustomerInput` and `VendorInput` (identical shapes). */
export function partyToBody(v: PartyValues): CustomerInput {
  return {
    code: v.code,
    name: v.name,
    email: v.email || null,
    phone: v.phone || null,
    taxId: normalizeTaxId(v.taxId) || null,
    // Left empty, the API applies its default (30 days).
    paymentTermsDays: v.paymentTermsDays === "" ? undefined : Number(v.paymentTermsDays),
    address: addressToBody(v.address),
  };
}

/**
 * Only the fields the user changed (`dirty` is react-hook-form's `dirtyFields`). An address is
 * sent whole, because it replaces the old one.
 */
export function partyToUpdate(
  v: PartyValues,
  dirty: Partial<Record<keyof PartyValues, unknown>>,
): CustomerUpdate {
  const body: CustomerUpdate = {};
  if (dirty.code) body.code = v.code;
  if (dirty.name) body.name = v.name;
  if (dirty.email) body.email = v.email || null;
  if (dirty.phone) body.phone = v.phone || null;
  if (dirty.taxId) body.taxId = normalizeTaxId(v.taxId) || null;
  if (dirty.paymentTermsDays && v.paymentTermsDays !== "")
    body.paymentTermsDays = Number(v.paymentTermsDays);
  if (dirty.address) body.address = addressToBody(v.address);
  return body;
}

// ---- Items ----

const normalizeDecimal = (value: string) => value.trim().replace(",", ".");

export function createItemSchema(t: ValidationT) {
  return z
    .object({
      sku: text.min(1, t("skuRequired")),
      name: text.min(1, t("nameRequiredShort")),
      description: text,
      type: z.enum(["goods", "service"]),
      unit: text,
      units: z.array(
        z.object({
          unit: text.min(1, t("unitRequired")),
          // How many base units one of this unit holds: greater than zero.
          factor: text.refine((v) => {
            const value = normalizeDecimal(v);
            return /^\d+(\.\d{1,4})?$/.test(value) && new Decimal(value).gt(0);
          }, t("factorInvalid")),
          salesPrice: decimalText(t),
          purchasePrice: decimalText(t),
        }),
      ),
      salesPrice: decimalText(t),
      purchasePrice: decimalText(t),
      salesAccountId: z.string(),
      purchaseAccountId: z.string(),
      taxRateId: z.string(),
      isStocked: z.boolean(),
      defaultWarehouseId: z.string(),
    })
    .superRefine((value, ctx) => {
      // Stock has to be somewhere: a tracked item needs its default warehouse.
      if (value.type === "goods" && value.isStocked && !value.defaultWarehouseId) {
        ctx.addIssue({
          code: "custom",
          path: ["defaultWarehouseId"],
          message: t("warehouseRequired"),
        });
      }
      // A unit's name differs from the base unit and from the item's other units.
      const seen = new Set([value.unit.trim().toLowerCase()].filter(Boolean));
      value.units.forEach((row, index) => {
        const name = row.unit.trim().toLowerCase();
        if (!name) return;
        if (seen.has(name))
          ctx.addIssue({
            code: "custom",
            path: ["units", index, "unit"],
            message: t("unitDuplicate"),
          });
        seen.add(name);
      });
    });
}
export type ItemValues = z.infer<ReturnType<typeof createItemSchema>>;

export const emptyItem: ItemValues = {
  sku: "",
  name: "",
  description: "",
  type: "goods",
  unit: "",
  units: [],
  salesPrice: "",
  purchasePrice: "",
  salesAccountId: "",
  purchaseAccountId: "",
  taxRateId: "",
  isStocked: false,
  defaultWarehouseId: "",
};

export function itemToValues(item: Item): ItemValues {
  return {
    sku: item.sku,
    name: item.name,
    description: item.description ?? "",
    type: item.type,
    unit: item.unit ?? "",
    units: item.units.map((unit) => ({
      unit: unit.unit,
      factor: unit.factor,
      salesPrice: unit.salesPrice?.amount ?? "",
      purchasePrice: unit.purchasePrice?.amount ?? "",
    })),
    salesPrice: item.salesPrice?.amount ?? "",
    purchasePrice: item.purchasePrice?.amount ?? "",
    salesAccountId: item.salesAccountId ?? "",
    purchaseAccountId: item.purchaseAccountId ?? "",
    taxRateId: item.taxRateId ?? "",
    isStocked: item.isStocked ?? false,
    defaultWarehouseId: item.defaultWarehouseId ?? "",
  };
}

const money = (amount: string, currency: string) =>
  amount === ""
    ? undefined
    : { amount: new Decimal(normalizeDecimal(amount)).toFixed(2), currency };

/** `units` replaces the whole list on the API, so it is always sent in full. */
function unitsToBody(v: ItemValues, currency: string): ItemInput["units"] {
  return v.units.map((row) => ({
    unit: row.unit.trim(),
    factor: new Decimal(normalizeDecimal(row.factor)).toString(),
    salesPrice: money(row.salesPrice, currency),
    purchasePrice: money(row.purchasePrice, currency),
  }));
}

export function itemToBody(v: ItemValues, currency: string): ItemInput {
  return {
    sku: v.sku,
    name: v.name,
    description: v.description || null,
    type: v.type,
    unit: v.unit || undefined,
    units: unitsToBody(v, currency),
    salesPrice: money(v.salesPrice, currency),
    purchasePrice: money(v.purchasePrice, currency),
    salesAccountId: v.salesAccountId || null,
    purchaseAccountId: v.purchaseAccountId || null,
    taxRateId: v.taxRateId || null,
    // Only goods can be stocked.
    isStocked: v.type === "goods" && v.isStocked,
    defaultWarehouseId: v.type === "goods" && v.isStocked ? v.defaultWarehouseId || null : null,
  };
}

/**
 * Only the fields the user changed (`dirty` is react-hook-form's `dirtyFields`), so an untouched
 * base unit can't trip `unit_locked`. A price left empty can't be cleared, only changed.
 */
export function itemToUpdate(
  v: ItemValues,
  dirty: Partial<Record<keyof ItemValues, unknown>>,
  currency: string,
): ItemUpdate {
  const body: ItemUpdate = {};
  if (dirty.sku) body.sku = v.sku;
  if (dirty.name) body.name = v.name;
  if (dirty.description) body.description = v.description || null;
  if (dirty.type) body.type = v.type;
  if (dirty.unit) body.unit = v.unit || undefined;
  if (dirty.units) body.units = unitsToBody(v, currency);
  if (dirty.salesPrice) body.salesPrice = money(v.salesPrice, currency);
  if (dirty.purchasePrice) body.purchasePrice = money(v.purchasePrice, currency);
  if (dirty.salesAccountId) body.salesAccountId = v.salesAccountId || null;
  if (dirty.purchaseAccountId) body.purchaseAccountId = v.purchaseAccountId || null;
  if (dirty.taxRateId) body.taxRateId = v.taxRateId || null;
  if (dirty.type || dirty.isStocked || dirty.defaultWarehouseId) {
    const stocked = v.type === "goods" && v.isStocked;
    body.isStocked = stocked;
    body.defaultWarehouseId = stocked ? v.defaultWarehouseId || null : null;
  }
  return body;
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
  code: "",
  name: "",
  rate: "",
  type: "ppn_output",
  accountId: "",
};

export function taxRateToBody(v: TaxRateValues): TaxRateInput {
  return {
    code: v.code,
    name: v.name,
    rate: Number(v.rate.replace(",", ".")).toFixed(2),
    type: v.type,
    accountId: v.accountId,
  };
}

// ---- Chart of accounts ----

export function createAccountSchema(t: ValidationT) {
  return z.object({
    code: text.min(1, t("codeRequired")),
    name: text.min(1, t("nameRequiredShort")),
    description: text,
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
          ctx.addIssue({
            code: "custom",
            path: ["lines", index, d.isZero() ? "debit" : "credit"],
            message: t("lineAmountOne"),
          });
        }
      });
      if (!debit.equals(credit)) {
        ctx.addIssue({ code: "custom", path: ["lines"], message: t("notBalanced") });
      }
    });
}
export type JournalValues = z.infer<ReturnType<typeof createJournalSchema>>;

export function journalToBody(v: JournalValues): JournalEntryInput {
  const money = (value: string) => new Decimal(value.replace(",", ".") || 0).toFixed(2);
  return {
    date: toDate(v.date),
    description: v.description,
    currency: v.currency,
    lines: v.lines.map((line) => ({
      accountId: line.accountId,
      description: line.description || null,
      debit: money(line.debit),
      credit: money(line.credit),
    })),
  };
}

// ---- Sales invoices and purchase bills ----

type AnyInvoiceRecord = ArInvoice | ApInvoice;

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
        /** Set on bills made from receipts; kept so saving a draft doesn't unlink the line. */
        receiptLineId: z.string(),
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
    /** AP only: uploaded vendor invoice (`/v1/purchasing/invoice-documents`) and down payments. */
    documentId: z.string(),
    applyDownPayments: z.boolean(),
    lines: createLinesSchema(t),
  });
}
export type InvoiceValues = z.infer<ReturnType<typeof createInvoiceSchema>>;

export const blankInvoiceLine: InvoiceValues["lines"][number] = {
  itemId: "",
  description: "",
  quantity: "1",
  unitPrice: "",
  taxRateId: "",
  accountId: "",
  receiptLineId: "",
};

export function invoiceToValues(invoice: AnyInvoiceRecord): InvoiceValues {
  return {
    partyId: "customerId" in invoice ? invoice.customerId : invoice.vendorId,
    vendorInvoiceNumber:
      "vendorInvoiceNumber" in invoice ? (invoice.vendorInvoiceNumber ?? "") : "",
    invoiceDate: toDateInput(invoice.invoiceDate),
    dueDate: toDateInput(invoice.dueDate),
    currency: invoice.currency,
    notes: invoice.notes ?? "",
    documentId: "documentId" in invoice ? (invoice.documentId ?? "") : "",
    applyDownPayments: "applyDownPayments" in invoice ? Boolean(invoice.applyDownPayments) : false,
    lines: invoice.lines.map((line) => ({
      itemId: line.itemId ?? "",
      description: line.description,
      quantity: new Decimal(line.quantity).toString(),
      unitPrice: line.unitPrice,
      taxRateId: line.taxRateId ?? "",
      accountId: line.accountId,
      receiptLineId: line.receiptLineId ?? "",
    })),
  };
}

export function invoiceLinesBody(lines: InvoiceValues["lines"]): InvoiceLineInput[] {
  return lines.map((line) => ({
    itemId: line.itemId || null,
    description: line.description,
    quantity: new Decimal(line.quantity.replace(",", ".")).toFixed(),
    unitPrice: new Decimal(line.unitPrice.replace(",", ".")).toFixed(2),
    taxRateId: line.taxRateId || null,
    accountId: line.accountId || undefined,
    receiptLineId: line.receiptLineId || undefined,
  }));
}

export function arInvoiceBody(v: InvoiceValues): ArInvoiceInput {
  return {
    customerId: v.partyId,
    invoiceDate: toDate(v.invoiceDate),
    dueDate: optDate(v.dueDate),
    currency: v.currency,
    notes: v.notes || null,
    lines: invoiceLinesBody(v.lines),
  };
}

export function apInvoiceBody(v: InvoiceValues): ApInvoiceInput {
  return {
    vendorId: v.partyId,
    vendorInvoiceNumber: v.vendorInvoiceNumber || null,
    invoiceDate: toDate(v.invoiceDate),
    dueDate: optDate(v.dueDate),
    currency: v.currency,
    notes: v.notes || null,
    documentId: v.documentId || null,
    applyDownPayments: v.applyDownPayments,
    lines: invoiceLinesBody(v.lines),
  };
}

// ---- Payments ----

export const PAYMENT_METHODS = ["bank_transfer", "cash", "other"] as const;

export function createPaymentSchema(t: ValidationT) {
  return z.object({
    partyId: z.string().min(1, t("partyRequired")),
    paymentDate: z.string().min(1, t("dateRequired")),
    currency: z.string().regex(/^[A-Z]{3}$/, t("currencyRequired")),
    method: z.enum(PAYMENT_METHODS),
    reference: text,
    cashAccountId: z.string().min(1, t("cashAccountRequired")),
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
  lines: InvoiceLine[];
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
      itemId: line.itemId ?? "",
      description: line.description,
      quantity: new Decimal(line.quantity).toString(),
      unitPrice: line.unitPrice,
      taxRateId: line.taxRateId ?? "",
      accountId: line.accountId,
      receiptLineId: "",
    })),
  };
}

export function quotationBody(v: OrderValues): QuotationInput {
  return {
    customerId: v.partyId,
    quoteDate: toDate(v.date),
    validUntil: optDate(v.secondDate),
    currency: v.currency,
    notes: v.notes || null,
    lines: invoiceLinesBody(v.lines),
  };
}

export function salesOrderBody(v: OrderValues): SalesOrderInput {
  return {
    customerId: v.partyId,
    orderDate: toDate(v.date),
    deliveryDate: optDate(v.secondDate),
    currency: v.currency,
    notes: v.notes || null,
    lines: invoiceLinesBody(v.lines),
  };
}

export function purchaseOrderBody(v: OrderValues): PurchaseOrderInput {
  return {
    vendorId: v.partyId,
    orderDate: toDate(v.date),
    expectedDate: optDate(v.secondDate),
    currency: v.currency,
    notes: v.notes || null,
    lines: invoiceLinesBody(v.lines),
  };
}
