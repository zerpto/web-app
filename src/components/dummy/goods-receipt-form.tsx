"use client";

// Create or edit a sample goods receipt: pick the vendor's open orders, type what arrived.
// Nothing is saved: there is no API behind the dummy.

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
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { TextAreaField } from "@/components/ui/textarea-field";
import { TextField } from "@/components/ui/text-field";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import type { ValidationT } from "@/lib/validations/auth";
import { ME } from "./approvals-data";
import { DocLink } from "./doc-page";
import { BY_ID, type Doc, GR_DETAILS, VENDOR, WAREHOUSES, docHref, GR_PATH } from "./dummy-data";
import { EditFlow, PurchaseEditBlocked, PurchaseEditSources } from "./edit-parts";
import { NewFromSource } from "./from-source";
import { NewFlowNav, STAGE_ICON } from "./flow-parts";
import { tableCardBody } from "./line-table";
import { isAmount } from "./order-schema";
import {
  openOrders,
  outstandingUnits,
  receivedQty,
  shelfFiles,
  vendorOf,
} from "./purchase-form-data";
import { PurchaseFormPage, useFormCrumbs, usePurchaseShelf } from "./purchase-form-parts";
import { TODAY } from "./sales/sales-data";
import { SourcePicker } from "@zerpto/ui";
import type { EditableAttachment } from "@zerpto/ui/attachments";
import { VendorPartyLine } from "./vendor-line";
import { VENDOR_BY_CODE } from "./vendor-records-data";

type Line = {
  po: string;
  item: string;
  description: string;
  unit: string;
  price: string;
  ordered: string;
  before: string;
  /** Still to come: the most that can be received. */
  max: string;
  qty: string;
};

type Values = {
  vendor: string;
  orders: string[];
  warehouse: string;
  date: string;
  time: string;
  deliveryNote: string;
  vehicle: string;
  notes: string;
  lines: Line[];
  files: EditableAttachment[];
};

type Messages = { over: string; nothing: string; fileKind: string };

const dec = (value?: string) => new Decimal(value && isAmount(value.trim()) ? value.trim() : 0);

function createSchema(tv: ValidationT, messages: Messages) {
  return z
    .object({
      vendor: z.string().min(1, tv("vendorRequired")),
      orders: z.array(z.string()),
      warehouse: z.string().min(1, tv("warehouseRequired")),
      date: z.string().min(1, tv("dateRequired")),
      time: z.string(),
      deliveryNote: z.string().trim(),
      vehicle: z.string().trim(),
      notes: z.string(),
      lines: z.array(z.custom<Line>()),
      files: z.array(z.custom<EditableAttachment>()),
    })
    .superRefine((values, ctx) => {
      let any = false;
      values.lines.forEach((line, i) => {
        const qty = line.qty.trim();
        if (qty && !isAmount(qty)) {
          ctx.addIssue({
            code: "custom",
            path: ["lines", i, "qty"],
            message: tv("quantityInvalid"),
          });
        } else if (dec(qty).greaterThan(line.max)) {
          ctx.addIssue({ code: "custom", path: ["lines", i, "qty"], message: messages.over });
        } else if (dec(qty).greaterThan(0)) any = true;
      });
      if (!any) ctx.addIssue({ code: "custom", path: ["lines"], message: messages.nothing });
      values.files.forEach((file, i) => {
        if (!file.kind) {
          ctx.addIssue({ code: "custom", path: ["files", i, "kind"], message: messages.fileKind });
        }
      });
    });
}

/**
 * The lines of the chosen orders. A quantity already typed stays; on a draft the rest start at what
 * the draft saved, else at everything still to come.
 */
