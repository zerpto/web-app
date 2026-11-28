import type { Quotation, QuotationInput, QuotationUpdate } from "@zerpto/sdk";
import Decimal from "decimal.js";
import { z } from "zod";
import { optDate, toDate, toDateInput } from "@/lib/format";
import type { ValidationT } from "./auth";
import { dec, priceText, quantityOrEmpty } from "./operations";

const text = z.string().trim();
const whole = (t: ValidationT) =>
  text.refine((v) => v === "" || /^\d+$/.test(v), t("termsInvalid"));

/**
 * A quotation to a customer. It can answer a request for quotation (the buyer's reference, and per
 * line the deliveries asked for) or stand alone (a line with just a quantity).
 */
export function createQuotationSchema(t: ValidationT) {
  return z
    .object({
      customerId: z.string().min(1, t("partyRequired")),
      quoteDate: z.string().min(1, t("dateRequired")),
      validUntil: z.string(),
      currency: z.string().min(1, t("currencyRequired")),
      notes: text,
      rfqNumber: text,
      rfqDate: z.string(),
      rfqReplyBy: z.string(),
      paymentTermsDays: text.regex(/^\d*$/, t("paymentTermsInvalid")),
      deliveryTerms: z.enum(["", "delivered", "pickup"]),
      leadTimeDays: whole(t),
      sampleAvailable: z.boolean(),
      sampleNote: text,
      freightCost: priceText(t),
      freightIncludedInPrice: z.boolean(),
      freightTaxIncluded: z.boolean(),
      freightTaxRateId: z.string(),
      lines: z
        .array(
          z.object({
            itemId: z.string(),
            description: text.min(1, t("descriptionRequired")),
            specification: text,
            unit: text,
            rfqItemNo: whole(t),
            alternativeForItemNo: whole(t),
            quantity: quantityOrEmpty(t),
            unitPrice: priceText(t),
            taxIncluded: z.boolean(),
            taxRateId: z.string(),
            moq: quantityOrEmpty(t),
            leadTimeDays: whole(t),
            priceBreaks: z.array(
              z.object({
                minQuantity: quantityOrEmpty(t).min(1, t("quantityInvalid")),
                unitPrice: priceText(t).min(1, t("amountInvalid")),
              }),
            ),
            deliveries: z.array(
              z.object({
                shipToName: text,
                shipToAddress: text,
                requestedQuantity: quantityOrEmpty(t),
                requestedDate: z.string(),
                notQuoted: z.boolean(),
                quantityOffered: quantityOrEmpty(t),
                promisedDate: z.string(),
              }),
            ),
          }),
        )
        .min(1, t("linesRequired")),
    })
    .superRefine((value, ctx) => {
      if (value.freightIncludedInPrice) {
        if (value.deliveryTerms === "pickup") {
          ctx.addIssue({
            code: "custom",
            path: ["freightIncludedInPrice"],
            message: t("freightPickupConflict"),
          });
        }
        if (value.freightCost !== "") {
          ctx.addIssue({
            code: "custom",
            path: ["freightCost"],
            message: t("freightIncludedConflict"),
          });
        }
      }
      if (value.freightTaxIncluded && value.freightCost !== "" && !value.freightTaxRateId) {
        ctx.addIssue({ code: "custom", path: ["freightTaxRateId"], message: t("taxRateRequired") });
      }
      value.lines.forEach((line, i) => {
        const priced = line.unitPrice !== "";
        if (priced && line.taxIncluded && !line.taxRateId) {
          ctx.addIssue({
            code: "custom",
            path: ["lines", i, "taxRateId"],
            message: t("taxRateRequired"),
          });
        }
        // A line with no deliveries is a plain quantity.
        if (priced && line.deliveries.length === 0 && line.quantity === "") {
          ctx.addIssue({
            code: "custom",
            path: ["lines", i, "quantity"],
            message: t("quantityInvalid"),
          });
        }
        // The API wants strictly ascending tiers with no repeats.
        const mins = line.priceBreaks.map((tier) => Number(tier.minQuantity.replace(",", ".")));
        mins.forEach((min, j) => {
          if (j > 0 && !(min > mins[j - 1])) {
            ctx.addIssue({
              code: "custom",
              path: ["lines", i, "priceBreaks", j, "minQuantity"],
              message: t("priceBreaksOrder"),
            });
          }
        });
        // Each delivery is offered (an empty offer means the quantity requested) or not quoted.
        line.deliveries.forEach((delivery, j) => {
          if (
            !delivery.notQuoted &&
            priced &&
            delivery.quantityOffered === "" &&
            delivery.requestedQuantity === ""
          ) {
            ctx.addIssue({
              code: "custom",
              path: ["lines", i, "deliveries", j, "quantityOffered"],
              message: t("quantityInvalid"),
            });
          }
        });
      });
    });
}
export type QuotationValues = z.infer<ReturnType<typeof createQuotationSchema>>;
export type QuotationLineValues = QuotationValues["lines"][number];
export type QuotationDeliveryValues = QuotationLineValues["deliveries"][number];

