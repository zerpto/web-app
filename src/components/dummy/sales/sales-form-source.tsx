"use client";

// A delivery (from a sales order) and an invoice (from a delivery): the source fills the lines,
// and only the quantity of each is typed, up to what the source still has.

import { zodResolver } from "@hookform/resolvers/zod";
import {
  DocAside,
  DocAsideSection,
  DocCard,
  DocFigure,
  type EditableColumn,
  EditableTable,
  TableTotals,
} from "@zerpto/ui";
import Decimal from "decimal.js";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { SelectField } from "@/components/ui/select-field";
import { TextAreaField } from "@/components/ui/textarea-field";
import { TextField } from "@/components/ui/text-field";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import type { ValidationT } from "@/lib/validations/auth";
import { WAREHOUSES } from "../dummy-data";
import { tableCardBody } from "../line-table";
import { LockedSource } from "@zerpto/ui";
import { RichPicker, type RichOption } from "@zerpto/ui";
import { useCustomerPickerOptions } from "./customer-picker-options";
import { SalesEditSources } from "./sales-edit-parts";
import { SalesFlow, SalesLink } from "./sales-flow";
import {
  COURIERS,
  CURRENCY,
  CUSTOMER_BY_CODE,
  SALES_BY_ID,
  type SalesDoc,
  TAX_RATE,
  postedOfStage,
  statusOf,
  sum,
  totalOf,
} from "./sales-data";
import {
  CustomerLine,
  FormPage,
  type FormProps,
  TODAY,
  addDays,
  dec,
  isAmount,
  owedBy,
  useSaved,
} from "./sales-form-shared";

type FormT = ReturnType<typeof useTranslations<"dummy.sales.form">>;

type Line = {
  item: string;
  description: string;
  unit: string;
  price: string;
  order: string;
  /** What the source has: ordered, or delivered. */
  total: string;
  /** What can still be taken from it. */
  max: string;
  qty: string;
};

type Values = {
  /** Who it is for: chosen first on a new document, then the source of that customer. */
  customer: string;
  source: string;
  date: string;
  due: string;
  warehouse: string;
  courier: string;
  tracking: string;
  recipient: string;
  taxInvoice: string;
  notes: string;
  lines: Line[];
};

function createSchema(tv: ValidationT, t: FormT, kind: "delivery" | "invoice") {
  const text = z.string().trim();
  const line = z.object({
    item: z.string(),
    description: z.string(),
    unit: z.string(),
    price: z.string(),
    order: z.string(),
    total: z.string(),
    max: z.string(),
    qty: text.refine((v) => v === "" || isAmount(v), tv("quantityInvalid")),
  });
  return z
    .object({
      customer: z.string(),
      source: z.string().min(1, t(kind === "delivery" ? "orderRequired" : "deliveryRequired")),
      date: z.string().min(1, tv("dateRequired")),
      due: kind === "invoice" ? z.string().min(1, tv("dateRequired")) : z.string(),
      warehouse: kind === "delivery" ? z.string().min(1, tv("warehouseRequired")) : z.string(),
      courier: z.string(),
      tracking: text,
      recipient: text,
      taxInvoice: text,
      notes: z.string(),
      lines: z.array(line),
    })
    .superRefine((values, ctx) => {
      const from = SALES_BY_ID.get(values.source);
      if (from && values.date && values.date < from.date) {
        ctx.addIssue({ code: "custom", path: ["date"], message: t("dateBeforeSource") });
      }
      if (kind === "invoice" && values.due && values.due < values.date) {
        ctx.addIssue({ code: "custom", path: ["due"], message: t("dueBeforeDate") });
      }
      values.lines.forEach((l, i) => {
        if (dec(l.qty).greaterThan(l.max)) {
          ctx.addIssue({
            code: "custom",
            path: ["lines", i, "qty"],
            message: t("aboveRemaining", { max: l.max }),
          });
        }
      });
      if (values.source && !values.lines.some((l) => dec(l.qty).greaterThan(0))) {
        ctx.addIssue({ code: "custom", path: ["lines"], message: t("nothingEntered") });
      }
    });
}

