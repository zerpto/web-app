"use client";

// Create or edit a sample bill: from the vendor's unbilled receipts, or on its own, with extra
// charges either way. The three-way match shows as it is typed. Nothing is saved.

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
  MoneyField,
  TableTotals,
} from "@zerpto/ui";
import Decimal from "decimal.js";
import { useFormatter, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { NotFoundView } from "@/components/app/not-found-view";
import { useBreadcrumbTrail } from "@/components/app/use-breadcrumbs";
import { Alert } from "@/components/ui/alert";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SelectField } from "@/components/ui/select-field";
import { SwitchField } from "@/components/ui/switch-field";
import { TextAreaField } from "@/components/ui/textarea-field";
import { TextField } from "@/components/ui/text-field";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import type { ValidationT } from "@/lib/validations/auth";
import { MatchChip, matchLine } from "./bill-page";
import { DocLink, money0 } from "./doc-page";
import {
  BILL_DETAILS,
  BY_ID,
  type Doc,
  type Line as DocLine,
  MATCH_TOLERANCE,
  VENDOR,
  docHref,
  BILL_PATH,
} from "./dummy-data";
import { EditFlow, PurchaseEditBlocked, PurchaseEditSources } from "./edit-parts";
import { NewFromSource } from "./from-source";
import { NewFlowNav, STAGE_ICON } from "./flow-parts";
import { TAX_RATES } from "./items-data";
import { tableCardBody } from "./line-table";
import { moneyPlaces } from "./money-places";
import { DEFAULT_TAX, totalsOf } from "./order-form-data";
import { isAmount } from "./order-schema";
import {
  shelfFiles,
  unbilledQty,
  unbilledReceipts,
  unbilledUnits,
  vendorOf,
} from "./purchase-form-data";
import { PurchaseFormPage, useFormCrumbs, usePurchaseShelf } from "./purchase-form-parts";
import { TODAY } from "./sales/sales-data";
import { addDays } from "./sales/sales-form-shared";
import { SourcePicker } from "@zerpto/ui";
import type { EditableAttachment } from "@zerpto/ui/attachments";
import { VendorPartyLine } from "./vendor-line";
import { EXPENSE_ACCOUNTS, VENDOR_BY_CODE } from "./vendor-records-data";

type Line = {
  /** Empty on a line with no receipt. */
  gr: string;
  po: string;
  item: string;
  description: string;
  unit: string;
  qty: string;
  price: string;
  tax: string;
  account: string;
  /** Received and not billed yet; empty on a line with no receipt. */
  max: string;
};

type Mode = "receipts" | "direct";

type Values = {
  mode: Mode;
  vendor: string;
  receipts: string[];
  vendorInvoice: string;
  date: string;
  due: string;
  taxInvoice: string;
  downPayments: boolean;
  notes: string;
  lines: Line[];
  files: EditableAttachment[];
};

type Messages = {
  vendorInvoice: string;
  dueBeforeDate: string;
  over: string;
  account: string;
  fileKind: string;
};

const blankLine: Line = {
  gr: "",
  po: "",
  item: "",
  description: "",
  unit: "",
  qty: "1",
  price: "",
  tax: DEFAULT_TAX,
  account: "",
  max: "",
};

function createSchema(tv: ValidationT, messages: Messages) {
  return z
    .object({
      mode: z.enum(["receipts", "direct"]),
      vendor: z.string().min(1, tv("vendorRequired")),
      receipts: z.array(z.string()),
      vendorInvoice: z.string().trim().min(1, messages.vendorInvoice),
      date: z.string().min(1, tv("dateRequired")),
      due: z.string(),
      taxInvoice: z.string().trim(),
      downPayments: z.boolean(),
      notes: z.string(),
      lines: z.array(z.custom<Line>()).min(1, tv("linesRequired")),
      files: z.array(z.custom<EditableAttachment>()),
    })
    .superRefine((values, ctx) => {
      if (values.due && values.due < values.date) {
        ctx.addIssue({ code: "custom", path: ["due"], message: messages.dueBeforeDate });
      }
      values.lines.forEach((line, i) => {
        const issue = (field: keyof Line, message: string) =>
          ctx.addIssue({ code: "custom", path: ["lines", i, field], message });
        const qty = line.qty.trim();
        if (!line.description.trim()) issue("description", tv("lineDescriptionRequired"));
        if (!isAmount(qty) || !new Decimal(qty).greaterThan(0)) issue("qty", tv("quantityInvalid"));
        else if (line.max && new Decimal(qty).greaterThan(line.max)) issue("qty", messages.over);
        if (!isAmount(line.price.trim())) issue("price", tv("amountInvalid"));
        if (!line.gr && !line.account) issue("account", messages.account);
      });
      values.files.forEach((file, i) => {
        if (!file.kind) {
          ctx.addIssue({ code: "custom", path: ["files", i, "kind"], message: messages.fileKind });
        }
      });
    });
}