export const blankQuotationDelivery: QuotationDeliveryValues = {
  shipToName: "",
  shipToAddress: "",
  requestedQuantity: "",
  requestedDate: "",
  notQuoted: false,
  quantityOffered: "",
  promisedDate: "",
};

export const blankQuotationLine: QuotationLineValues = {
  itemId: "",
  description: "",
  specification: "",
  unit: "",
  rfqItemNo: "",
  alternativeForItemNo: "",
  quantity: "1",
  unitPrice: "",
  taxIncluded: false,
  taxRateId: "",
  moq: "",
  leadTimeDays: "",
  priceBreaks: [],
  deliveries: [],
};

export const blankQuotation = (currency: string, customerId = ""): QuotationValues => ({
  customerId,
  quoteDate: "",
  validUntil: "",
  currency,
  notes: "",
  rfqNumber: "",
  rfqDate: "",
  rfqReplyBy: "",
  paymentTermsDays: "",
  deliveryTerms: "",
  leadTimeDays: "",
  sampleAvailable: false,
  sampleNote: "",
  freightCost: "",
  freightIncludedInPrice: false,
  freightTaxIncluded: false,
  freightTaxRateId: "",
  lines: [{ ...blankQuotationLine }],
});

const day = (date: Date | null | undefined) => (date ? toDateInput(date) : "");
const number = (value: number | null | undefined) => (value == null ? "" : String(value));

export function quotationToValues(q: Quotation): QuotationValues {
  return {
    customerId: q.customerId,
    quoteDate: toDateInput(q.quoteDate),
    validUntil: day(q.validUntil),
    currency: q.currency,
    notes: q.notes ?? "",
    rfqNumber: q.rfqNumber ?? "",
    rfqDate: day(q.rfqDate),
    rfqReplyBy: day(q.rfqReplyBy),
    paymentTermsDays: number(q.paymentTermsDays),
    deliveryTerms: q.deliveryTerms ?? "",
    leadTimeDays: number(q.leadTimeDays),
    sampleAvailable: q.sampleAvailable ?? false,
    sampleNote: q.sampleNote ?? "",
    freightCost: q.freightCost ?? "",
    freightIncludedInPrice: q.freightIncludedInPrice,
    freightTaxIncluded: q.freightTaxIncluded ?? false,
    freightTaxRateId: q.freightTaxRateId ?? "",
    lines: q.lines.map((line) => ({
      itemId: line.itemId ?? "",
      description: line.description,
      specification: line.specification ?? "",
      unit: line.unit ?? "",
      rfqItemNo: number(line.rfqItemNo),
      alternativeForItemNo: number(line.alternativeForItemNo),
      quantity:
        line.deliveries.length === 0 ? new Decimal(line.totalOfferedQuantity).toString() : "",
      unitPrice: line.unitPrice ?? "",
      taxIncluded: line.taxIncluded,
      taxRateId: line.taxRateId ?? "",
      moq: line.moq ?? "",
      leadTimeDays: number(line.leadTimeDays),
      priceBreaks: line.priceBreaks.map((tier) => ({
        minQuantity: tier.minQuantity,
        unitPrice: tier.unitPrice,
      })),
      deliveries: line.deliveries.map((delivery) => ({
        shipToName: delivery.shipToName ?? "",
        shipToAddress: delivery.shipToAddress ?? "",
        requestedQuantity: delivery.requestedQuantity ?? "",
        requestedDate: day(delivery.requestedDate),
        notQuoted: delivery.notQuoted,
        quantityOffered: delivery.quantityOffered ?? "",
        promisedDate: day(delivery.promisedDate),
      })),
    })),
  };
}