/** The quantity of an item on other documents of `kind`, matched on `key` (order or delivery). */
const taken = (
  kind: "delivery" | "invoice",
  key: "order" | "delivery",
  id: string,
  item: string,
  except?: string,
) =>
  sum(
    postedOfStage(kind)
      .filter((d) => d.id !== except)
      .flatMap((d) => d.lines)
      .filter((l) => l[key] === id && l.item === item)
      .map((l) => new Decimal(l.qty)),
  );

/** The lines a source document offers; `doc` is the one being edited, so its own are not "taken". */
function linesFrom(kind: "delivery" | "invoice", from: SalesDoc, doc?: SalesDoc): Line[] {
  return from.lines.map((l) => {
    const used = taken(kind, kind === "delivery" ? "order" : "delivery", from.id, l.item, doc?.id);
    const max = Decimal.max(new Decimal(l.qty).minus(used), 0).toString();
    const own = doc?.lines.find((d) => d.item === l.item);
    return {
      item: l.item,
      description: l.description,
      unit: l.unit,
      price: l.price,
      order: kind === "delivery" ? from.id : (l.order ?? ""),
      total: l.qty,
      max,
      qty: doc && doc.from.includes(from.id) ? (own?.qty ?? "0") : max,
    };
  });
}

/** The documents a new delivery or invoice can start from, with the edited one's own source. */
function sources(kind: "delivery" | "invoice", doc?: SalesDoc) {
  return postedOfStage(kind === "delivery" ? "order" : "delivery").filter(
    (from) =>
      !!doc?.from.includes(from.id) ||
      (!from.draft && linesFrom(kind, from, doc).some((l) => new Decimal(l.max).greaterThan(0))),
  );
}

/**
 * The documents a new delivery (sales orders) or invoice (deliveries) can start from, as options of
 * the large picker: number, customer, dates, what is left, the value and where it stands.
 */
function useSourceOptions(kind: "delivery" | "invoice"): (RichOption & { customer: string })[] {
  const t = useTranslations("dummy.picker");
  const ts = useTranslations("dummy.sales.statuses");
  const format = useFormatter();
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  return sources(kind).map((d) => {
    const left = sum(linesFrom(kind, d).map((l) => new Decimal(l.max)));
    const units = (value: Decimal) => t("units", { count: format.number(value.toNumber()) });
    const status = statusOf(d);
    const orders = [...new Set(d.lines.map((l) => l.order).filter(Boolean))];
    return {
      value: d.id,
      customer: d.customer,
      title: d.id,
      subtitle: CUSTOMER_BY_CODE.get(d.customer)?.name,
      tag:
        kind === "delivery"
          ? { label: ts(status.key), tone: status.tone }
          : status.key === "invoiced"
            ? { label: t("partlyInvoiced"), tone: "brand" as const }
            : { label: t("notInvoiced"), tone: "neutral" as const },
      details: [
        kind === "delivery"
          ? [
              t("orderedOn", { date: formatDay(d.date) }),
              d.due && t("expectedOn", { date: formatDay(d.due) }),
            ]
              .filter(Boolean)
              .join(" · ")
          : [
              t("deliveredOn", { date: formatDay(d.date) }),
              orders.length > 0 && t("orderRef", { orders: orders.join(", ") }),
            ]
              .filter(Boolean)
              .join(" · "),
      ],
      stats: [
        { label: t(kind === "delivery" ? "leftToDeliver" : "leftToInvoice"), value: units(left) },
        {
          label: t(kind === "delivery" ? "orderTotal" : "deliveryValue"),
          value: formatMoney(totalOf(d).toString(), CURRENCY),
        },
      ],
    };
  });
}

