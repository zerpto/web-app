"use client";

// A sales order: the customer, free item lines at their sales price, its delivery details and the
// credit check that confirming goes through. Nothing is saved: there is no API.

import { useCustomerPickerOptions } from "./customer-picker-options";
import { zodResolver } from "@hookform/resolvers/zod";
import { DocFigure } from "@zerpto/ui";
import Decimal from "decimal.js";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckboxField } from "@/components/ui/checkbox-field";
import { SelectField } from "@/components/ui/select-field";
import { TextAreaField } from "@/components/ui/textarea-field";
import { TextField } from "@/components/ui/text-field";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { WAREHOUSES } from "../dummy-data";
import { ITEMS, ITEM_BY_SKU } from "../items-data";
import {
  BASE_CURRENCY,
  DEFAULT_TAX,
  blankLine,
  creditUsed,
  lastSold,
  stockOf,
  totalsOf,
} from "../order-form-data";
import { OrderFormView } from "../order-form-view";
import { OrderLinesCard } from "../order-lines-card";
import { OrderPartyFields } from "../order-party-fields";
import { createOrderSchema, type OrderValues } from "../order-schema";
import { SalesEditSources } from "./sales-edit-parts";
import { SALES_ICON, SalesFlow } from "./sales-flow";
import {
  CUSTOMER_BY_CODE,
  SALESPEOPLE,
  SALES_BY_ID,
  type SalesDoc,
  type SalesLine,
  docsOfStage,
  statusOf,
  totalOf,
} from "./sales-data";
import { CustomerLine, type FormProps, TODAY, addDays } from "./sales-form-shared";

const QUOTATIONS = docsOfStage("quotation");

const lineValues = ({ item, description, qty, unit, price }: SalesLine) => ({
  item,
  description,
  qty,
  unit,
  price,
  tax: DEFAULT_TAX,
});

/** What follows from the customer. */
function customerDefaults(code: string) {
  const customer = CUSTOMER_BY_CODE.get(code);
  if (!customer) return { salesperson: "", paymentTerms: "", address: "" };
  const { line1, district, city, province, postalCode } = customer.address;
  return {
    salesperson: customer.salesperson,
    paymentTerms: `Net ${customer.paymentTermsDays}`,
    address: `${line1}, ${district}, ${city}, ${province} ${postalCode}`,
  };
}

/** The draft's values, or a new order from a customer or quotation when `source` names one. */
function initialValues(doc?: SalesDoc, source = ""): OrderValues {
  const quotation = SALES_BY_ID.get(source);
  const from = doc ?? (quotation?.stage === "quotation" ? quotation : undefined);
  const party = from?.customer ?? (CUSTOMER_BY_CODE.has(source) ? source : "");
  const defaults = customerDefaults(party);
  return {
    party,
    quotation: (doc ? doc.from[0] : from?.id) ?? "",
    date: doc?.date ?? TODAY,
    due: doc?.due ?? addDays(TODAY, 7),
    currency: BASE_CURRENCY,
    warehouse: doc?.warehouse ?? WAREHOUSES[0]?.name ?? "",
    ...defaults,
    salesperson: doc?.salesperson ?? defaults.salesperson,
    customerRef: doc?.customerRef ?? "",
    notes: doc?.notes?.join("\n") ?? "",
    lines: from ? from.lines.map(lineValues) : [{ ...blankLine }],
    files: [],
    attention: "",
    deliveryTerms: "",
    requestedBy: "",
    override: false,
  };
}

export function OrderForm({ doc, source, onDone }: FormProps) {
  return <SalesOrderForm doc={doc} source={source} onDone={onDone} />;
}