/**
 * The request body. Empty fields are sent as `null`, which on an update clears a value set earlier
 * and on a create is the same as leaving it out; `lines` always replaces the whole list.
 */
export function quotationToUpdate(v: QuotationValues): QuotationUpdate {
  const orNull = (value: string) => value || null;
  return {
    customerId: v.customerId,
    quoteDate: toDate(v.quoteDate),
    validUntil: optDate(v.validUntil) ?? null,
    currency: v.currency,
    notes: orNull(v.notes),
    rfqNumber: orNull(v.rfqNumber),
    rfqDate: optDate(v.rfqDate) ?? null,
    rfqReplyBy: optDate(v.rfqReplyBy) ?? null,
    paymentTermsDays: v.paymentTermsDays ? Number(v.paymentTermsDays) : null,
    deliveryTerms: v.deliveryTerms || null,
    leadTimeDays: v.leadTimeDays ? Number(v.leadTimeDays) : null,
    sampleAvailable: v.sampleAvailable,
    sampleNote: v.sampleAvailable ? orNull(v.sampleNote) : null,
    freightCost: v.freightCost ? dec(v.freightCost) : null,
    freightIncludedInPrice: v.freightIncludedInPrice,
    freightTaxIncluded: v.freightCost ? v.freightTaxIncluded : null,
    freightTaxRateId: orNull(v.freightTaxRateId),
    lines: v.lines.map((line) => ({
      itemId: orNull(line.itemId),
      description: line.description,
      specification: orNull(line.specification),
      unit: orNull(line.unit),
      rfqItemNo: line.rfqItemNo ? Number(line.rfqItemNo) : null,
      alternativeForItemNo: line.alternativeForItemNo ? Number(line.alternativeForItemNo) : null,
      ...(line.deliveries.length === 0 && line.quantity ? { quantity: dec(line.quantity) } : {}),
      unitPrice: line.unitPrice ? dec(line.unitPrice) : null,
      taxRateId: orNull(line.taxRateId),
      taxIncluded: line.taxIncluded,
      moq: line.moq ? dec(line.moq) : null,
      leadTimeDays: line.leadTimeDays ? Number(line.leadTimeDays) : null,
      priceBreaks: line.priceBreaks.map((tier) => ({
        minQuantity: dec(tier.minQuantity),
        unitPrice: dec(tier.unitPrice),
      })),
      deliveries: line.deliveries.map((delivery) => ({
        shipToName: orNull(delivery.shipToName),
        shipToAddress: orNull(delivery.shipToAddress),
        requestedQuantity: delivery.requestedQuantity ? dec(delivery.requestedQuantity) : null,
        requestedDate: optDate(delivery.requestedDate) ?? null,
        notQuoted: delivery.notQuoted,
        quantityOffered:
          delivery.notQuoted || !(delivery.quantityOffered || delivery.requestedQuantity)
            ? null
            : dec(delivery.quantityOffered || delivery.requestedQuantity),
        promisedDate: delivery.notQuoted ? null : (optDate(delivery.promisedDate) ?? null),
      })),
    })),
  };
}

/** The same fields for a new quotation (`valid_until` cannot be `null` there, only left out). */
export function quotationToBody(v: QuotationValues): QuotationInput {
  const { validUntil, lines, ...rest } = quotationToUpdate(v);
  return {
    ...rest,
    customerId: v.customerId,
    quoteDate: toDate(v.quoteDate),
    currency: v.currency,
    validUntil: validUntil ?? undefined,
    lines: lines ?? [],
  };
}