function initialValues(kind: "delivery" | "invoice", doc?: SalesDoc, source?: string): Values {
  const wanted = doc ? doc.from[0] : source;
  const from = sources(kind, doc).find((d) => d.id === wanted);
  const customer = from ? CUSTOMER_BY_CODE.get(from.customer) : undefined;
  const date = doc?.date ?? TODAY;
  return {
    customer: from?.customer ?? "",
    source: from?.id ?? "",
    date,
    due: kind === "invoice" ? (doc?.due ?? addDays(date, customer?.paymentTermsDays ?? 30)) : "",
    warehouse: doc?.warehouse ?? from?.warehouse ?? WAREHOUSES[0]?.name ?? "",
    courier: doc?.courier ?? COURIERS[0],
    tracking: doc?.tracking ?? "",
    recipient: doc?.recipient ?? customer?.contacts[0]?.name ?? "",
    taxInvoice: doc?.taxInvoice ?? "",
    notes: doc?.notes?.join("\n") ?? "",
    lines: from ? linesFrom(kind, from, doc) : [],
  };
}

function useSourceForm(kind: "delivery" | "invoice", { doc, source, onDone }: FormProps) {
  const t = useTranslations("dummy.sales.form");
  const tv = useTranslations("validation");
  const formatMoney = useFormatMoney();
  const schema = useMemo(() => createSchema(tv, t, kind), [tv, t, kind]);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: initialValues(kind, doc, source),
  });
  const { fields, replace } = useFieldArray({ control: form.control, name: "lines" });
  const [picked, pickedCustomer, date, due, lines] = useWatch({
    control: form.control,
    name: ["source", "customer", "date", "due", "lines"],
  });
  const saved = useSaved(kind, doc, onDone);
  const from = SALES_BY_ID.get(picked);
  const customer = CUSTOMER_BY_CODE.get(pickedCustomer || from?.customer || "");
  const money = (value: Decimal) => formatMoney(value.toString(), CURRENCY);
  const subtotal = sum(lines.map((l) => dec(l.qty).times(l.price)));
  const tax = subtotal.times(TAX_RATE).toDecimalPlaces(0);

  /** A new customer: a source of another customer is dropped, with its lines. */
  function pickCustomer(code: string) {
    form.setValue("customer", code, { shouldDirty: true });
    const current = SALES_BY_ID.get(form.getValues("source"));
    if (current && current.customer !== code) {
      form.setValue("source", "", { shouldDirty: true });
      replace([]);
    }
    const buyer = CUSTOMER_BY_CODE.get(code);
    if (kind === "invoice" && buyer && !form.getValues("source")) {
      form.setValue("due", addDays(form.getValues("date"), buyer.paymentTermsDays));
    }
  }

  function pick(id: string) {
    const next = SALES_BY_ID.get(id);
    if (!next) return;
    form.setValue("customer", next.customer, { shouldDirty: true });
    const buyer = CUSTOMER_BY_CODE.get(next.customer);
    replace(linesFrom(kind, next, doc));
    if (kind === "delivery") {
      form.setValue("warehouse", next.warehouse ?? form.getValues("warehouse"));
      form.setValue("recipient", buyer?.contacts[0]?.name ?? "");
    } else {
      form.setValue("due", addDays(form.getValues("date"), buyer?.paymentTermsDays ?? 30));
    }
  }

  return {
    form,
    fields,
    lines,
    date,
    due,
    from,
    customer,
    money,
    subtotal,
    tax,
    total: subtotal.plus(tax),
    pick,
    pickCustomer,
    saved,
  };
}

type SourceState = ReturnType<typeof useSourceForm>;

