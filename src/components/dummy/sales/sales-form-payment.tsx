"use client";

// A customer payment: what was received, and how much of it settles each open invoice.

import { RichPicker } from "@zerpto/ui";
import { useCustomerPickerOptions } from "./customer-picker-options";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  DocAside,
  DocAsideSection,
  DocCard,
  DocFigure,
  type EditableColumn,
  EditableTable,
  MoneyField,
  TableTotals,
} from "@zerpto/ui";
import Decimal from "decimal.js";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { TextAreaField } from "@/components/ui/textarea-field";
import { TextField } from "@/components/ui/text-field";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import type { ValidationT } from "@/lib/validations/auth";
import { tableCardBody } from "../line-table";
import { LockedSource } from "@zerpto/ui";
import { moneyPlaces } from "../money-places";
import { SalesEditSources } from "./sales-edit-parts";
import { SalesFlow, SalesLink } from "./sales-flow";
import {
  CURRENCY,
  CUSTOMER_BY_CODE,
  PAYMENT_METHODS,
  RECEIVING_ACCOUNTS,
  SALES_BY_ID,
  type SalesDoc,
  postedOfStage,
  openOn,
  sum,
  totalOf,
} from "./sales-data";
import {
  CustomerLine,
  FormPage,
  type FormProps,
  TODAY,
  dec,
  isAmount,
  useSaved,
} from "./sales-form-shared";

type FormT = ReturnType<typeof useTranslations<"dummy.sales.form">>;

function createSchema(tv: ValidationT, t: FormT) {
  const row = z.object({
    invoice: z.string(),
    open: z.string(),
    amount: z
      .string()
      .trim()
      .refine((v) => v === "" || isAmount(v), tv("amountInvalid")),
  });
  return z
    .object({
      customer: z.string().min(1, t("customerRequired")),
      date: z.string().min(1, tv("dateRequired")),
      amount: z
        .string()
        .trim()
        .refine((v) => isAmount(v) && new Decimal(v).greaterThan(0), tv("amountRequired")),
      method: z.enum(PAYMENT_METHODS),
      account: z.string(),
      reference: z.string().trim(),
      notes: z.string(),
      rows: z.array(row),
    })
    .superRefine((values, ctx) => {
      if (values.method !== "cash" && !values.account) {
        ctx.addIssue({ code: "custom", path: ["account"], message: tv("cashAccountRequired") });
      }
      values.rows.forEach((r, i) => {
        if (dec(r.amount).greaterThan(r.open)) {
          ctx.addIssue({
            code: "custom",
            path: ["rows", i, "amount"],
            message: tv("allocationInvalid"),
          });
        }
      });
      const allocated = sum(values.rows.map((r) => dec(r.amount)));
      if (allocated.isZero()) {
        ctx.addIssue({ code: "custom", path: ["rows"], message: tv("allocationsRequired") });
      } else if (allocated.greaterThan(dec(values.amount))) {
        ctx.addIssue({ code: "custom", path: ["rows"], message: t("allocatedAboveAmount") });
      }
    });
}

type Values = z.infer<ReturnType<typeof createSchema>>;

const own = (doc: SalesDoc | undefined, invoice: string) =>
  dec(doc?.allocations?.find((a) => a.invoice === invoice)?.amount);

/** The customer's invoices this payment can settle: still open, or settled by it already. */
function openRows(customer: string, doc?: SalesDoc): Values["rows"] {
  return (
    postedOfStage("invoice")
      .filter((i) => i.customer === customer)
      // A draft keeps the invoices it was made for: its sources cannot be added to or removed.
      .filter((i) => !doc || doc.from.includes(i.id))
      .sort((a, b) => (a.due ?? "").localeCompare(b.due ?? ""))
      .map((i) => ({
        invoice: i.id,
        open: openOn(i).plus(own(doc, i.id)).toString(),
        amount: own(doc, i.id).isZero() ? "" : own(doc, i.id).toString(),
      }))
      .filter((r) => new Decimal(r.open).greaterThan(0))
  );
}

function initialValues(doc?: SalesDoc, source?: string): Values {
  const found = source ? SALES_BY_ID.get(source) : undefined;
  const invoice =
    found?.stage === "invoice" && !found.draft && !openOn(found).isZero() ? found : undefined;
  const customer = doc?.customer ?? invoice?.customer ?? "";
  const rows = openRows(customer, doc).map((r) =>
    r.invoice === invoice?.id ? { ...r, amount: r.open } : r,
  );
  return {
    customer,
    date: doc?.date ?? TODAY,
    amount: doc ? totalOf(doc).toString() : invoice ? openOn(invoice).toString() : "",
    method: doc?.method ?? "bankTransfer",
    account: doc?.account ?? RECEIVING_ACCOUNTS[0].id,
    reference: doc?.reference ?? "",
    notes: doc?.notes?.join("\n") ?? "",
    rows,
  };
}