function linesFor(orders: string[], typed: Line[] = [], draft?: Doc): Line[] {
  return orders.flatMap((id) => {
    const po = BY_ID.get(id);
    if (!po) return [];
    return po.lines.flatMap((line) => {
      const before = receivedQty(po, line.item);
      const max = Decimal.max(new Decimal(line.qty ?? "0").minus(before), 0);
      if (max.isZero()) return [];
      const saved = draft?.lines.find((l) => l.po === id && l.item === line.item)?.qty;
      const onDraft = draft?.from.includes(id);
      const was = typed.find((l) => l.po === id && l.item === line.item);
      return [
        {
          po: id,
          item: line.item,
          description: line.description,
          unit: line.unit ?? "",
          price: line.price ?? "0",
          ordered: line.qty ?? "0",
          before: before.toString(),
          max: max.toString(),
          qty: was ? was.qty : onDraft ? (saved ?? "") : max.toString(),
        },
      ];
    });
  });
}

function newValues(source = ""): Values {
  const order = BY_ID.get(source);
  const po = order?.stage === "purchaseOrder" && order.status !== "draft" ? order : undefined;
  const vendor = po ? vendorOf(po) : VENDOR_BY_CODE.has(source) ? source : "";
  const orders = po && outstandingUnits(po).greaterThan(0) ? [po.id] : [];
  return {
    vendor,
    orders,
    warehouse: "",
    date: TODAY,
    time: "",
    deliveryNote: "",
    vehicle: "",
    notes: "",
    lines: linesFor(orders),
    files: [],
  };
}

function valuesOf(doc: Doc): Values {
  const details = GR_DETAILS[doc.id];
  return {
    vendor: vendorOf(doc),
    orders: doc.from,
    warehouse: details.warehouse,
    date: doc.date,
    time: details.receivedAt.slice(11, 16),
    deliveryNote: details.deliveryNote,
    vehicle: details.vehicle,
    notes: details.notes.join("\n"),
    lines: linesFor(doc.from, [], doc),
    files: shelfFiles(doc.id),
  };
}

/** `/dummy/fulfillment/receipts/new`, with `?source=` a purchase order or vendor. */
export function NewGoodsReceiptPage({ source }: { source?: string }) {
  const t = useTranslations("dummy.grForm");
  const router = useRouter();
  const crumbs = useFormCrumbs("gr");
  useBreadcrumbTrail([...crumbs, { label: t("newTitle") }]);
  return <ReceiptForm key={source} source={source} onDone={() => router.push(`${GR_PATH}`)} />;
}

/** `/dummy/order/purchasing/[id]/receipts/new`: a receipt for that order, which stays fixed. */
export function NewGoodsReceiptFromOrderPage({ id }: { id: string }) {
  const t = useTranslations("dummy.grForm");
  const router = useRouter();
  return (
    <NewFromSource stage="goodsReceipt" id={id} title={t("newTitle")}>
      {(order, back) => (
        <ReceiptForm key={order.id} source={order.id} nested onDone={() => router.push(back)} />
      )}
    </NewFromSource>
  );
}

/** `/dummy/fulfillment/receipts/[id]/edit`: drafts only. */
export function EditGoodsReceiptPage({ id }: { id: string }) {
  const t = useTranslations("dummy");
  const doc = BY_ID.get(id);
  const valid = !!doc && doc.stage === "goodsReceipt" && !!GR_DETAILS[id];
  const detail = valid ? docHref(doc) : undefined;
  const router = useRouter();
  const crumbs = useFormCrumbs("gr");
  useBreadcrumbTrail(
    valid ? [...crumbs, { label: id, href: detail }, { label: t("po.actions.edit") }] : null,
  );
  if (!valid) return <NotFoundView />;
  if (doc.status !== "draft") return <PurchaseEditBlocked doc={doc} href={detail!} />;
  return <ReceiptForm key={id} doc={doc} onDone={() => router.push(detail!)} />;
}