/** The unbilled lines of the chosen receipts, at the order's prices; typed ones are kept. */
function linesFor(receipts: string[], typed: Line[] = []): Line[] {
  const received = receipts.flatMap((id) =>
    (BY_ID.get(id)?.lines ?? []).flatMap((line) => {
      const max = unbilledQty(id, line.po!, line.item, line.qty ?? "0");
      if (max.isZero()) return [];
      const was = typed.find((l) => l.gr === id && l.po === line.po && l.item === line.item);
      return [
        was ?? {
          ...blankLine,
          gr: id,
          po: line.po!,
          item: line.item,
          description: line.description,
          unit: line.unit ?? "",
          qty: max.toString(),
          price: line.price ?? "",
          max: max.toString(),
        },
      ];
    }),
  );
  return [...received, ...typed.filter((line) => !line.gr)];
}

const termsDue = (vendor: string, date: string) => {
  const days = VENDOR_BY_CODE.get(vendor)?.paymentTermsDays;
  return days === undefined || !date ? "" : addDays(date, days);
};

function newValues(source = ""): Values {
  const found = BY_ID.get(source);
  const receipt =
    found?.stage === "goodsReceipt" && unbilledUnits(found).greaterThan(0) ? found : undefined;
  const vendor = found ? vendorOf(found) : VENDOR_BY_CODE.has(source) ? source : "";
  const receipts = receipt ? [receipt.id] : [];
  return {
    mode: "receipts",
    vendor,
    receipts,
    vendorInvoice: "",
    date: TODAY,
    due: termsDue(vendor, TODAY),
    taxInvoice: "",
    downPayments: false,
    notes: "",
    lines: linesFor(receipts),
    files: [],
  };
}

function valuesOf(doc: Doc): Values {
  const details = BILL_DETAILS[doc.id];
  const taxed = !money0(doc, "tax").isZero();
  return {
    mode: doc.lines.some((line) => line.gr) ? "receipts" : "direct",
    vendor: vendorOf(doc),
    receipts: doc.from,
    vendorInvoice: details.vendorInvoice,
    date: doc.date,
    due: doc.second ?? "",
    taxInvoice: details.taxInvoice,
    downPayments: false,
    notes: details.notes.join("\n"),
    lines: doc.lines.map((line) => {
      const received = BY_ID.get(line.gr ?? "")?.lines.find(
        (l) => l.po === line.po && l.item === line.item,
      );
      return {
        ...blankLine,
        gr: line.gr ?? "",
        po: line.po ?? "",
        item: line.item,
        description: line.description,
        unit: line.unit ?? "",
        qty: line.qty ?? "",
        price: line.price ?? "",
        tax: taxed ? DEFAULT_TAX : "exempt",
        account: line.gr ? "" : EXPENSE_ACCOUNTS[0],
        max: received
          ? unbilledQty(line.gr!, line.po!, line.item, received.qty ?? "0").toString()
          : "",
      };
    }),
    files: shelfFiles(doc.id),
  };
}

/** `/dummy/invoicing/bills/new`, with `?source=` a goods receipt or vendor. */
export function NewBillPage({ source }: { source?: string }) {
  const t = useTranslations("dummy.billForm");
  const router = useRouter();
  const crumbs = useFormCrumbs("bill");
  useBreadcrumbTrail([...crumbs, { label: t("newTitle") }]);
  return <BillForm key={source} source={source} onDone={() => router.push(`${BILL_PATH}`)} />;
}

/** `/dummy/fulfillment/receipts/[id]/bills/new`: a bill for that receipt, which stays fixed. */
export function NewBillFromReceiptPage({ id }: { id: string }) {
  const t = useTranslations("dummy.billForm");
  const router = useRouter();
  return (
    <NewFromSource stage="bill" id={id} title={t("newTitle")}>
      {(receipt, back) => (
        <BillForm key={receipt.id} source={receipt.id} nested onDone={() => router.push(back)} />
      )}
    </NewFromSource>
  );
}