/** Why an invoice cannot take a new payment, or null when it can. */
export const invoiceBlock = (invoice: SalesDoc) =>
  invoice.draft ? "notReady" : openOn(invoice).isZero() ? "done" : null;

export function PaymentForm({ doc, source, nested, onDone }: FormProps) {
  const customers = useCustomerPickerOptions(false);
  const t = useTranslations("dummy.sales.form");
  const ts = useTranslations("dummy.sales");
  const tp = useTranslations("dummy.po");
  const tf = useTranslations("dummy.poForm");
  const td = useTranslations("dummy");
  const tv = useTranslations("validation");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const schema = useMemo(() => createSchema(tv, t), [tv, t]);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: initialValues(doc, source),
  });
  const {
    control,
    register,
    getValues,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting, isSubmitted },
  } = form;
  const { fields, replace } = useFieldArray({ control, name: "rows" });
  const [customerCode, amount, method, rows] = useWatch({
    control,
    name: ["customer", "amount", "method", "rows"],
  });
  const saved = useSaved("payment", doc, onDone);

  const customer = CUSTOMER_BY_CODE.get(customerCode);
  const sourceDoc = nested && source ? SALES_BY_ID.get(source) : undefined;
  const money = (value: Decimal) => formatMoney(value.toString(), CURRENCY);
  const received = dec(amount);
  const allocated = sum(rows.map((r) => dec(r.amount)));
  const unallocated = received.minus(allocated);
  const open = sum(rows.map((r) => new Decimal(r.open)));

  /** Fill the allocations from the amount, the invoice due first. */
  function allocate() {
    let left = dec(getValues("amount"));
    getValues("rows").forEach((r, i) => {
      const take = Decimal.min(left, r.open);
      left = left.minus(take);
      setValue(`rows.${i}.amount`, take.isZero() ? "" : take.toString(), {
        shouldValidate: isSubmitted,
      });
    });
  }

  const plain = (value: React.ReactNode) => <span className="block px-3 py-2">{value}</span>;
  const columns: EditableColumn<(typeof fields)[number]>[] = [
    {
      id: "invoice",
      header: ts("stages.invoice"),
      frozen: true,
      cell: ({ row }) => {
        const invoice = SALES_BY_ID.get(row.invoice);
        return (
          <span className="block py-2 pr-3 font-mono font-medium">
            {invoice ? <SalesLink doc={invoice} /> : row.invoice}
          </span>
        );
      },
    },
    {
      id: "date",
      header: t("invoiceDate"),
      cell: ({ row }) => {
        const date = SALES_BY_ID.get(row.invoice)?.date;
        return plain(date ? formatDay(date) : "—");
      },
    },
    {
      id: "due",
      header: t("dueDate"),
      cell: ({ row }) => {
        const due = SALES_BY_ID.get(row.invoice)?.due;
        return plain(
          due ? (
            <span className={due < TODAY ? "text-danger-700 dark:text-danger-400" : undefined}>
              {formatDay(due)}
            </span>
          ) : (
            "—"
          ),
        );
      },
    },
    {
      id: "open",
      header: tp("openBalance"),
      align: "right",
      cell: ({ row }) => plain(format.number(Number(row.open))),
    },
    {
      id: "amount",
      header: t("allocation", { currency: CURRENCY }),
      align: "right",
      className: "w-48",
      cell: ({ index }) => (
        <Controller
          name={`rows.${index}.amount`}
          control={control}
          render={({ field, fieldState }) => (
            <MoneyField
              seamless
              placeholder="0"
              label={t("allocation", { currency: CURRENCY })}
              currency={CURRENCY}
              decimals={moneyPlaces(CURRENCY)}
              error={fieldState.error?.message}
              name={field.name}
              ref={field.ref}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
            />
          )}
        />
      ),
    },
  ];

  return (
    <FormPage
      kind="payment"
      doc={doc}
      submitting={isSubmitting}
      onSubmit={handleSubmit(saved)}
      onCancel={onDone}
      flow={
        doc ? <SalesFlow doc={doc} /> : sourceDoc && <SalesFlow doc={sourceDoc} pending="payment" />
      }
      party={
        <div className="flex flex-col gap-3">
          {!nested && !doc && (
            <Controller
              name="customer"
              control={control}
              render={({ field, fieldState }) => (
                <RichPicker
                  label={t("customer")}
                  value={field.value}
                  autoFocus
                  onChange={(code) => {
                    field.onChange(code);
                    replace(openRows(code, doc));
                  }}
                  options={customers}
                  placeholder={t("customerPlaceholder")}
                  emptyText={t("noCustomers")}
                  error={fieldState.error?.message}
                />
              )}
            />
          )}
          {customer && <CustomerLine customer={customer} />}
          {doc && <SalesEditSources doc={doc} />}
          {sourceDoc && (
            <LockedSource
              label={ts("stages.invoice")}
              number={<SalesLink doc={sourceDoc} />}
              meta={t("sourceMeta", {
                date: formatDay(sourceDoc.date),
                due: sourceDoc.due ? formatDay(sourceDoc.due) : "—",
              })}
              value={money(openOn(sourceDoc))}
              hint={td("fromSource.paymentSourceHint")}
            />
          )}
        </div>
      }
      figures={
        <>
          <DocFigure label={t("received")} value={money(received)} note={ts(`methods.${method}`)} />
          <DocFigure
            label={t("allocated")}
            value={money(allocated)}
            note={t("invoiceCount", {
              count: rows.filter((r) => dec(r.amount).greaterThan(0)).length,
            })}
          />
          <DocFigure
            label={t("unallocated")}
            value={money(unallocated)}
            tone={unallocated.isNegative() ? "danger" : undefined}
            note={t("unallocatedNote")}
          />
          <DocFigure
            label={t("openAfter")}
            value={money(Decimal.max(open.minus(allocated), 0))}
            note={customer?.name ?? t("noCustomerYet")}
          />
        </>
      }
      main={
        <>
          <DocCard
            title={t("allocations")}
            subtitle={
              !customer
                ? t("pickCustomer")
                : fields.length
                  ? t("invoiceCount", { count: fields.length })
                  : t("nothingOpen")
            }
            actions={
              fields.length > 0 && (
                <Button variant="secondary" size="sm" onClick={allocate}>
                  {t("allocateOldest")}
                </Button>
              )
            }
            bodyClassName={tableCardBody}
          >
            <EditableTable
              columns={columns}
              rows={fields}
              rowKey={(row) => row.id}
              minWidth="44rem"
              error={errors.rows?.root?.message ?? errors.rows?.message}
              footer={
                <TableTotals
                  rows={[
                    { label: t("received"), value: money(received) },
                    { label: t("allocated"), value: money(allocated) },
                    { label: t("unallocated"), value: money(unallocated), strong: true },
                  ]}
                />
              }
            />
          </DocCard>
          <DocCard title={tp("notes")} subtitle={t("notesHint")}>
            <TextAreaField label={tp("notes")} rows={3} {...register("notes")} />
          </DocCard>
        </>
      }
      aside={
        <DocAside title={t("details")}>
          <DocAsideSection title={t("payment")}>
            <div className="flex flex-col gap-3">
              <Controller
                name="amount"
                control={control}
                render={({ field, fieldState }) => (
                  <MoneyField
                    label={t("amount", { currency: CURRENCY })}
                    currency={CURRENCY}
                    decimals={moneyPlaces(CURRENCY)}
                    error={fieldState.error?.message}
                    name={field.name}
                    ref={field.ref}
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                  />
                )}
              />
              <TextField
                label={t("paymentDate")}
                type="date"
                error={errors.date?.message}
                {...register("date")}
              />
              <Controller
                name="method"
                control={control}
                render={({ field }) => (
                  <SelectField
                    label={t("method")}
                    value={field.value}
                    onChange={field.onChange}
                    options={PAYMENT_METHODS.map((v) => ({
                      value: v,
                      label: ts(`methods.${v}`),
                    }))}
                  />
                )}
              />
              {method !== "cash" && (
                <Controller
                  name="account"
                  control={control}
                  render={({ field, fieldState }) => (
                    <SelectField
                      label={t("account")}
                      value={field.value || undefined}
                      placeholder={tf("choose")}
                      onChange={field.onChange}
                      options={RECEIVING_ACCOUNTS.map((a) => ({ value: a.id, label: a.label }))}
                      error={fieldState.error?.message}
                    />
                  )}
                />
              )}
              <TextField label={t("reference")} {...register("reference")} />
            </div>
          </DocAsideSection>
        </DocAside>
      }
    />
  );
}
