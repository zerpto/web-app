"use client";

// Create or edit a sample vendor payment: the amount, then how it is split over the vendor's open
// bills. Anything left stays unallocated, or is a down payment on an order. Nothing is saved.

import { RichPicker } from "@zerpto/ui";
import { useVendorPickerOptions } from "./vendor-picker-options";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  DocAside,
  DocAsideSection,
  DocCard,
  DocFigure,
  type EditableColumn,
  EditableTable,
  FactRows,
  MoneyField,
  TableTotals,
} from "@zerpto/ui";
import Decimal from "decimal.js";
import { useFormatter, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { NotFoundView } from "@/components/app/not-found-view";
import { useBreadcrumbTrail } from "@/components/app/use-breadcrumbs";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { TextAreaField } from "@/components/ui/textarea-field";
import { TextField } from "@/components/ui/text-field";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import type { ValidationT } from "@/lib/validations/auth";
import { cashAccountByNumber, payingAccounts } from "./cash-accounts-data";
import { DocLink, money0 } from "./doc-page";
import {
  BY_ID,
  type Doc,
  PAYMENT_DETAILS,
  POSTED_DOCS,
  VENDOR,
  VENDOR_ACCOUNT,
  docHref,
  PAYMENT_PATH,
} from "./dummy-data";
import { EditFlow, PurchaseEditBlocked, PurchaseEditSources } from "./edit-parts";
import { NewFromSource } from "./from-source";
import { NewFlowNav, STAGE_ICON } from "./flow-parts";
import { LockedSource } from "@zerpto/ui";
import { tableCardBody } from "./line-table";
import { moneyPlaces } from "./money-places";
import { isAmount } from "./order-schema";
import { openAmount, openBills, shelfFiles, vendorOf } from "./purchase-form-data";
import { PurchaseFormPage, useFormCrumbs, usePurchaseShelf } from "./purchase-form-parts";
import { TODAY } from "./sales/sales-data";
import type { EditableAttachment } from "@zerpto/ui/attachments";
import { VendorPartyLine } from "./vendor-line";
import { VENDOR_BY_CODE } from "./vendor-records-data";

const METHODS = ["bankTransfer", "cash", "other"] as const;
/** Our accounts a vendor can be paid from, the default first (`cash-accounts-data.ts`). */
const ACCOUNTS = payingAccounts();
/** A payment above this needs approval. */
const APPROVAL_LIMIT = "10000000";

type Values = {
  vendor: string;
  date: string;
  amount: string;
  method: (typeof METHODS)[number];
  account: string;
  reference: string;
  order: string;
  notes: string;
  rows: { bill: string; open: string; amount: string }[];
  files: EditableAttachment[];
};

type Messages = { over: string; aboveAmount: string; fileKind: string };

const dec = (value?: string) => new Decimal(value && isAmount(value.trim()) ? value.trim() : 0);
const sum = (values: Decimal[]) => values.reduce((s, v) => s.plus(v), new Decimal(0));

function createSchema(tv: ValidationT, messages: Messages) {
  const row = z.object({
    bill: z.string(),
    open: z.string(),
    amount: z
      .string()
      .trim()
      .refine((v) => v === "" || isAmount(v), tv("amountInvalid")),
  });
  return z
    .object({
      vendor: z.string().min(1, tv("vendorRequired")),
      date: z.string().min(1, tv("dateRequired")),
      amount: z
        .string()
        .trim()
        .refine((v) => isAmount(v) && new Decimal(v).greaterThan(0), tv("amountRequired")),
      method: z.enum(METHODS),
      account: z.string().min(1, tv("cashAccountRequired")),
      reference: z.string().trim(),
      order: z.string(),
      notes: z.string(),
      rows: z.array(row),
      files: z.array(z.custom<EditableAttachment>()),
    })
    .superRefine((values, ctx) => {
      values.rows.forEach((r, i) => {
        if (dec(r.amount).greaterThan(r.open)) {
          ctx.addIssue({ code: "custom", path: ["rows", i, "amount"], message: messages.over });
        }
      });
      if (sum(values.rows.map((r) => dec(r.amount))).greaterThan(dec(values.amount))) {
        ctx.addIssue({ code: "custom", path: ["rows"], message: messages.aboveAmount });
      }
      values.files.forEach((file, i) => {
        if (!file.kind) {
          ctx.addIssue({ code: "custom", path: ["files", i, "kind"], message: messages.fileKind });
        }
      });
    });
}

/** The vendor's open bills, with what `draft` already allocates to each. */
const rowsFor = (vendor: string, draft?: Doc): Values["rows"] =>
  openBills(vendor)
    // A draft keeps the bills it was made for: its sources cannot be added to or removed.
    .filter((bill) => !draft || draft.from.includes(bill.id))
    .map((bill) => ({
      bill: bill.id,
      open: openAmount(bill).toString(),
      amount: draft?.lines.find((line) => line.item === bill.id)?.amount ?? "",
    }));

function newValues(source = ""): Values {
  const found = BY_ID.get(source);
  const bill = found?.stage === "bill" && openAmount(found).greaterThan(0) ? found : undefined;
  const vendor = found ? vendorOf(found) : VENDOR_BY_CODE.has(source) ? source : "";
  const open = bill ? openAmount(bill).toString() : "";
  return {
    vendor,
    date: TODAY,
    amount: open,
    method: "bankTransfer",
    account: ACCOUNTS[0].id,
    reference: "",
    order: "",
    notes: "",
    rows: rowsFor(vendor).map((r) => (r.bill === bill?.id ? { ...r, amount: open } : r)),
    files: [],
  };
}

function valuesOf(doc: Doc): Values {
  const details = PAYMENT_DETAILS[doc.id];
  return {
    vendor: vendorOf(doc),
    date: doc.date,
    amount: doc.amount,
    method: "bankTransfer",
    account: cashAccountByNumber(details.fromAccount.number)?.id ?? ACCOUNTS[0].id,
    reference: details.reference,
    order: "",
    notes: details.notes.join("\n"),
    rows: rowsFor(vendorOf(doc), doc),
    files: shelfFiles(doc.id),
  };
}

/** `/dummy/payment/ap/new`, with `?source=` a bill or vendor. */
export function NewPaymentPage({ source }: { source?: string }) {
  const t = useTranslations("dummy.paymentForm");
  const router = useRouter();
  const crumbs = useFormCrumbs("payment");
  useBreadcrumbTrail([...crumbs, { label: t("newTitle") }]);
  return <PaymentForm key={source} source={source} onDone={() => router.push(`${PAYMENT_PATH}`)} />;
}

/** `/dummy/invoicing/bills/[id]/payments/new`: a payment for that bill, which stays fixed. */
export function NewPaymentFromBillPage({ id }: { id: string }) {
  const t = useTranslations("dummy.paymentForm");
  const router = useRouter();
  return (
    <NewFromSource stage="payment" id={id} title={t("newTitle")}>
      {(bill, back) => (
        <PaymentForm key={bill.id} source={bill.id} nested onDone={() => router.push(back)} />
      )}
    </NewFromSource>
  );
}

/** `/dummy/payment/ap/[id]/edit`: drafts only. */
export function EditPaymentPage({ id }: { id: string }) {
  const t = useTranslations("dummy");
  const doc = BY_ID.get(id);
  const valid = !!doc && doc.stage === "payment" && !!PAYMENT_DETAILS[id];
  const detail = valid ? docHref(doc) : undefined;
  const router = useRouter();
  const crumbs = useFormCrumbs("payment");
  useBreadcrumbTrail(
    valid ? [...crumbs, { label: id, href: detail }, { label: t("po.actions.edit") }] : null,
  );
  if (!valid) return <NotFoundView />;
  if (doc.status !== "draft") return <PurchaseEditBlocked doc={doc} href={detail!} />;
  return <PaymentForm key={id} doc={doc} onDone={() => router.push(detail!)} />;
}

function PaymentForm({
  doc,
  source,
  nested = false,
  onDone,
}: {
  doc?: Doc;
  source?: string;
  /** Made from the bill `source` under its address: the bill and the vendor cannot change. */
  nested?: boolean;
  onDone: () => void;
}) {
  const t = useTranslations("dummy.paymentForm");
  const tp = useTranslations("dummy.payment");
  const td = useTranslations("dummy");
  const tv = useTranslations("validation");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const vendors = useVendorPickerOptions();
  const schema = useMemo(
    () =>
      createSchema(tv, {
        over: tv("allocationInvalid"),
        aboveAmount: t("aboveAmount"),
        fileKind: td("orderForm.fileKind"),
      }),
    [tv, t, td],
  );
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: doc ? valuesOf(doc) : newValues(source),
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
  const [vendor, amount, method, rows, files] = useWatch({
    control,
    name: ["vendor", "amount", "method", "rows", "files"],
  });
  const shelf = usePurchaseShelf(form, files, "payment", !doc);

  const money = (value: Decimal) => formatMoney(value.toString(), VENDOR.currency);
  const paid = dec(amount);
  const allocated = sum(rows.map((r) => dec(r.amount)));
  const unallocated = paid.minus(allocated);
  const open = sum(rows.map((r) => new Decimal(r.open)));
  const needsApproval = paid.greaterThan(APPROVAL_LIMIT);
  const settled = rows.filter((r) => dec(r.amount).greaterThan(0)).length;
  const account = vendor
    ? vendor === VENDOR.code
      ? VENDOR_ACCOUNT
      : VENDOR_BY_CODE.get(vendor)?.bankAccounts[0]
    : undefined;
  const sourceDoc = nested && source ? BY_ID.get(source) : undefined;
  const orders = POSTED_DOCS.filter(
    (d) => d.stage === "purchaseOrder" && d.status !== "draft" && vendorOf(d) === vendor,
  );
  const accountsFor = (value: Values["method"]) =>
    ACCOUNTS.filter((a) => a.cash === (value === "cash"));

  /** Fill the allocations from the amount, the bill due first. */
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

  const invalid = () => toast.error(td("orderForm.check"));
  const saveDraft = () =>
    void handleSubmit(() => {
      toast.success(doc ? td("poForm.saved", { number: doc.id }) : td("purchaseForm.draftCreated"));
      onDone();
    }, invalid)();
  const post = () =>
    void handleSubmit(() => {
      toast.success(
        needsApproval ? td("orderForm.submitted", { name: "Hendra Kurniawan" }) : t("posted"),
      );
      onDone();
    }, invalid)();

  const plain = (content: React.ReactNode) => <span className="block px-3 py-2">{content}</span>;
  const columns: EditableColumn<(typeof fields)[number]>[] = [
    {
      id: "bill",
      header: tp("bill"),
      frozen: true,
      cell: ({ row }) => {
        const bill = BY_ID.get(row.bill);
        return (
          <span className="block py-2 pr-3 font-mono font-medium">
            {bill ? <DocLink doc={bill} /> : row.bill}
          </span>
        );
      },
    },
    {
      id: "date",
      header: t("billDate"),
      cell: ({ row }) => {
        const date = BY_ID.get(row.bill)?.date;
        return plain(date ? formatDay(date) : "—");
      },
    },
    {
      id: "due",
      header: tp("dueDate"),
      cell: ({ row }) => {
        const due = BY_ID.get(row.bill)?.second;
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
      id: "total",
      header: tp("billTotal", { currency: VENDOR.currency }),
      align: "right",
      cell: ({ row }) => {
        const bill = BY_ID.get(row.bill);
        return plain(bill ? format.number(money0(bill, "total").toNumber()) : "—");
      },
    },
    {
      id: "open",
      header: td("po.openBalance"),
      align: "right",
      cell: ({ row }) => plain(format.number(new Decimal(row.open).toNumber())),
    },
    {
      id: "amount",
      header: t("allocation", { currency: VENDOR.currency }),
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
              label={t("allocation", { currency: VENDOR.currency })}
              currency={VENDOR.currency}
              decimals={moneyPlaces(VENDOR.currency)}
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
    <PurchaseFormPage
      icon={STAGE_ICON.payment}
      kind={td("stages.payment")}
      title={doc ? doc.id : t("newTitle")}
      primaryLabel={needsApproval ? td("orderForm.submit") : t("post")}
      onPrimary={post}
      onDraft={saveDraft}
      onCancel={onDone}
      submitting={isSubmitting}
      preview={shelf.preview}
      flow={
        doc ? (
          <EditFlow doc={doc} />
        ) : (
          nested && sourceDoc && <NewFlowNav source={sourceDoc} next="payment" />
        )
      }
      party={
        <div className="flex flex-col gap-3">
          {!nested && !doc && (
            <Controller
              name="vendor"
              control={control}
              render={({ field, fieldState }) => (
                <RichPicker
                  label={td("poList.vendor")}
                  value={field.value}
                  autoFocus
                  onChange={(code) => {
                    field.onChange(code);
                    replace(rowsFor(code, doc));
                    setValue("order", "");
                  }}
                  options={vendors}
                  placeholder={td("poForm.vendorPlaceholder")}
                  emptyText={td("poForm.noVendors")}
                  error={fieldState.error?.message}
                />
              )}
            />
          )}
          {vendor && <VendorPartyLine code={vendor} />}
          {doc && <PurchaseEditSources doc={doc} />}
          {nested && sourceDoc && (
            <LockedSource
              label={tp("bill")}
              number={<DocLink doc={sourceDoc} />}
              meta={t("sourceMeta", {
                date: formatDay(sourceDoc.date),
                due: sourceDoc.second ? formatDay(sourceDoc.second) : "—",
              })}
              value={formatMoney(openAmount(sourceDoc).toString(), VENDOR.currency)}
              hint={td("fromSource.paymentSourceHint")}
            />
          )}
        </div>
      }
      figures={
        <>
          <DocFigure
            label={tp("amountPaid")}
            value={money(paid)}
            note={
              needsApproval
                ? t("approvalNote", {
                    amount: formatMoney(APPROVAL_LIMIT, VENDOR.currency),
                  })
                : t("noApproval")
            }
          />
          <DocFigure
            label={tp("allocated")}
            value={money(allocated)}
            note={tp("billCount", { count: settled })}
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
            note={VENDOR_BY_CODE.get(vendor)?.name ?? t("pickVendor")}
          />
        </>
      }
      main={
        <>
          <DocCard
            title={tp("allocations")}
            subtitle={
              !vendor
                ? t("pickVendor")
                : fields.length
                  ? tp("billCount", { count: fields.length })
                  : t("nothingOpen")
            }
            actions={
              fields.length > 0 && (
                <Button variant="secondary" size="sm" onClick={allocate}>
                  {t("autoAllocate")}
                </Button>
              )
            }
            bodyClassName={tableCardBody}
          >
            <EditableTable
              columns={columns}
              rows={fields}
              rowKey={(row) => row.id}
              error={errors.rows?.root?.message ?? errors.rows?.message}
              footer={
                <TableTotals
                  rows={[
                    { label: tp("amountPaid"), value: money(paid) },
                    { label: tp("allocated"), value: money(allocated) },
                    { label: t("unallocated"), value: money(unallocated), strong: true },
                  ]}
                />
              }
            />
          </DocCard>
          <DocCard title={tp("notes")}>
            <TextAreaField label={tp("notes")} rows={3} {...register("notes")} />
          </DocCard>
          {shelf.card}
        </>
      }
      aside={
        <DocAside title={td("poForm.details")}>
          <DocAsideSection title={tp("payment")}>
            <div className="flex flex-col gap-3">
              <Controller
                name="amount"
                control={control}
                render={({ field, fieldState }) => (
                  <MoneyField
                    label={t("amount", { currency: VENDOR.currency })}
                    currency={VENDOR.currency}
                    decimals={moneyPlaces(VENDOR.currency)}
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
                label={tp("paymentDate")}
                type="date"
                error={errors.date?.message}
                {...register("date")}
              />
              <Controller
                name="method"
                control={control}
                render={({ field }) => (
                  <SelectField
                    label={tp("method")}
                    value={field.value}
                    onChange={(value) => {
                      field.onChange(value);
                      setValue("account", accountsFor(value as Values["method"])[0].id);
                    }}
                    options={METHODS.map((value) => ({ value, label: t(`methods.${value}`) }))}
                  />
                )}
              />
              <Controller
                name="account"
                control={control}
                render={({ field, fieldState }) => (
                  <SelectField
                    label={tp("paidFrom")}
                    value={field.value || undefined}
                    placeholder={td("poForm.choose")}
                    onChange={field.onChange}
                    options={accountsFor(method).map((a) => ({ value: a.id, label: a.label }))}
                    error={fieldState.error?.message}
                  />
                )}
              />
              <TextField label={tp("reference")} {...register("reference")} />
              {vendor && allocated.isZero() && (
                <Controller
                  name="order"
                  control={control}
                  render={({ field }) => (
                    <SelectField
                      label={t("downPaymentOrder")}
                      hint={t("downPaymentHint")}
                      value={field.value}
                      onChange={field.onChange}
                      options={[
                        { value: "", label: t("none") },
                        ...orders.map((po) => ({ value: po.id, label: po.id })),
                      ]}
                    />
                  )}
                />
              )}
            </div>
          </DocAsideSection>
          {account && (
            <DocAsideSection title={tp("to")}>
              <FactRows
                rows={[
                  [
                    account.bank,
                    <span key="number" className="font-mono">
                      {account.number}
                    </span>,
                  ],
                  [t("holder"), account.holder],
                ]}
              />
            </DocAsideSection>
          )}
        </DocAside>
      }
    />
  );
}