function SalesOrderForm({ doc, source, onDone }: FormProps) {
  const customerOptions = useCustomerPickerOptions();
  const t = useTranslations("dummy.sales");
  const to = useTranslations("dummy.orderForm");
  const tp = useTranslations("dummy.po");
  const tf = useTranslations("dummy.poForm");
  const tv = useTranslations("validation");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const tpick = useTranslations("dummy.picker");
  const schema = useMemo(
    () =>
      createOrderSchema(
        tv,
        {
          party: t("form.customerRequired"),
          expectedBeforeOrder: t("form.expectedBeforeOrder"),
          address: to("addressRequired"),
          fileKind: to("fileKind"),
        },
        "salesOrder",
      ),
    [tv, t, to],
  );
  const form = useForm<OrderValues>({
    resolver: zodResolver(schema),
    defaultValues: initialValues(doc, source),
  });
  const {
    control,
    register,
    setValue,
    getValues,
    setError,
    handleSubmit,
    formState: { errors },
  } = form;
  const lineArray = useFieldArray({ control, name: "lines" });
  const [party, currency, due, warehouseName, lines] = useWatch({
    control,
    name: ["party", "currency", "due", "warehouse", "lines"],
  });

  const customer = CUSTOMER_BY_CODE.get(party);
  const money = (value: Decimal) => formatMoney(value.toString(), currency);
  const base = (value: Decimal | string) => formatMoney(value.toString(), BASE_CURRENCY);
  const totals = totalsOf(lines, currency);
  const warehouse = WAREHOUSES.find((w) => w.name === warehouseName);
  // Limits are in the base currency; another currency is checked on confirming, at its rate.
  const checked = !!customer && currency === BASE_CURRENCY;
  const limit = new Decimal(customer?.creditLimit ?? 0);
  const exposure = checked ? creditUsed(customer.code, doc?.id).plus(totals.total) : undefined;
  const overLimit = !!exposure && limit.greaterThan(0) && exposure.greaterThan(limit);

  const invalid = () => toast.error(to("check"));
  const saveDraft = () =>
    void handleSubmit(() => {
      toast.success(doc ? tf("saved", { number: doc.id }) : to("draftCreated"));
      if (overLimit) toast.warning(to("creditWarning"));
      onDone();
    }, invalid)();
  const confirm = () =>
    void handleSubmit((values) => {
      if (overLimit && !values.override) {
        setError("override", { message: to("creditBlocked") });
        toast.error(to("creditBlocked"));
        return;
      }
      toast.success(to("confirmed"));
      onDone();
    }, invalid)();

  function pickCustomer(code: string) {
    const next = customerDefaults(code);
    const opts = { shouldValidate: form.formState.isSubmitted };
    setValue("salesperson", next.salesperson);
    setValue("paymentTerms", next.paymentTerms);
    setValue("address", next.address, opts);
    setValue("override", false);
    // A quotation belongs to its customer.
    if (SALES_BY_ID.get(getValues("quotation"))?.customer !== code) setValue("quotation", "");
  }

  function pickQuotation(id: string) {
    const quotation = SALES_BY_ID.get(id);
    if (!quotation) return;
    if (getValues("party") !== quotation.customer) {
      setValue("party", quotation.customer, { shouldValidate: form.formState.isSubmitted });
      pickCustomer(quotation.customer);
      setValue("quotation", id);
    }
    lineArray.replace(quotation.lines.map(lineValues));
  }

  return (
    <OrderFormView
      form={form}
      orderKind="salesOrder"
      isNew={!doc}
      icon={SALES_ICON.order}
      kind={t("stages.order")}
      title={doc ? doc.id : t("form.newTitle.order")}
      pills={<Badge dot>{tf("draft")}</Badge>}
      primaryLabel={to("confirm")}
      onPrimary={confirm}
      onDraft={saveDraft}
      onCancel={onDone}
      flow={doc && <SalesFlow doc={doc} />}
      party={
        <OrderPartyFields
          form={form}
          locked={!!doc}
          lockedSources={doc && <SalesEditSources doc={doc} />}
          label={t("form.customer")}
          placeholder={t("form.customerPlaceholder")}
          emptyText={t("form.noCustomers")}
          parties={customerOptions}
          quotations={QUOTATIONS.map((q) => {
            const status = statusOf(q);
            return {
              value: q.id,
              title: q.id,
              subtitle: CUSTOMER_BY_CODE.get(q.customer)?.name,
              tag: {
                label: t(`statuses.${status.key}` as Parameters<typeof t>[0]),
                tone: status.tone,
              },
              details: [
                [
                  tpick("quotedOn", { date: formatDay(q.date) }),
                  q.due && tpick("validUntil", { date: formatDay(q.due) }),
                ]
                  .filter(Boolean)
                  .join(" · "),
              ],
              stats: [
                { label: tpick("total"), value: base(totalOf(q)) },
                { label: tpick("lines"), value: String(q.lines.length) },
              ],
            };
          })}
          onParty={pickCustomer}
          onQuotation={pickQuotation}
        >
          {customer && <CustomerLine customer={customer} />}
        </OrderPartyFields>
      }
      figures={
        <>
          <DocFigure
            label={tp("orderTotal")}
            value={money(totals.total)}
            note={tp("lineCount", { count: lines.length })}
          />
          <DocFigure
            label={tp("expectedDelivery")}
            value={due ? formatDay(due) : "—"}
            note={customer ? t("form.termsDays", { days: customer.paymentTermsDays }) : undefined}
          />
          <DocFigure
            label={to("shipFrom")}
            value={warehouse?.name ?? "—"}
            note={warehouse?.address}
          />
          <DocFigure
            label={t("form.creditAfter")}
            value={exposure ? base(exposure) : "—"}
            tone={overLimit ? "danger" : undefined}
            note={
              !customer
                ? t("form.noCustomerYet")
                : !checked
                  ? to("creditForeign", { currency: BASE_CURRENCY })
                  : overLimit
                    ? t("form.overLimit", { amount: base(limit) })
                    : t("form.ofLimit", { amount: base(limit) })
            }
            bars={
              exposure && limit.greaterThan(0)
                ? [{ label: t("form.creditUsed"), value: exposure.dividedBy(limit).toNumber() }]
                : undefined
            }
          />
        </>
      }
      alert={
        overLimit ? (
          <Alert>
            <p>{to("overCredit", { amount: base(exposure!.minus(limit)) })}</p>
            <div className="mt-2">
              <Controller
                name="override"
                control={control}
                render={({ field }) => (
                  <CheckboxField
                    checked={field.value}
                    onChange={(value) => {
                      field.onChange(value);
                      form.clearErrors("override");
                    }}
                    label={to("override")}
                    error={errors.override?.message}
                  />
                )}
              />
            </div>
            <p className="mt-1 text-xs">{to("overrideHint")}</p>
          </Alert>
        ) : undefined
      }
      lines={
        <OrderLinesCard
          form={form}
          lineArray={lineArray}
          items={ITEMS.filter((item) => item.salesPrice && item.status === "active")}
          priceOf={(item) => item.salesPrice}
          money={money}
          hintOf={(sku, qty) => {
            const stock = stockOf(sku);
            const last = lastSold(sku, party, doc?.id);
            const unit = ITEM_BY_SKU.get(sku)?.unit ?? "";
            return {
              text: [
                stock && to("onHand", { qty: format.number(stock.toNumber()), unit }),
                last ? to("lastSold", { price: base(last.price), doc: last.doc }) : to("neverSold"),
              ]
                .filter(Boolean)
                .join(" · "),
              warning: stock && Number(qty) > stock.toNumber() ? to("shortStock") : undefined,
            };
          }}
        />
      }
      delivery={
        <>
          <Controller
            name="warehouse"
            control={control}
            render={({ field, fieldState }) => (
              <SelectField
                label={to("shipFrom")}
                value={field.value || undefined}
                placeholder={tf("choose")}
                onChange={field.onChange}
                options={WAREHOUSES.map((w) => ({
                  value: w.name,
                  label: w.name,
                  description: w.address,
                }))}
                error={fieldState.error?.message}
              />
            )}
          />
          <TextAreaField
            label={to("address")}
            rows={3}
            error={errors.address?.message}
            {...register("address")}
          />
          {customer && (
            <div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setValue("address", customerDefaults(party).address)}
              >
                {to("useCustomerAddress")}
              </Button>
            </div>
          )}
        </>
      }
      commercial={
        <>
          <TextField
            label={t("form.customerRef")}
            hint={t("form.customerRefHint")}
            {...register("customerRef")}
          />
          <Controller
            name="salesperson"
            control={control}
            render={({ field }) => (
              <SelectField
                label={t("form.salesperson")}
                value={field.value || undefined}
                placeholder={tf("choose")}
                onChange={field.onChange}
                options={SALESPEOPLE.map((v) => ({ value: v, label: v }))}
              />
            )}
          />
        </>
      }
    />
  );
}