function SourcePicker({
  kind,
  doc,
  nested,
  state: { form, customer, from, pick, pickCustomer },
}: {
  kind: "delivery" | "invoice";
  doc?: SalesDoc;
  /** The source comes from the page's address: read only, with a link back to it. */
  nested?: boolean;
  state: SourceState;
}) {
  const t = useTranslations("dummy.sales.form");
  const td = useTranslations("dummy");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const tpick = useTranslations("dummy.picker");
  const options = useSourceOptions(kind);
  const customerOptions = useCustomerPickerOptions(false);
  const owners = new Set(options.map((o) => o.customer));
  if (doc && from) {
    return (
      <div className="flex flex-col gap-3">
        {customer && <CustomerLine customer={customer} />}
        <SalesEditSources doc={doc} />
      </div>
    );
  }
  if (nested && from) {
    return (
      <div className="flex flex-col gap-3">
        {customer && <CustomerLine customer={customer} />}
        <LockedSource
          label={t(kind === "delivery" ? "salesOrder" : "delivery")}
          number={<SalesLink doc={from} />}
          meta={formatDay(from.date)}
          value={formatMoney(totalOf(from).toString(), CURRENCY)}
          hint={td("fromSource.sourceHint")}
        />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <Controller
        name="customer"
        control={form.control}
        render={({ field }) => (
          <RichPicker
            label={t("customer")}
            value={field.value}
            autoFocus
            onChange={(code) => {
              field.onChange(code);
              pickCustomer(code);
            }}
            options={customerOptions.filter((o) => owners.has(o.value))}
            placeholder={tpick("customerPlaceholder")}
            emptyText={tpick("noCustomers")}
          />
        )}
      />
      <div>
        <Controller
          name="source"
          control={form.control}
          render={({ field, fieldState }) => (
            <RichPicker
              label={t(kind === "delivery" ? "salesOrder" : "delivery")}
              value={field.value}
              disabled={!customer}
              size="md"
              onChange={(id) => {
                field.onChange(id);
                pick(id);
              }}
              options={options.filter((o) => o.customer === customer?.code)}
              placeholder={tpick(
                !customer
                  ? "pickCustomerFirst"
                  : kind === "delivery"
                    ? "orderPlaceholder"
                    : "deliveryPlaceholder",
              )}
              emptyText={tpick(kind === "delivery" ? "noOrders" : "noDeliveries")}
              error={fieldState.error?.message}
            />
          )}
        />
      </div>
      {from && (
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          {t("source")}: <SalesLink doc={from} className="font-mono" />
        </p>
      )}
      {customer && <CustomerLine customer={customer} />}
    </div>
  );
}

function SourceLines({
  kind,
  state: { form, fields, lines, money, subtotal, tax, total },
}: {
  kind: "delivery" | "invoice";
  state: SourceState;
}) {
  const t = useTranslations("dummy.sales.form");
  const tp = useTranslations("dummy.po");
  const format = useFormatter();
  const {
    register,
    formState: { errors },
  } = form;
  const number = (value: Decimal | string) => format.number(new Decimal(value).toNumber());
  const plain = (value: React.ReactNode) => <span className="block px-3 py-2">{value}</span>;

  const columns: EditableColumn<(typeof fields)[number]>[] = [
    {
      id: "item",
      header: tp("item"),
      frozen: true,
      cell: ({ row }) => (
        <span className="block truncate py-2 pr-3" title={`${row.description} · ${row.item}`}>
          <span className="font-medium text-zinc-900 dark:text-white">{row.description}</span>
        </span>
      ),
    },
    {
      id: "code",
      header: tp("code"),
      cell: ({ row }) => plain(<span className="font-mono text-[11px]">{row.item}</span>),
    },
    {
      id: "total",
      header: t(kind === "delivery" ? "ordered" : "delivered"),
      align: "right",
      cell: ({ row }) => plain(number(row.total)),
    },
    {
      id: "max",
      header: t(kind === "delivery" ? "remaining" : "toBill"),
      align: "right",
      cell: ({ row }) => plain(number(row.max)),
    },
    {
      id: "qty",
      header: t(kind === "delivery" ? "toDeliver" : "billedNow"),
      align: "right",
      className: "w-32",
      cell: ({ index }) => (
        <TextField
          seamless
          align="right"
          inputMode="decimal"
          label={t(kind === "delivery" ? "toDeliver" : "billedNow")}
          error={errors.lines?.[index]?.qty?.message}
          {...register(`lines.${index}.qty`)}
        />
      ),
    },
    { id: "unit", header: t("unit"), cell: ({ row }) => plain(row.unit) },
    ...(kind === "invoice"
      ? ([
          {
            id: "price",
            header: tp("unitPrice", { currency: CURRENCY }),
            align: "right",
            cell: ({ row }) => plain(number(row.price)),
          },
          {
            id: "amount",
            header: tp("amount", { currency: CURRENCY }),
            align: "right",
            cell: ({ index }) =>
              plain(
                <span className="font-medium text-zinc-900 dark:text-white">
                  {number(dec(lines[index]?.qty).times(lines[index]?.price ?? 0))}
                </span>,
              ),
          },
        ] satisfies EditableColumn<(typeof fields)[number]>[])
      : []),
  ];

  return (
    <DocCard
      title={tp("items")}
      subtitle={fields.length ? tp("lineCount", { count: fields.length }) : t("pickSource")}
      bodyClassName={tableCardBody}
    >
      <EditableTable
        columns={columns}
        rows={fields}
        rowKey={(row) => row.id}
        frozenWidth="18rem"
        error={errors.lines?.root?.message ?? errors.lines?.message}
        footer={
          kind === "invoice" ? (
            <TableTotals
              rows={[
                { label: tp("subtotal"), value: money(subtotal) },
                { label: tp("tax"), value: money(tax) },
                { label: tp("total"), value: money(total), strong: true },
              ]}
            />
          ) : undefined
        }
      />
    </DocCard>
  );
}

/** Why a document cannot start a new `kind` document, or null when it can. */
export function sourceBlock(kind: "delivery" | "invoice", from: SalesDoc) {
  if (from.draft) return "notReady";
  return linesFrom(kind, from).some((l) => new Decimal(l.max).greaterThan(0)) ? null : "done";
}

export function DeliveryForm(props: FormProps) {
  const t = useTranslations("dummy.sales.form");
  const tp = useTranslations("dummy.po");
  const tf = useTranslations("dummy.poForm");
  const format = useFormatter();
  const formatDay = useFormatDay();
  const state = useSourceForm("delivery", props);
  const { form, lines, from, money, subtotal, saved } = state;
  const {
    control,
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = form;

  const now = sum(lines.map((l) => dec(l.qty)));
  const left = sum(lines.map((l) => Decimal.max(new Decimal(l.max).minus(dec(l.qty)), 0)));
  const number = (value: Decimal) => format.number(value.toNumber());

  return (
    <FormPage
      kind="delivery"
      doc={props.doc}
      submitting={isSubmitting}
      onSubmit={handleSubmit(saved)}
      onCancel={props.onDone}
      flow={
        props.doc ? (
          <SalesFlow doc={props.doc} />
        ) : (
          props.nested && from && <SalesFlow doc={from} pending="delivery" />
        )
      }
      party={<SourcePicker kind="delivery" doc={props.doc} nested={props.nested} state={state} />}
      figures={
        <>
          <DocFigure
            label={t("unitsNow")}
            value={number(now)}
            note={tp("lineCount", {
              count: lines.filter((l) => dec(l.qty).greaterThan(0)).length,
            })}
          />
          <DocFigure label={t("leftAfter")} value={number(left)} note={t("leftAfterNote")} />
          <DocFigure label={t("goodsValue")} value={money(subtotal)} note={t("beforeTax")} />
          <DocFigure
            label={tp("expectedDelivery")}
            value={from?.due ? formatDay(from.due) : "—"}
            note={from?.id}
          />
        </>
      }
      main={
        <>
          <SourceLines kind="delivery" state={state} />
          <DocCard title={tp("notes")} subtitle={t("notesHint")}>
            <TextAreaField label={tp("notes")} rows={3} {...register("notes")} />
          </DocCard>
        </>
      }
      aside={
        <DocAside title={t("details")}>
          <DocAsideSection title={t("shipment")}>
            <div className="flex flex-col gap-3">
              <TextField
                label={t("deliveryDate")}
                type="date"
                error={errors.date?.message}
                {...register("date")}
              />
              <Controller
                name="warehouse"
                control={control}
                render={({ field, fieldState }) => (
                  <SelectField
                    label={t("warehouse")}
                    value={field.value || undefined}
                    placeholder={tf("choose")}
                    onChange={field.onChange}
                    options={WAREHOUSES.map((w) => ({ value: w.name, label: w.name }))}
                    error={fieldState.error?.message}
                  />
                )}
              />
              <Controller
                name="courier"
                control={control}
                render={({ field }) => (
                  <SelectField
                    label={t("courier")}
                    value={field.value || undefined}
                    placeholder={tf("choose")}
                    onChange={field.onChange}
                    options={COURIERS.map((v) => ({ value: v, label: v }))}
                  />
                )}
              />
              <TextField label={t("tracking")} {...register("tracking")} />
              <TextField label={t("recipient")} {...register("recipient")} />
            </div>
          </DocAsideSection>
        </DocAside>
      }
    />
  );
}

export function InvoiceForm(props: FormProps) {
  const t = useTranslations("dummy.sales.form");
  const tp = useTranslations("dummy.po");
  const formatDay = useFormatDay();
  const state = useSourceForm("invoice", props);
  const { form, lines, due, from, customer, money, total, saved } = state;
  const {
    register,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = form;

  return (
    <FormPage
      kind="invoice"
      doc={props.doc}
      submitting={isSubmitting}
      onSubmit={handleSubmit(saved)}
      onCancel={props.onDone}
      flow={
        props.doc ? (
          <SalesFlow doc={props.doc} />
        ) : (
          props.nested && from && <SalesFlow doc={from} pending="invoice" />
        )
      }
      party={<SourcePicker kind="invoice" doc={props.doc} nested={props.nested} state={state} />}
      figures={
        <>
          <DocFigure
            label={t("invoiceTotal")}
            value={money(total)}
            note={tp("lineCount", {
              count: lines.filter((l) => dec(l.qty).greaterThan(0)).length,
            })}
          />
          <DocFigure
            label={t("dueDate")}
            value={due ? formatDay(due) : "—"}
            note={customer ? t("termsDays", { days: customer.paymentTermsDays }) : undefined}
          />
          <DocFigure
            label={t("owedAfter")}
            value={money(
              customer ? owedBy(customer.code, props.doc?.id).plus(total) : new Decimal(0),
            )}
            note={customer?.name ?? t("noCustomerYet")}
          />
          <DocFigure
            label={t("deliveryValue")}
            value={from ? money(totalOf(from)) : "—"}
            note={from?.id}
          />
        </>
      }
      main={
        <>
          <SourceLines kind="invoice" state={state} />
          <DocCard title={tp("notes")} subtitle={t("notesHint")}>
            <TextAreaField label={tp("notes")} rows={3} {...register("notes")} />
          </DocCard>
        </>
      }
      aside={
        <DocAside title={t("details")}>
          <DocAsideSection title={tp("groups.dates")}>
            <div className="flex flex-col gap-3">
              <TextField
                label={t("invoiceDate")}
                type="date"
                error={errors.date?.message}
                {...register("date", {
                  onChange: (event) =>
                    setValue("due", addDays(event.target.value, customer?.paymentTermsDays ?? 30)),
                })}
              />
              <TextField
                label={t("dueDate")}
                type="date"
                error={errors.due?.message}
                {...register("due")}
              />
            </div>
          </DocAsideSection>
          <DocAsideSection title={t("tax")}>
            <TextField
              label={t("taxInvoice")}
              hint={customer && !customer.vatRegistered ? t("notVat") : t("taxInvoiceHint")}
              {...register("taxInvoice")}
            />
          </DocAsideSection>
        </DocAside>
      }
    />
  );
}