function ReceiptForm({
  doc,
  source,
  nested = false,
  onDone,
}: {
  doc?: Doc;
  source?: string;
  /** Made from `source` under its address: the source and the vendor cannot change. */
  nested?: boolean;
  onDone: () => void;
}) {
  const t = useTranslations("dummy.grForm");
  const tg = useTranslations("dummy.gr");
  const td = useTranslations("dummy");
  const tv = useTranslations("validation");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const vendors = useVendorPickerOptions();
  const schema = useMemo(
    () =>
      createSchema(tv, {
        over: t("overOutstanding"),
        nothing: t("nothing"),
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
  const { fields, replace } = useFieldArray({ control, name: "lines" });
  const [vendor, orders, lines, files, deliveryNote] = useWatch({
    control,
    name: ["vendor", "orders", "lines", "files", "deliveryNote"],
  });
  const [asked, setAsked] = useState(false);
  const shelf = usePurchaseShelf(form, files, "goodsReceipt", !doc);

  const number = (value: Decimal | string) => format.number(new Decimal(value).toNumber());
  const money = (value: Decimal) => formatMoney(value.toString(), VENDOR.currency);
  const sum = (values: Decimal[]) => values.reduce((s, v) => s.plus(v), new Decimal(0));
  const units = sum(lines.map((l) => dec(l.qty)));
  const value = sum(lines.map((l) => dec(l.qty).times(l.price)));
  const left = sum(lines.map((l) => Decimal.max(new Decimal(l.max).minus(dec(l.qty)), 0)));
  const missing = !deliveryNote.trim() || !files.some((f) => f.kind === "deliveryNote");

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
      toast.success(t("posted"));
      onDone();
    }, invalid)();

  function choose(next: string[]) {
    setValue("orders", next, { shouldDirty: true });
    replace(linesFor(next, getValues("lines"), doc));
  }
  const setAll = (all: boolean) =>
    getValues("lines").forEach((line, i) =>
      setValue(`lines.${i}.qty`, all ? line.max : "", { shouldValidate: isSubmitted }),
    );

  const plain = (content: React.ReactNode) => <span className="block px-3 py-2">{content}</span>;
  const columns: EditableColumn<(typeof fields)[number]>[] = [
    {
      id: "item",
      header: tg("item"),
      frozen: true,
      cell: ({ row }) => (
        <span className="block truncate py-2 pr-3" title={`${row.description} · ${row.item}`}>
          <span className="font-medium text-zinc-900 dark:text-white">{row.description}</span>
        </span>
      ),
    },
    {
      id: "code",
      header: tg("code"),
      cell: ({ row }) => plain(<span className="font-mono text-[11px]">{row.item}</span>),
    },
    {
      id: "order",
      header: tg("order"),
      cell: ({ row }) => {
        const po = BY_ID.get(row.po);
        return plain(po ? <DocLink doc={po} className="font-mono" /> : row.po);
      },
    },
    {
      id: "ordered",
      header: tg("ordered"),
      align: "right",
      cell: ({ row }) => plain(number(row.ordered)),
    },
    {
      id: "before",
      header: tg("receivedBefore"),
      align: "right",
      cell: ({ row }) => plain(number(row.before)),
    },
    {
      id: "max",
      header: tg("outstanding"),
      align: "right",
      cell: ({ row }) => plain(number(row.max)),
    },
    {
      id: "qty",
      header: t("now"),
      align: "right",
      className: "w-32",
      cell: ({ index }) => (
        <TextField
          seamless
          align="right"
          inputMode="decimal"
          placeholder="0"
          label={t("now")}
          error={errors.lines?.[index]?.qty?.message}
          {...register(`lines.${index}.qty`)}
        />
      ),
    },
    { id: "unit", header: td("poForm.unit"), cell: ({ row }) => plain(row.unit) },
    {
      id: "price",
      header: td("po.unitPrice", { currency: VENDOR.currency }),
      align: "right",
      cell: ({ row }) => plain(number(row.price)),
    },
    {
      id: "value",
      header: tg("value", { currency: VENDOR.currency }),
      align: "right",
      cell: ({ index }) =>
        plain(
          <span className="font-medium text-zinc-900 dark:text-white">
            {number(dec(lines[index]?.qty).times(lines[index]?.price ?? "0"))}
          </span>,
        ),
    },
  ];

  const available = openOrders(vendor);
  const sourceDoc = nested && source ? BY_ID.get(source) : undefined;

  return (
    <PurchaseFormPage
      icon={STAGE_ICON.goodsReceipt}
      kind={td("stages.goodsReceipt")}
      title={doc ? doc.id : t("newTitle")}
      primaryLabel={t("post")}
      onPrimary={post}
      onDraft={saveDraft}
      onCancel={onDone}
      submitting={isSubmitting}
      preview={shelf.preview}
      flow={
        doc ? (
          <EditFlow doc={doc} />
        ) : (
          nested && sourceDoc && <NewFlowNav source={sourceDoc} next="goodsReceipt" />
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
                    choose([]);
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
          {doc ? (
            <PurchaseEditSources doc={doc} />
          ) : (
            <SourcePicker
              label={t("orders")}
              lockedHint={td("fromSource.moreSources")}
              empty={vendor ? t("noOrders") : t("pickVendor")}
              selectLabel={(id) => t("selectOrder", { number: id })}
              options={available.map((po) => ({
                id: po.id,
                number: <DocLink doc={po} />,
                meta: t("orderMeta", {
                  date: formatDay(po.date),
                  count: outstandingUnits(po).toNumber(),
                }),
                value: formatMoney(po.amount, VENDOR.currency),
                checked: orders.includes(po.id),
                locked: nested && po.id === source,
              }))}
              onToggle={(id, checked) =>
                choose(checked ? [...orders, id] : orders.filter((o) => o !== id))
              }
            />
          )}
        </div>
      }
      figures={
        <>
          <DocFigure label={tg("receivedValue")} value={money(value)} note={tg("beforeTax")} />
          <DocFigure
            label={tg("quantity")}
            value={tg("units", { count: units.toNumber() })}
            note={tg("lineCount", {
              count: lines.filter((l) => dec(l.qty).greaterThan(0)).length,
            })}
          />
          <DocFigure
            label={tg("stillToCome")}
            value={tg("units", { count: left.toNumber() })}
            note={t("afterThis")}
          />
        </>
      }
      main={
        <>
          {asked && missing && <Alert>{t("needed")}</Alert>}
          <DocCard
            title={tg("items")}
            subtitle={fields.length ? tg("lineCount", { count: fields.length }) : t("pickOrder")}
            actions={
              fields.length > 0 && (
                <>
                  <Button variant="ghost" size="sm" onClick={() => setAll(false)}>
                    {t("clear")}
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => setAll(true)}>
                    {t("receiveAll")}
                  </Button>
                </>
              )
            }
            bodyClassName={tableCardBody}
          >
            <EditableTable
              columns={columns}
              rows={fields}
              rowKey={(row) => row.id}
              frozenWidth="18rem"
              error={errors.lines?.root?.message ?? errors.lines?.message}
              footer={
                <TableTotals
                  rows={[{ label: tg("totalValue"), value: money(value), strong: true }]}
                />
              }
            />
          </DocCard>
          <DocCard title={tg("warehouseNotes")}>
            <TextAreaField label={tg("warehouseNotes")} rows={3} {...register("notes")} />
          </DocCard>
          {shelf.card}
        </>
      }
      aside={
        <DocAside title={td("poForm.details")}>
          <DocAsideSection title={tg("receiving")}>
            <div className="flex flex-col gap-3">
              <Controller
                name="warehouse"
                control={control}
                render={({ field, fieldState }) => (
                  <SelectField
                    label={tg("warehouse")}
                    value={field.value || undefined}
                    placeholder={td("poForm.choose")}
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
              <TextField
                label={tg("receivedOn")}
                type="date"
                error={errors.date?.message}
                {...register("date")}
              />
              <TextField label={t("time")} type="time" {...register("time")} />
              <TextField
                label={tg("receivedBy")}
                value={doc ? GR_DETAILS[doc.id].receivedBy.name : ME.name}
                readOnly
              />
            </div>
          </DocAsideSection>
          <DocAsideSection title={tg("delivery")}>
            <div className="flex flex-col gap-3">
              <TextField label={t("deliveryNoteNo")} {...register("deliveryNote")} />
              <TextField label={tg("vehicle")} {...register("vehicle")} />
            </div>
          </DocAsideSection>
        </DocAside>
      }
    />
  );
}