/** `/dummy/invoicing/bills/[id]/edit`: drafts only. */
export function EditBillPage({ id }: { id: string }) {
  const t = useTranslations("dummy");
  const doc = BY_ID.get(id);
  const valid = !!doc && doc.stage === "bill" && !!BILL_DETAILS[id];
  const detail = valid ? docHref(doc) : undefined;
  const router = useRouter();
  const crumbs = useFormCrumbs("bill");
  useBreadcrumbTrail(
    valid ? [...crumbs, { label: id, href: detail }, { label: t("po.actions.edit") }] : null,
  );
  if (!valid) return <NotFoundView />;
  if (doc.status !== "draft") return <PurchaseEditBlocked doc={doc} href={detail!} />;
  return <BillForm key={id} doc={doc} onDone={() => router.push(detail!)} />;
}

function BillForm({
  doc,
  source,
  nested = false,
  onDone,
}: {
  doc?: Doc;
  source?: string;
  /** Made from `source` under its address: the source, the vendor and the way of billing are fixed. */
  nested?: boolean;
  onDone: () => void;
}) {
  const t = useTranslations("dummy.billForm");
  const tb = useTranslations("dummy.bill");
  const td = useTranslations("dummy");
  const tv = useTranslations("validation");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const vendors = useVendorPickerOptions();
  const schema = useMemo(
    () =>
      createSchema(tv, {
        vendorInvoice: t("vendorInvoiceRequired"),
        dueBeforeDate: t("dueBeforeDate"),
        over: t("overUnbilled"),
        account: t("accountRequired"),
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
    formState: { errors, isSubmitting },
  } = form;
  const { fields, replace, append, remove } = useFieldArray({ control, name: "lines" });
  const [mode, vendor, receipts, lines, files, due] = useWatch({
    control,
    name: ["mode", "vendor", "receipts", "lines", "files", "due"],
  });
  const [asked, setAsked] = useState(false);
  const shelf = usePurchaseShelf(form, files, "bill", !doc);

  const number = (value: Decimal | string) => format.number(new Decimal(value).toNumber());
  const money = (value: Decimal) => formatMoney(value.toString(), VENDOR.currency);
  const totals = totalsOf(lines, VENDOR.currency);

  // Each line against its order and receipt, once there is a quantity and a price to compare.
  const matches = lines.map((line) => {
    const ready = isAmount(line.qty) && isAmount(line.price);
    const billLine: DocLine = { ...line, amount: "0" };
    return ready
      ? matchLine(billLine, new Decimal(line.qty))
      : ({ status: "notApplicable" } as const);
  });
  const off = matches.filter((m) => m.status === "exceedsTolerance").length;
  const matchable = matches.filter((m) => m.status !== "notApplicable").length;
  const needsApproval = off > 0;
  const missing = !files.some((f) => f.kind === "vendorInvoice");

  const invalid = () => toast.error(td("orderForm.check"));
  const saveDraft = () =>
    void handleSubmit(() => {
      toast.success(doc ? td("poForm.saved", { number: doc.id }) : td("purchaseForm.draftCreated"));
      onDone();
    }, invalid)();
  const post = () =>
    void handleSubmit(() => {
      if (missing) {
        setAsked(true);
        toast.error(t("needed"));
        return;
      }
      toast.success(
        needsApproval ? td("orderForm.submitted", { name: "Hendra Kurniawan" }) : t("posted"),
      );
      onDone();
    }, invalid)();

  function choose(next: string[]) {
    setValue("receipts", next, { shouldDirty: true });
    replace(linesFor(next, getValues("lines")));
  }

  function changeMode(next: Mode) {
    setValue("mode", next);
    const own = getValues("lines").filter((line) => !line.gr && line.description);
    setValue("receipts", []);
    replace(next === "direct" && own.length === 0 ? [{ ...blankLine, ...defaults() }] : own);
  }

  /** What a new line without a receipt starts with. */
  const defaults = () => ({
    account: VENDOR_BY_CODE.get(getValues("vendor"))?.expenseAccount ?? "",
  });

  const plain = (content: React.ReactNode) => <span className="block px-3 py-2">{content}</span>;
  const input = (
    index: number,
    name: "description" | "qty" | "price" | "unit",
    label: string,
    amount = false,
  ) => (
    <TextField
      seamless
      label={label}
      {...(amount && { align: "right" as const, inputMode: "decimal" as const })}
      error={errors.lines?.[index]?.[name]?.message}
      {...register(`lines.${index}.${name}`)}
    />
  );
  const columns: EditableColumn<(typeof fields)[number]>[] = [
    {
      id: "item",
      header: tb("item"),
      frozen: true,
      cell: ({ row, index }) =>
        row.gr ? (
          <span className="block truncate py-2 pr-3" title={`${row.description} · ${row.item}`}>
            <span className="font-medium text-zinc-900 dark:text-white">{row.description}</span>
          </span>
        ) : (
          input(index, "description", t("description"))
        ),
    },
    {
      id: "receipt",
      header: tb("receipt"),
      cell: ({ row }) => {
        const gr = BY_ID.get(row.gr);
        return plain(gr ? <DocLink doc={gr} className="font-mono" /> : "—");
      },
    },
    // The orders the billed receipts belong to, when there are several.
    ...(new Set(lines.map((line) => line.po).filter(Boolean)).size > 1
      ? [
          {
            id: "order",
            header: td("gr.order"),
            cell: ({ row }: { row: (typeof fields)[number] }) => {
              const po = BY_ID.get(row.po);
              return plain(po ? <DocLink doc={po} className="font-mono" /> : "—");
            },
          } satisfies EditableColumn<(typeof fields)[number]>,
        ]
      : []),
    {
      id: "unbilled",
      header: t("unbilled"),
      align: "right",
      cell: ({ row }) => plain(row.max ? number(row.max) : "—"),
    },
    {
      id: "qty",
      header: tb("qty"),
      align: "right",
      className: "w-24",
      cell: ({ index }) => input(index, "qty", tb("qty"), true),
    },
    {
      id: "unit",
      header: td("poForm.unit"),
      className: "w-20",
      cell: ({ row, index }) =>
        row.gr ? plain(row.unit) : input(index, "unit", td("poForm.unit")),
    },
    {
      id: "price",
      header: tb("unitPrice", { currency: VENDOR.currency }),
      align: "right",
      className: "w-44",
      cell: ({ index }) => (
        <Controller
          name={`lines.${index}.price`}
          control={control}
          render={({ field, fieldState }) => (
            <MoneyField
              seamless
              label={tb("unitPrice", { currency: VENDOR.currency })}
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
    {
      id: "tax",
      header: td("po.tax"),
      className: "w-36",
      cell: ({ index }) => (
        <Controller
          name={`lines.${index}.tax`}
          control={control}
          render={({ field }) => (
            <SelectField
              seamless
              label={td("po.tax")}
              value={field.value}
              onChange={field.onChange}
              options={TAX_RATES}
            />
          )}
        />
      ),
    },
    {
      id: "account",
      header: t("account"),
      className: "w-48",
      cell: ({ row, index }) =>
        row.gr ? (
          plain("—")
        ) : (
          <Controller
            name={`lines.${index}.account`}
            control={control}
            render={({ field, fieldState }) => (
              <SelectField
                seamless
                label={t("account")}
                value={field.value || undefined}
                placeholder={td("poForm.choose")}
                onChange={field.onChange}
                options={EXPENSE_ACCOUNTS.map((value) => ({ value, label: value }))}
                error={fieldState.error?.message}
              />
            )}
          />
        ),
    },
    {
      id: "match",
      header: tb("matchCol"),
      cell: ({ index }) => {
        const match = matches[index];
        return plain(
          match && (!lines[index]?.gr || match.status !== "notApplicable") ? (
            <span
              title={
                "poPrice" in match && match.poPrice
                  ? tb("poPrice", { price: number(match.poPrice) })
                  : undefined
              }
            >
              <MatchChip match={match} />
            </span>
          ) : null,
        );
      },
    },
    {
      id: "amount",
      header: tb("amount", { currency: VENDOR.currency }),
      align: "right",
      className: "w-36",
      cell: ({ index }) => {
        const line = lines[index];
        const ready = line && isAmount(line.qty) && isAmount(line.price);
        return plain(
          <span className="font-medium text-zinc-900 dark:text-white">
            {ready ? number(new Decimal(line.qty).times(line.price)) : "—"}
          </span>,
        );
      },
    },
  ];

  const available = unbilledReceipts(vendor);
  const sourceDoc = nested && source ? BY_ID.get(source) : undefined;

  return (
    <PurchaseFormPage
      icon={STAGE_ICON.bill}
      kind={td("stages.bill")}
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
          nested && sourceDoc && <NewFlowNav source={sourceDoc} next="bill" />
        )
      }
      party={
        <div className="flex flex-col gap-3">
          {!nested && !doc && (
            <div className="flex flex-col gap-3">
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
                      setValue("due", termsDue(code, getValues("date")));
                      choose([]);
                    }}
                    options={vendors}
                    placeholder={td("poForm.vendorPlaceholder")}
                    emptyText={td("poForm.noVendors")}
                    error={fieldState.error?.message}
                  />
                )}
              />
              <SegmentedControl<Mode>
                label={t("source")}
                value={mode}
                onChange={changeMode}
                options={(["receipts", "direct"] as const).map((value) => ({
                  value,
                  label: t(`modes.${value}`),
                }))}
              />
            </div>
          )}
          {vendor && <VendorPartyLine code={vendor} />}
          {doc ? (
            <PurchaseEditSources doc={doc} />
          ) : (
            mode === "receipts" && (
              <SourcePicker
                lockedHint={td("fromSource.moreSources")}
                label={t("receipts")}
                empty={vendor ? t("noReceipts") : t("pickVendor")}
                selectLabel={(id) => t("selectReceipt", { number: id })}
                options={available.map((gr) => ({
                  id: gr.id,
                  number: <DocLink doc={gr} />,
                  meta: t("receiptMeta", {
                    date: formatDay(gr.date),
                    count: unbilledUnits(gr).toNumber(),
                  }),
                  value: formatMoney(gr.amount, VENDOR.currency),
                  checked: receipts.includes(gr.id),
                  locked: nested && gr.id === source,
                }))}
                onToggle={(id, checked) =>
                  choose(checked ? [...receipts, id] : receipts.filter((r) => r !== id))
                }
              />
            )
          )}
        </div>
      }
      figures={
        <>
          <DocFigure
            label={tb("billTotal")}
            value={money(totals.total)}
            note={tb("totalNote", {
              subtotal: money(totals.subtotal),
              tax: money(totals.total.minus(totals.subtotal)),
            })}
          />
          <DocFigure label={tb("dueDate")} value={due ? formatDay(due) : "—"} note={t("dueHint")} />
          <DocFigure
            label={tb("match")}
            value={
              matchable === 0
                ? tb("matchStatus.notApplicable")
                : off > 0
                  ? tb("matchStatus.exceedsTolerance")
                  : matches.some((m) => m.status === "withinTolerance")
                    ? tb("matchStatus.withinTolerance")
                    : tb("matchStatus.matched")
            }
            tone={off > 0 ? "danger" : undefined}
            note={
              needsApproval
                ? t("approvalNote", { percent: MATCH_TOLERANCE.pricePercent })
                : t("noApproval")
            }
          />
        </>
      }
      main={
        <>
          {asked && missing && <Alert>{t("needed")}</Alert>}
          <DocCard
            title={tb("lines")}
            subtitle={td("po.lineCount", { count: fields.length })}
            bodyClassName={tableCardBody}
          >
            <EditableTable
              columns={columns}
              rows={fields}
              rowKey={(row) => row.id}
              onAddRow={() => append({ ...blankLine, ...defaults() })}
              onRemoveRow={remove}
              addLabel={t("addLine")}
              frozenWidth="18rem"
              error={errors.lines?.root?.message ?? errors.lines?.message}
              footer={
                <TableTotals
                  rows={[
                    { label: tb("subtotal"), value: money(totals.subtotal) },
                    ...totals.taxes.map((tax) => ({
                      label: TAX_RATES.find((rate) => rate.value === tax.id)?.label ?? tax.id,
                      value: money(tax.amount),
                    })),
                    { label: tb("total"), value: money(totals.total), strong: true },
                  ]}
                />
              }
            />
          </DocCard>
          <DocCard title={tb("notes")}>
            <TextAreaField label={tb("notes")} rows={3} {...register("notes")} />
          </DocCard>
          {shelf.card}
        </>
      }
      aside={
        <DocAside title={td("poForm.details")}>
          <DocAsideSection title={tb("vendorInvoice")}>
            <div className="flex flex-col gap-3">
              <TextField
                label={t("vendorInvoiceNo")}
                error={errors.vendorInvoice?.message}
                {...register("vendorInvoice")}
              />
              <TextField label={tb("taxInvoice")} {...register("taxInvoice")} />
            </div>
          </DocAsideSection>
          <DocAsideSection title={tb("dates")}>
            <div className="flex flex-col gap-3">
              <TextField
                label={tb("billDate")}
                type="date"
                error={errors.date?.message}
                {...register("date", {
                  onChange: (event) =>
                    setValue("due", termsDue(getValues("vendor"), event.target.value)),
                })}
              />
              <TextField
                label={tb("dueDate")}
                type="date"
                hint={t("dueHint")}
                error={errors.due?.message}
                {...register("due")}
              />
              <Controller
                name="downPayments"
                control={control}
                render={({ field }) => (
                  <SwitchField
                    label={t("downPayments")}
                    description={t("downPaymentsHint")}
                    checked={field.value}
                    onChange={field.onChange}
                  />
                )}
              />
            </div>
          </DocAsideSection>
        </DocAside>
      }
    />
  );
}
